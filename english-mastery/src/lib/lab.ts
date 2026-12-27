/** Speaking Pattern Lab: kalıp yardımcıları, ustalık ölçütü, düşünme süresi ve ilerleme hesapları. */
import { canonical } from './util.ts'
import { frameAnchor } from './check.ts'
import type { ErrorEntry, ItemProgress, Pattern, ResultEvent } from './types.ts'

/** Kalıcılık testi aralıkları (gün): aynı gün, 1, 3, 7, 14, 30. FSRS performansa göre ±%50 oynatır. */
export const PATTERN_LADDER = [0, 1, 3, 7, 14, 30]

export const join = (parts: string[]) => parts.filter(Boolean).join(' ').replace(/\s+([,.?!;])/g, '$1').trim()
export const sentence = (p: Pattern, i: number) => join(p.ex[i].parts)

/** Bir parça konumu "sabit" sayılır: örneklerin en az yarısında aynı metin varsa. */
export function slots(p: Pattern): { fixed: boolean; values: string[] }[] {
  return p.roles.map((_, i) => {
    const count = new Map<string, number>()
    for (const e of p.ex) count.set(e.parts[i], (count.get(e.parts[i]) ?? 0) + 1)
    const top = Math.max(...count.values())
    return { fixed: top >= p.ex.length / 2, values: [...count.keys()] }
  })
}

/** Değişken bölümde seçim yapılınca: seçilen değeri taşıyan ve önceki seçimlere en çok uyan YAZILMIŞ örnek. Rastgele birleştirme yapılmaz. */
export function pick(p: Pattern, current: number, slot: number, value: string): number {
  let best = current, score = -1
  p.ex.forEach((e, i) => {
    if (e.parts[slot] !== value) return
    const s = e.parts.filter((x, k) => k !== slot && x === p.ex[current].parts[k]).length
    if (s > score) { best = i; score = s }
  })
  return best
}

/** Özne, "be", iyelik ve 3. tekil -s farklarını yok sayar: "She wants to" ile "I want to" aynı kalıptır. */
const loose = (s: string) => canonical(s)
  .replace(/\b(i|you|he|she|we|they)\b/g, 'S')
  .replace(/\b(my|your|his|her|our|their)\b/g, 'P')
  .replace(/\b(am|is|are)\b/g, 'B').replace(/\b(was|were)\b/g, 'W')
  .replace(/\bhas\b/g, 'have').replace(/\bdoes\b/g, 'do')
  .replace(/\bS (\w{2,}?)(?:es|s)\b/g, 'S $1')
  .replace(/\bS (go|do)e\b/g, 'S $1')

/** Metin bu kalıbı kullanıyor mu? İskeletin başındaki sabit kelimeler ya da örneklerdeki sabit parça aranır. */
export function anchors(p: Pattern): string[] {
  const out = frameAnchor(p.frame).filter((a) => !/[çğışöüÇĞİŞÖÜ]/.test(a))
  const s = slots(p)
  if (s[0]?.fixed) {
    const count = (v: string) => p.ex.filter((e) => e.parts[0] === v).length
    const top = [...s[0].values].sort((a, b) => count(b) - count(a))[0]
    if (canonical(top).length > 1) out.push(top)
  }
  return [...new Set(out.map(canonical).filter(Boolean))]
}
function matches(text: string, p: Pattern): boolean {
  const t = ` ${loose(text)} `
  if (anchors(p).some((a) => t.includes(` ${loose(a)} `))) return true
  // başlangıcı değişen kalıplar: örneklerde sık geçen sabit parçalardan biri ya da baş kısım geçmeli
  const s = slots(p)
  const freq = new Map<string, number>()
  for (const e of p.ex) for (let i = 0; i < e.parts.length; i++) {
    const v = loose(e.parts[i])
    if (v.length > 2 && !/^[SP]$/.test(v)) freq.set(v, (freq.get(v) ?? 0) + 1)
  }
  return [...freq].some(([v, n]) => (n >= 3 || (s[0].fixed && n >= 2)) && t.includes(` ${v} `))
}

const coverage = new WeakMap<Pattern, boolean>()
/** Kalıbın kendi örneklerinin en az %70'i kural ile tanınabiliyor mu? Tanınamıyorsa otomatik denetim yapılmaz. */
export function checkable(p: Pattern): boolean {
  let v = coverage.get(p)
  if (v === undefined) coverage.set(p, v = p.ex.filter((e) => matches(join(e.parts), p)).length >= p.ex.length * 0.7)
  return v
}
export function usesPattern(text: string, p: Pattern): boolean {
  if (p.ex.some((e) => canonical(join(e.parts)) === canonical(text))) return true
  return checkable(p) ? matches(text, p) : true
}

export type PatternStatus = 'new' | 'seen' | 'practising' | 'active' | 'mastered'
export const PATTERN_STATUS: Record<PatternStatus, [string, string]> = {
  new: ['Yeni', 'New'], seen: ['Tanışıldı', 'Met'], practising: ['Çalışılıyor', 'Practising'],
  active: ['Konuşmada kullanıldı', 'Used actively'], mastered: ['Öğrenildi', 'Mastered'],
}
/** Yalnızca okumak "öğrenildi" saymaz: farklı günlerde bağımsız kullanım + hatırlama + uzun aralık gerekir. */
export function patternStatus(x: ItemProgress | undefined, seen = false): PatternStatus {
  if (!x || x.seen === 0) return seen ? 'seen' : 'new'
  const e = x.evidence
  const independent = new Set([...e.use, ...e.speaking])
  if (x.lastOk && independent.size >= 2 && e.recall.length >= 1 && x.step >= 3) return 'mastered'
  if (independent.size) return 'active'
  return 'practising'
}

/** Düşünme süresi: 15 sn ile başlar; her 4 doğru hızlı cevapta 1 sn azalır (en az 6). Son doğruluk %70 altındaysa kısaltılmaz. */
export function thinkSeconds(results: ResultEvent[]): number {
  const timed = results.filter((r) => r.ms !== undefined)
  const recent = timed.slice(-10)
  const accurate = recent.length >= 4 && recent.filter((r) => r.ok).length / recent.length >= 0.7
  if (!accurate) return 15
  const good = timed.filter((r) => r.ok && r.ms! <= 12_000).length
  return Math.max(6, 15 - Math.floor(good / 4))
}

export const avgMs = (results: ResultEvent[]) => {
  const t = results.filter((r) => r.ms !== undefined).slice(-30)
  return t.length ? Math.round(t.reduce((s, r) => s + r.ms!, 0) / t.length) : null
}
/** Öğrencinin kendi kurduğu cümlelerde kural hatası çıkmama oranı. */
export const accuracy = (results: ResultEvent[]) => {
  const f = results.filter((r) => r.free).slice(-100)
  return f.length ? Math.round((100 * f.filter((r) => r.ok).length) / f.length) : null
}

/** Hata kayıtlarından öncelikli kalıplar: en çok tekrarlanan açık hata önce. */
export function errorPatterns(errors: ErrorEntry[]): { id: string; count: number }[] {
  const m = new Map<string, number>()
  for (const e of errors) if (!e.resolved && e.ref && /^[pc]\d/.test(e.ref)) m.set(e.ref, (m.get(e.ref) ?? 0) + (e.count ?? 1))
  return [...m].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count)
}

export const similar = (all: Pattern[], p: Pattern, n = 4) =>
  all.filter((x) => x.id !== p.id && x.cat === p.cat).sort((a, b) => Math.abs(a.day - p.day) - Math.abs(b.day - p.day)).slice(0, n)

/** Kategori → günlük hayat durumları (görsel simgeyle). */
export const SITUATIONS: Record<string, [icon: string, text: string]> = {
  'Tanışma ve günlük sohbet': ['👋', 'Yeni biriyle tanışırken, komşuyla veya iş yerinde sohbet ederken'],
  'Düşünme ve zaman kazanma': ['🤔', 'Zor bir soru geldiğinde, kelime ararken, sözü toparlarken'],
  'Soru sorma': ['❓', 'Bilgi alırken, sohbeti sürdürürken, sınıfta veya danışmada'],
  'İzin isteme': ['🙋', 'Bir yere oturmadan, bir şeyi kullanmadan önce'],
  'Rica etme': ['🙏', 'Birinden bir şey yapmasını kibarca isterken'],
  'Yardım isteme': ['🆘', 'Formda, makinede, yolda veya derste takıldığında'],
  'Fikir belirtme': ['💭', 'Toplantıda, arkadaş sohbetinde, tartışmada'],
  'Duyguları ifade etme': ['💚', 'Sevinç, kaygı, gurur veya destek anlatırken'],
  'Günlük rutinler': ['⏰', 'Gününü, alışkanlıklarını ve programını anlatırken'],
  'Geçmiş olayları anlatma': ['📜', 'Tatil, anı, deneyim anlatırken'],
  'Gelecek planları': ['🗓', 'Hafta sonu, tatil ve kariyer planı konuşurken'],
  'İstekler ve hedefler': ['🎯', 'Ne istediğini ve neyi hedeflediğini söylerken'],
  'Öneride bulunma': ['💡', 'Bir arkadaşa veya meslektaşa çözüm önerirken'],
  'Katılma ve katılmama': ['🤝', 'Bir görüşü onaylarken veya kibarca karşı çıkarken'],
  'Sebep ve sonuç bildirme': ['🔗', 'Neden ve sonuç bağlarken, gerekçe sunarken'],
  'Karşılaştırma': ['⚖️', 'İki seçeneği, ürünü veya yöntemi kıyaslarken'],
  'Problem çözme': ['🧩', 'Bir arıza veya zorluk anlatırken, çözüm ararken'],
  'Telefon görüşmeleri': ['📞', 'Randevu alırken, birini isterken, mesaj bırakırken'],
  'Seyahat': ['✈️', 'Havalimanı, otel, yol tarifi ve toplu taşımada'],
  'Alışveriş': ['🛍', 'Mağazada, pazarda, kasada'],
  'Restoran': ['🍽', 'Masa ayırtırken, sipariş verirken, hesap isterken'],
  'Sağlık': ['🩺', 'Doktorda, eczanede, rahatsızlığını anlatırken'],
  'Öğretmenlik': ['🧑‍🏫', 'Sınıf yönetirken, geri bildirim verirken, meslektaşla konuşurken'],
  'Akademik İngilizce': ['🎓', 'Araştırma anlatırken, makale tartışırken'],
  'Yapay zekâ ve teknoloji': ['🤖', 'Dijital araçları ve yapay zekâyı tartışırken'],
  'İş görüşmeleri': ['💼', 'Başvuru ve mülakatta kendini anlatırken'],
  'Konferans ve sunumlar': ['📊', 'Poster/sunum anlatırken, soru cevaplarken'],
}
