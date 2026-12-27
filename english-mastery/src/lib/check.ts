/** Ücretli API olmadan çalışan basit, kural tabanlı dil kontrolü. Her hatayı yakalamaz. */
export interface Issue { found: string; fix: string; why: string; pattern?: string /* laboratuvardaki ilgili kalıbın iskeleti */ }

const RULES: [RegExp, (m: RegExpMatchArray) => string, string, string?][] = [
  [/\bi am agree\b/i, () => 'I agree', '"agree" bir fiildir; am kullanılmaz.'],
  [/\b(he|she|it) (go|want|like|have|do|work|live|teach|need|think|study|say|make|take|play)\b(?!ing)/i,
    (m) => `${m[1]} ${({ go: 'goes', have: 'has', do: 'does', study: 'studies', teach: 'teaches' } as Record<string, string>)[m[2].toLowerCase()] ?? m[2] + 's'}`,
    'He/she/it ile geniş zamanda fiil -s alır (soru ve modal cümleleri hariç).'],
  [/\b(i|we|they|you) (is)\b/i, (m) => `${m[1]} ${m[1].toLowerCase() === 'i' ? 'am' : 'are'}`, 'Özne–fiil uyumu.'],
  [/\b(he|she|it) (are|am|don't)\b/i, (m) => `${m[1]} ${m[2].toLowerCase() === "don't" ? "doesn't" : 'is'}`, 'Özne–fiil uyumu.'],
  [/\bmore (better|worse|easier|bigger|faster|cheaper|harder)\b/i, (m) => m[1], 'Karşılaştırma eki zaten var; "more" gerekmez.'],
  [/\bdiscuss about\b/i, () => 'discuss', '"discuss" edat almaz.'],
  [/\bexplain me\b/i, () => 'explain to me', 'explain + to someone.'],
  [/\bin (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i, (m) => `on ${m[1]}`, 'Günlerle "on" kullanılır.'],
  [/\bdid(n't| not)? (\w+ )?(went|saw|came|took|made|had|got|said)\b/i, () => 'did + yalın fiil', '"did" ile fiil yalın kalır.'],
  [/\bi (am|was) (boring|interesting)\b/i, (m) => `I ${m[1]} ${m[2] === 'boring' ? 'bored' : 'interested'}`, 'Duygu için -ed; -ing "sıkıcı/ilginç" anlamındadır.'],
  [/\bi am (a )?teacher\b(?<!a teacher)/i, () => 'I am a teacher', 'Meslek adından önce a/an gelir.'],
  [/\b(informations|advices|homeworks|researches|equipments|feedbacks)\b/i, (m) => ({ informations: 'information', advices: 'advice', homeworks: 'homework', researches: 'research', equipments: 'equipment', feedbacks: 'feedback' } as Record<string, string>)[m[1].toLowerCase()], 'Bu isim sayılamaz; çoğul eki almaz.'],
  [/\bpeople is\b/i, () => 'people are', '"people" çoğuldur.'],
  [/\b(want|need|hope|plan|decide|would like) (go|be|learn|see|visit|study|speak|present|improve|do|have)\b/i, (m) => `${m[1]} to ${m[2]}`, 'Bu fiilden sonra "to" gerekir.'],
  [/\b(can|could|should|must|will|would|might) to\b/i, (m) => m[1], 'Modal fiilden sonra "to" gelmez.'],
  [/\bmarried with\b/i, () => 'married to', 'married to.'],
  [/\bdepends of\b/i, () => 'depends on', 'depend on.', 'It depends on + isim'],
  // yardımcı fiilsiz soru: "You think … ?" → "Do you think …?"
  [/^\s*you think\b(?=.*\?\s*$)/i, () => 'Do you think', 'Soru kurarken başa "Do" gelir.', 'Do you think + özne + fiil?'],
  [/\bany (?:foreign )?(?:people|person) (?:can )?understands? me\b/i, () => 'people can understand my English', 'Doğal söyleyiş: "people can understand my English".', 'Do you think + özne + fiil?'],
  [/^\s*(you|they|we) (like|want|know|have|need|understand|speak|live|work)\b(?=.*\?\s*$)/i, (m) => `Do ${m[1].toLowerCase()} ${m[2].toLowerCase()}`, 'Soru kurarken "do" gerekir.'],
  [/^\s*(he|she) (likes|wants|knows|has|needs|speaks|lives|works)\b(?=.*\?\s*$)/i, (m) => `Does ${m[1].toLowerCase()} ${m[2].toLowerCase() === 'has' ? 'have' : m[2].toLowerCase().slice(0, -1)}`, 'He/she sorularında "does" + yalın fiil.'],
  [/\binterested (with|for|about)\b/i, () => 'interested in', 'interested in.', 'I am interested in + isim/-ing'],
  [/\bgood in (\w+ing)\b/i, (m) => `good at ${m[1]}`, 'Beceri için "good at".', 'I am good at + isim/-ing'],
  [/\bwait(ing)? (the|my|a) (bus|train|taxi|teacher|doctor|reply)\b/i, (m) => `wait${m[1] ?? ''} for ${m[2]} ${m[3]}`, 'wait for.', 'I am waiting for + isim'],
  [/\blisten(ing|ed)? (music|the radio|podcasts?|him|her|me)\b/i, (m) => `listen${m[1] ?? ''} to ${m[2]}`, 'listen to.'],
  [/\blooking forward to (see|meet|hear|visit|work)\b/i, (m) => `looking forward to ${m[1].toLowerCase()}ing`, 'Buradaki "to" edattır; fiil -ing alır.', 'I look forward to + fiil-ing'],
  [/\b(yesterday|last (?:night|week|month|year))\b.*\b(i|we|they|he|she) (go|see|come|buy|eat|take)\b/i, (m) => `${m[2]} ${({ go: 'went', see: 'saw', come: 'came', buy: 'bought', eat: 'ate', take: 'took' } as Record<string, string>)[m[3].toLowerCase()]}`, 'Geçmiş zaman ifadesiyle fiilin geçmiş hâli gerekir.'],
  [/\bwill (\w+ed)\b/i, (m) => `will + yalın fiil (${m[1]} değil)`, '"will" ile fiil yalın kalır.'],
]

export function checkGrammar(text: string): Issue[] {
  const out: Issue[] = []
  for (const [re, fix, why, pattern] of RULES) {
    const m = text.match(re)
    if (!m) continue
    // "does he go", "can she work" gibi doğru yapıları atla
    const before = text.slice(0, m.index).trim().split(/\s+/).pop()?.toLowerCase() ?? ''
    if (why.startsWith('He/she/it') && /^(does|did|can|could|will|would|should|must|might|may|doesn't|didn't|let|make|makes|to)$/.test(before)) continue
    out.push({ found: m[0].trim(), fix: fix(m), why, ...(pattern && { pattern }) })
  }
  return out
}

/** "Kendi cümleni kur" etkinliği için temel denetim. */
export function checkSentence(sentence: string, mustContain: string[]): { ok: boolean; messages: string[]; issues: Issue[] } {
  const s = sentence.trim(), messages: string[] = []
  const words = s.split(/\s+/).filter(Boolean)
  if (words.length < 4) messages.push('En az 4 kelimelik tam bir cümle yazın.')
  const low = ` ${s.toLowerCase().replace(/[’]/g, "'")} `
  const missing = mustContain.filter((w) => {
    const h = w.toLowerCase()
    return !low.includes(h.length > 4 ? h.slice(0, -2) : h)
  })
  if (missing.length) messages.push(`Cümlede şunlar geçmeli: ${missing.join(', ')}`)
  if (/[çğışöü]/i.test(s)) messages.push('Cümlede Türkçe harf var; İngilizce yazın.')
  const issues = checkGrammar(s)
  return { ok: !messages.length && !issues.length, messages, issues }
}

/** Kalıp iskeletindeki sabit kelimeler ("I want to + verb" → ["I want to"]). */
export function frameAnchor(frame: string): string[] {
  const head = frame.split(/[+…]|\.\.\./)[0].trim().replace(/[?,:;]$/, '')
  const first = head.split(/ \/ |\//)[0].trim()
  return first && !/^[XY]\b/.test(first) && first.split(' ').length <= 5 ? [first] : []
}
