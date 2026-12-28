/** Kalıp Laboratuvarı: 50 günlük hazır veri (public/content/speaking-patterns-tr-en.json) üzerinde saf mantık.
 *  İçerik değiştirilmez; yalnızca okunur, gruplanır ve ilerlemesi hesaplanır. */
import { canonical, dateKey, normalize } from './util.ts'

export type Role = 'plain' | 'pattern' | 'vocabulary' | 'both'
export interface KExample { id: string; english: string; turkish: string; usageLabel: string; segments: { text: string; role: Role }[] }
export interface KPattern { id: string; pattern: string; meaning: string; usage: string; examples: KExample[] }
export interface KWord { word: string; meaning: string; level: string }
export interface KSection { section: number; patterns: KPattern[]; vocabulary: KWord[] }
export interface KData { title: string; notes: string; days: { day: number; sections: KSection[] }[]; vocabulary: KWord[] }

export interface Entry { p: KPattern; day: number; section: number; words: string[]; labels: string[] }
export interface KIndex { data: KData; list: Entry[]; byId: Map<string, Entry>; vocab: Map<string, KWord>; groups: Map<string, string[]> }

const IRREGULAR: Record<string, string> = { children: 'child', people: 'person', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth' }
/** Cümledeki çekimli hâli (students, saved, planning) sözlükteki kelimeye bağlar. */
export function lemma(token: string, vocab: { has(w: string): boolean }): string | null {
  const w = token.trim().toLowerCase()
  const tries = [w, IRREGULAR[w], w.replace(/ies$/, 'y'), w.replace(/ied$/, 'y'), w.replace(/s$/, ''), w.replace(/es$/, ''),
    w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ed$/, ''), w.replace(/d$/, ''), w.replace(/(.)\1(ing|ed)$/, '$1')]
  return tries.find((x) => !!x && vocab.has(x)) ?? null
}

const LEAD = new Set("i you he she we they it do does did am is are was were be been being can could will would shall should may might must have has had why what how where when who not don't didn't doesn't haven't hasn't isn't aren't wasn't weren't won't can't couldn't wouldn't never going just".split(' '))
/** "Why do you start + verb-ing?" ve "I start + verb-ing" aynı temel yapıda toplanır. */
export function coreOf(pattern: string): string {
  const words = pattern.toLowerCase().replace(/[’]/g, "'").replace(/[?!.,;:]/g, ' ').replace(/…/g, ' … ').split(/\s+/).filter(Boolean)
  let i = 0
  while (i < words.length - 1 && LEAD.has(words[i])) i++
  if (words[i] === 'to' && i < words.length - 1) i++
  const rest = words.slice(i)
  rest[0] = rest[0].replace(/(..)(ing|ed|s)$/, '$1').replace(/(.)\1$/, '$1').replace(/e$/, '')
  // yalnızca yardımcı fiil + özneden oluşan kalıplar (Can you + verb?) birbirine karıştırılmasın
  return rest[0] === '+' ? words.join(' ') : rest.join(' ')
}

export function buildIndex(data: KData): KIndex {
  const vocab = new Map(data.vocabulary.map((v) => [v.word.toLowerCase(), v]))
  const list: Entry[] = [], groups = new Map<string, string[]>()
  for (const d of data.days) for (const s of d.sections) for (const p of s.patterns) {
    const words = new Set<string>()
    for (const e of p.examples) for (const g of e.segments) if (g.role === 'vocabulary' || g.role === 'both') {
      const w = lemma(g.text, vocab) ?? lemma(g.text.trim().split(/\s+/)[0], vocab)
      if (w) words.add(w)
    }
    list.push({ p, day: d.day, section: s.section, words: [...words], labels: [...new Set(p.examples.map((e) => e.usageLabel))] })
    const key = coreOf(p.pattern)
    groups.set(key, [...(groups.get(key) ?? []), p.id])
  }
  return { data, list, byId: new Map(list.map((x) => [x.p.id, x])), vocab, groups }
}

let cache: Promise<KIndex> | null = null
let ready: KIndex | null = null
/** Yüklendiyse hemen döner; alt bileşenler ilk çizimde boş veri görmesin. */
export const readyKalip = () => ready
export function loadKalip(): Promise<KIndex> {
  cache ??= fetch('./content/speaking-patterns-tr-en.json').then((r) => {
    if (!r.ok) throw new Error(`Kalıp verisi yüklenemedi (${r.status}).`)
    return r.json()
  }).then((d) => (ready = buildIndex(d))).catch((e) => { cache = null; throw e })
  return cache
}

// ---------- ilerleme ----------
export type Grade = 'again' | 'hard' | 'good' | 'easy'
export const KLADDER = [1, 3, 7, 14, 30]
export interface KItem {
  seen?: string // ilk görüldüğü gün
  attempts: number; recalls: number; lapses: number
  step: number; due: number; last?: Grade; reviewed?: string
  own: string[]; fav?: boolean
  made?: boolean // kendi cümlesini kurdu; metin silinse de ilerleme kalır
}
/** Yarım kalan dersin yeri; bitince done kalır. */
export interface KLesson { step: number; n: number; wrong: string[]; offset: number[]; done?: boolean; score?: number }
export interface KState {
  lessons?: Record<string, KLesson> // anahtar: "gün-bölüm"
  start?: string
  items: Record<string, KItem>
  evals: Record<string, { rating: number; correct: number; total: number; note: string }> // gün sonu, anahtar: gün no
}
export const emptyState = (): KState => ({ items: {}, evals: {} })
export const emptyItem = (): KItem => ({ attempts: 0, recalls: 0, lapses: 0, step: 0, due: 0, own: [] })

const DAY = 86_400_000
export const AGAIN_MS = 10 * 60_000
export function gradeItem(item: KItem, grade: Grade, now = new Date()): KItem {
  const today = dateKey(now), ok = grade !== 'again'
  const next: KItem = { ...item, seen: item.seen ?? today, attempts: item.attempts + 1, recalls: item.recalls + (ok ? 1 : 0), last: grade, reviewed: today }
  if (!ok) return { ...next, lapses: item.lapses + 1, step: 0, due: +now + AGAIN_MS }
  // aynı gün, vadesi gelmeden verilen olumlu cevap aralığı büyütmez
  if (grade !== 'hard' && item.reviewed === today && item.step > 0 && item.due > +now) return next
  const step = grade === 'hard' ? Math.max(1, item.step) : Math.min(KLADDER.length, item.step + (grade === 'easy' ? 2 : 1))
  return { ...next, step, due: +now + KLADDER[step - 1] * DAY }
}

/** Görmek yetmez: en az bir başarılı aktif hatırlama VE kendi kurduğun en az bir cümle. */
export const learned = (i?: KItem) => !!i && i.recalls > 0 && (!!i.made || i.own.length > 0)
export const practiced = (i?: KItem) => !!i && (i.attempts > 0 || i.own.length > 0)
export const met = (i?: KItem) => !!i && !!i.seen
export const hardItem = (i?: KItem) => !!i && (i.last === 'again' || i.last === 'hard')
export const kDue = (s: KState, now = Date.now()) => Object.entries(s.items).filter(([, i]) => i.attempts > 0 && i.due <= now)
  .sort(([, a], [, b]) => Number(b.last === 'again') - Number(a.last === 'again') || a.due - b.due).map(([id]) => id)

export function counts(ix: KIndex, s: KState) {
  const out = { met: { patterns: 0, words: new Set<string>() }, practiced: { patterns: 0, words: new Set<string>() }, learned: { patterns: 0, words: new Set<string>() } }
  for (const [id, item] of Object.entries(s.items)) {
    const e = ix.byId.get(id)
    if (!e) continue
    for (const [key, test] of [['met', met], ['practiced', practiced], ['learned', learned]] as const) if (test(item)) {
      out[key].patterns++
      for (const w of e.words) out[key].words.add(w)
    }
  }
  return out
}

export function kalipDay(s: KState, today = dateKey()): number {
  if (!s.start) return 1
  const diff = Math.round((Date.parse(today) - Date.parse(s.start)) / DAY)
  return Math.min(50, Math.max(1, diff + 1))
}

// ---------- alıştırmalar ----------
/** Büyük/küçük harf, noktalama ve yaygın kısaltmalar eşitlenir ('d ve 's'in iki açılımı da kabul edilir). */
export function sameAnswer(a: string, b: string): boolean {
  const forms = (s: string) => {
    const n = normalize(s).replace(/\blet's\b/g, 'let us')
    return [canonical(n.replace(/'d\b/g, ' would')), canonical(n.replace(/'d\b/g, ' had')), canonical(n.replace(/'s\b/g, ' has')), canonical(n)]
  }
  const x = forms(a), y = forms(b)
  return !!normalize(a) && x.some((v) => y.includes(v))
}

/** Boşluk doldurma: önce hedef kelimeyi, yoksa kalıp parçasını boşalt. */
export function cloze(e: KExample): { before: string; answer: string; after: string } {
  let i = e.segments.findIndex((g) => g.role === 'vocabulary')
  if (i < 0) i = e.segments.findIndex((g) => g.role === 'both')
  if (i < 0) i = e.segments.findIndex((g) => g.role === 'pattern')
  if (i < 0) i = 0
  const g = e.segments[i].text, answer = g.trim().replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '')
  const at = g.indexOf(answer)
  const join = (x: typeof e.segments) => x.map((s) => s.text).join('')
  return { before: join(e.segments.slice(0, i)) + g.slice(0, at), answer, after: g.slice(at + answer.length) + join(e.segments.slice(i + 1)) }
}

export type Form = 'all' | 'question' | 'negative' | 'statement'
export const isQuestion = (s: string) => s.trim().endsWith('?')
export const isNegative = (s: string) => /n't\b|\bnot\b|\bnever\b|\bno\b/i.test(s)
export const personOf = (s: string): string => {
  const m = s.match(/^(?:(?:why|what|how|where|when) )?(?:(?:do|does|did|will|would|can|could|are|is|am|was|were|have|has|should|may)(?:n't)? )?(I|you|he|she|it|we|they)\b/i)
  return m ? (m[1].toLowerCase() === 'i' ? 'I' : m[1].toLowerCase()) : ''
}

/** Kalıbın sabit kelimeleri (yer tutucu ve parantez dışı). */
export function anchorWords(pattern: string): string[] {
  return canonical(pattern.split(/\+|…|\.\.\./)[0].split(' / ')[0].replace(/\(.*?\)/g, ' ')).split(' ').filter((w) => w && !['x', 'y', 'verb', 'noun', 'adjective'].includes(w))
}
const BE = /^(am|is|are|was|were|be|been)$/
const SUBJECT = /^(i|you|he|she|it|we|they)$/
/** Cümlede kalıbın sabit kelimeleri sırayla geçiyor mu (özne ve çekim farkı serbest). Dil bilgisi onayı değildir. */
export function usesAnchor(sentence: string, pattern: string): boolean {
  const words = canonical(sentence).split(' ')
  const norm = (w: string) => (BE.test(w) ? 'be' : SUBJECT.test(w) ? '§' : w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/e$/, ''))
  const hay = words.map(norm)
  let at = 0
  return anchorWords(pattern).map(norm).filter((w) => !['§', 'do', 'doe', 'did', 'will', 'why'].includes(w)).every((w) => {
    const k = hay.indexOf(w, at)
    if (k < 0) return false
    at = k + 1
    return true
  })
}
