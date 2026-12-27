/** AI Personal English Tutor: konuşma analizi (kural tabanlı + yapay zekâ), kişisel kalıplar, istatistik. */
import { checkGrammar } from './check.ts'
import { SITUATIONS } from './lab.ts'
import { CONFUSIONS } from './confusions.ts'
import { canonical } from './util.ts'
import type { Pattern, SessionFix, TutorSession } from './types.ts'

export const sentences = (text: string) => text.split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean)
const words = (text: string) => canonical(text).split(' ').filter(Boolean)

export function stats(s: Pick<TutorSession, 'original' | 'fixes'>) {
  const w = words(s.original)
  return { words: w.length, unique: new Set(w).size, per100: w.length ? Math.round((s.fixes.filter((f) => !f.uncertain).length * 1000) / w.length) / 10 : 0 }
}

/** Metindeki karıştırılan kelime grubu (düzeltmede değişen kelimeye göre). */
export function confusionOf(f: { original: string; corrected: string }) {
  const a = new Set(words(f.original)), changed = words(f.corrected).filter((x) => !a.has(x))
  return CONFUSIONS.find((c) => c.words.some((x) => x.w.length > 1 && changed.includes(x.w)))
}

/** Anahtarsız analiz: yalnızca bilinen hata kuralları. Doğal/basit sürüm üretmez. */
export function analyzeLocal(text: string, patterns: Pattern[]): Omit<TutorSession, 'id' | 'ts' | 'date' | 'topic' | 'kind'> {
  const fixes: SessionFix[] = []
  const corrected = sentences(text).map((s) => {
    let out = s
    for (const i of checkGrammar(s)) {
      if (i.fix.startsWith('will +')) { fixes.push({ original: s, corrected: s, explanation: i.why, important: true, uncertain: true }); continue }
      const next = out.replace(i.found, i.fix)
      fixes.push({ original: out, corrected: next, explanation: i.why, important: !/\ba\/an\b|\barticle\b/i.test(i.why), patternId: patterns.find((p) => p.frame === i.pattern)?.id })
      out = next
    }
    return out
  }).join(' ')
  // başarılı ifadeler: iskeletindeki bütün sabit sözcükler geçen kalıplar
  const good = usedPatterns(corrected, patterns).slice(0, 6)
  const confused = [...new Map(fixes.map((f) => confusionOf(f)).filter(Boolean).map((c) => [c!.id, { pair: c!.title, note: 'Karşılaştırmalı dersi açın.' }])).values()]
  const patternIds = [...new Set(fixes.map((f) => f.patternId).filter((x): x is string => !!x))]
  return {
    ai: false, original: text, corrected, fixes, unclear: [], vocabulary: [], confused,
    strengths: good.map((p) => `“${p.frame}” — ${p.tr}`), patternIds,
    nextStep: patternIds.length ? 'Aşağıdaki kalıpları laboratuvarda çalış, sonra aynı konuyu yeniden anlat.' : fixes.length ? 'Düzeltilmiş cümleleri sesli tekrar et, sonra yeniden anlat.' : 'Bilinen bir hata bulunmadı. Daha uzun cümlelerle (because, but, when) yeniden anlat.',
  }
}

export interface AiAnalysis {
  corrections: { original: string; corrected: string; explanation: string; important: boolean; uncertain: boolean; pattern: string }[]
  unclear: { text: string; interpretation: string }[]; corrected: string; natural: string; simple: string
  vocabulary: { word: string; tr: string; example: string }[]; confused: { pair: string; note: string }[]; strengths: string[]; nextStep: string
  patterns: { frame: string; tr: string; use: string; logic: string; category: string; mistakeWrong: string; mistakeWhy: string; question: string; questionTr: string; examples: { fixed: string; variable: string; tr: string }[] }[]
}

/** Yapay zekânın önerdiği yeni kalıpları kütüphane biçimine çevirir; yetersiz (<15 örnek) veya zaten var olanlar alınmaz. */
export function toPatterns(ai: AiAnalysis, existing: Pattern[], stamp: number): Pattern[] {
  const have = new Set(existing.map((p) => p.frame.toLowerCase()))
  return ai.patterns.flatMap((x, n): Pattern[] => {
    const ex = [...new Map(x.examples.filter((e) => e.fixed.trim() && e.tr.trim()).map((e) => [canonical(`${e.fixed} ${e.variable}`), { parts: [e.fixed.trim(), e.variable.trim()], tr: e.tr }])).values()]
    if (ex.length < 15 || have.has(x.frame.toLowerCase())) return []
    const first: [string, string] = [ex[0].parts.join(' '), ex[0].tr]
    return [{
      id: `c${stamp}-${n}`, day: 0, frame: x.frame, tr: x.tr, use: x.use, logic: x.logic, roles: ['C', 'X'], level: 'A2',
      cat: SITUATIONS[x.category] ? x.category : 'Tanışma ve günlük sohbet', topic: 'Kişisel (yapay zekâ üretimi)', ex, neg: first, q: [x.question, x.questionTr],
      mistake: [x.mistakeWrong, first[0], x.mistakeWhy], ask: [x.question, x.questionTr], ans: 0,
    }]
  })
}

export function fromAi(text: string, ai: AiAnalysis, patterns: Pattern[]): Omit<TutorSession, 'id' | 'ts' | 'date' | 'topic' | 'kind'> {
  const find = (frame: string) => frame && patterns.find((p) => p.frame.toLowerCase() === frame.toLowerCase())
  const fixes = ai.corrections.map(({ pattern, ...f }) => { const p = find(pattern); return { ...f, patternId: p ? p.id : undefined } })
  return {
    ai: true, original: text, corrected: ai.corrected, natural: ai.natural, simple: ai.simple, fixes, unclear: ai.unclear,
    vocabulary: ai.vocabulary, confused: ai.confused, strengths: ai.strengths, nextStep: ai.nextStep,
    patternIds: [...new Set(fixes.map((f) => f.patternId).filter((x): x is string => !!x))],
  }
}

const PLACEHOLDER = /^(fiil|isim|yer|ad|kelime|nesne|zaman|yemek|sorun|yol|nokta|soru)\b|V3|^[XY]\b/i
/** İskeletin sabit sözcükleri ("I have + V3 + already" → "I have", "already"). */
const literals = (frame: string) => frame.split(/[+…]|\.\.\./).map((x) => x.trim().replace(/[?.,!:;]+$/, ''))
  .filter((x) => /^[A-Za-z' ,]+$/.test(x) && !PLACEHOLDER.test(x)).map(canonical).filter(Boolean)

/** Sohbette ya da konuşmada kalıp kullanımı: baştaki sabit bölüm en az iki sözcük olmalı ve bütün sabit bölümler geçmeli. */
export function usedPatterns(text: string, patterns: Pattern[]): Pattern[] {
  const said = ` ${canonical(text)} `
  return patterns.filter((p) => {
    const l = literals(p.frame)
    return l.length > 0 && l[0].includes(' ') && l.every((x) => said.includes(` ${x} `))
  })
}

export interface Topic { id: string; icon: string; tr: string; qs: [en: string, tr: string, hint: string][] }
const t = (id: string, icon: string, tr: string, ...qs: string[]): Topic => ({ id, icon, tr, qs: qs.map((x) => x.split('|') as [string, string, string]) })
export const TOPICS: Topic[] = [
  t('me', '🙂', 'Kendimi tanıtıyorum', 'Can you tell me about yourself?|Kendinden bahseder misin?|My name is … and I am …', 'Where do you live?|Nerede yaşıyorsun?|I live in …', 'What do you do?|Ne iş yapıyorsun?|I work as …', 'What do you like doing?|Ne yapmaktan hoşlanırsın?|I like …-ing', 'Why are you learning English?|Neden İngilizce öğreniyorsun?|I want to …'),
  t('today', '☀️', 'Günümü anlatıyorum', 'How is your day going?|Günün nasıl geçiyor?|My day is …', 'What did you do this morning?|Bu sabah ne yaptın?|This morning I …', 'What are you doing now?|Şu an ne yapıyorsun?|Right now I am …-ing', 'What was the best part of your day?|Günün en güzel kısmı neydi?|The best part was …', 'What will you do tonight?|Bu akşam ne yapacaksın?|Tonight I will …'),
  t('yesterday', '🕰', 'Dün yaptıklarımı anlatıyorum', 'What did you do yesterday?|Dün ne yaptın?|Yesterday I went / did …', 'Who did you talk to?|Kiminle konuştun?|I talked to …', 'What did you eat?|Ne yedin?|I ate …', 'Did anything surprise you?|Seni şaşırtan bir şey oldu mu?|I was surprised when …', 'What time did you go to bed?|Kaçta yattın?|I went to bed at …'),
  t('goals', '🎯', 'Gelecek hedeflerim', 'What do you want to achieve this year?|Bu yıl neyi başarmak istiyorsun?|I want to …', 'Why is that important to you?|Bu senin için neden önemli?|It is important because …', 'What will you do first?|Önce ne yapacaksın?|First, I am going to …', 'What might be difficult?|Ne zor olabilir?|It might be difficult to …', 'Where do you see yourself in five years?|Beş yıl sonra kendini nerede görüyorsun?|I hope to …'),
  t('family', '👨‍👩‍👧', 'Ailem', 'Can you tell me about your family?|Ailenden bahseder misin?|There are … people in my family.', 'What do you do together?|Birlikte ne yaparsınız?|We usually …', 'Who do you take after?|Kime benziyorsun?|I am like my …', 'What did your family do last weekend?|Ailen geçen hafta sonu ne yaptı?|Last weekend we …', 'What do you like about your home?|Evinin nesini seviyorsun?|I like … because …'),
  t('job', '💼', 'Mesleğim', 'What is your job like?|İşin nasıl bir iş?|My job is …', 'What do you do on a typical day?|Sıradan bir günde ne yaparsın?|I usually …', 'What is the hardest part?|En zor kısmı ne?|The hardest part is …-ing', 'What are you working on now?|Şu sıralar ne üzerinde çalışıyorsun?|I am working on …', 'What are you proud of?|Neyle gurur duyuyorsun?|I am proud of …'),
  t('travel', '✈️', 'Seyahat', 'Where did you go on your last trip?|Son seyahatinde nereye gittin?|I went to …', 'How did you get there?|Oraya nasıl gittin?|I took a …', 'What would you like to see in Canada?|Kanada\'da ne görmek istersin?|I would like to see …', 'What do you always pack?|Valizine her zaman ne koyarsın?|I always take …', 'What would you say at the airport check-in?|Check-in\'de ne söylersin?|Could I …?'),
  t('daily', '🏙', 'Günlük yaşam', 'What do you usually do after work?|İşten sonra genelde ne yaparsın?|After work I usually …', 'Where do you do your shopping?|Alışverişini nerede yaparsın?|I go to …', 'What annoys you in daily life?|Günlük hayatta seni ne sinirlendirir?|It annoys me when …', 'How do you relax?|Nasıl dinlenirsin?|I relax by …-ing', 'What would you change in your routine?|Rutininde neyi değiştirirdin?|I would like to …'),
  t('education', '🏫', 'Eğitim ve öğretmenlik', 'What do you teach?|Ne öğretiyorsun?|I teach …', 'How do you help a student who is struggling?|Zorlanan öğrenciye nasıl yardım edersin?|I try to …', 'What makes a good lesson?|İyi bir dersi ne yapar?|A good lesson should …', 'Have you written any teaching materials?|Hiç ders materyali yazdın mı?|I have written …', 'What would you change in schools?|Okullarda neyi değiştirirdin?|I would …'),
  t('ai', '🤖', 'Yapay zekâ', 'What is AI literacy, in your own words?|Kendi sözlerinle yapay zekâ okuryazarlığı nedir?|It means …', 'How do you use AI in your work?|İşinde yapay zekâyı nasıl kullanıyorsun?|I use it to …', 'What worries you about AI in education?|Eğitimde yapay zekâda seni ne endişelendiriyor?|I am worried that …', 'What should students learn about AI?|Öğrenciler ne öğrenmeli?|They should …', 'How can teachers check AI answers?|Öğretmenler cevapları nasıl denetler?|They can …'),
  t('research', '🔬', 'Akademik çalışmalar', 'What is your research about?|Araştırman ne hakkında?|My research is about …', 'Why did you choose this topic?|Bu konuyu neden seçtin?|I chose it because …', 'How did you collect your data?|Veriyi nasıl topladın?|We collected …', 'What did you find?|Ne buldun?|We found that …', 'What are the limitations?|Sınırlılıklar neler?|One limitation is …'),
  t('conference', '📊', 'Konferans ve sunumlar', 'Can you introduce your poster in one minute?|Posterini bir dakikada tanıtır mısın?|My poster is about …', 'What is the main message?|Ana mesaj ne?|The main message is …', 'How would you answer: “How big was your sample?”|“Örnekleminiz ne kadardı?” sorusuna ne dersin?|Our sample was …', 'What will you do next?|Sırada ne var?|Next, we plan to …', 'How would you ask another researcher to stay in touch?|Bir araştırmacıya iletişimde kalmayı nasıl önerirsin?|Would you like to …?'),
  t('free', '💬', 'Serbest konu', 'What would you like to talk about?|Ne hakkında konuşmak istersin?|I would like to talk about …', 'Why does that interest you?|Neden ilgini çekiyor?|It interests me because …', 'Can you give me an example?|Bir örnek verir misin?|For example, …', 'What do other people think?|Başkaları ne düşünüyor?|Some people think …', 'What do you think now?|Şimdi ne düşünüyorsun?|I think …'),
]
