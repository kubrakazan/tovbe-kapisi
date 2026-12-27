/** Aralıklı tekrar: FSRS (ts-fsrs) + başlangıç merdiveni (aynı gün, 1, 3, 7, 14, 28 gün). */
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs'
import type { Evidence, ItemProgress, SrsCard, WordStatus } from './types.ts'
import { dateKey } from './util.ts'

export { Rating }
export const LADDER = [0, 1, 3, 7, 14, 28]
const DAY = 86_400_000
const SAME_DAY_MS = 10 * 60_000
const scheduler = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: false }))

const pack = (c: Card): SrsCard => ({ ...c, due: +c.due, last_review: c.last_review ? +c.last_review : undefined }) as SrsCard
const unpack = (c: SrsCard): Card => ({ ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }) as unknown as Card

export function newProgress(id: string, now = new Date()): ItemProgress {
  return {
    id, card: pack(createEmptyCard(now)), step: 0, lastOk: true, introduced: dateKey(now), seen: 0, correct: 0, wrong: 0,
    evidence: { recall: [], listening: [], use: [], speaking: [] }, own: [],
  }
}

/** Bir etkinlik sonucunu işler. Aynı gün, vadesi gelmemiş doğru cevaplar aralığı şişirmez; yalnızca kanıt sayılır. */
export function review(p: ItemProgress, grade: Grade, evidence: Evidence | null, now = new Date(), ladder: number[] = LADDER): ItemProgress {
  const ok = grade !== Rating.Again
  const today = dateKey(now)
  const next: ItemProgress = { ...p, seen: p.seen + 1, correct: p.correct + (ok ? 1 : 0), wrong: p.wrong + (ok ? 0 : 1), lastOk: ok,
    evidence: { ...p.evidence } }
  if (ok && evidence && !next.evidence[evidence].includes(today)) next.evidence[evidence] = [...next.evidence[evidence], today]

  const reviewedToday = p.card.last_review !== undefined && dateKey(new Date(p.card.last_review)) === today
  if (ok && reviewedToday && p.card.due > +now) return next

  const card = pack(scheduler.next(unpack(p.card), now, grade).card)
  if (!ok) {
    next.step = 0
    card.due = +now + SAME_DAY_MS
    card.scheduled_days = 0
  } else {
    const first = p.card.last_review === undefined
    next.step = first ? 0 : grade === Rating.Hard ? Math.max(1, p.step) : p.step + 1
    const fsrsDays = (card.due - +now) / DAY
    let days: number
    if (next.step === 0) days = grade === Rating.Easy ? 1 : 0
    else if (next.step < ladder.length) {
      const base = ladder[next.step]
      days = Math.min(base * 1.5, Math.max(base * 0.5, fsrsDays))
    } else days = Math.max(ladder[ladder.length - 1], fsrsDays)
    card.due = days === 0 ? +now + SAME_DAY_MS : +now + Math.round(days) * DAY
    card.scheduled_days = Math.round(days)
  }
  next.card = card
  return next
}

/** Kalıcı öğrenilmiş saymak için: farklı günlerde hatırlama + dinleme + cümlede kullanma kanıtı ve uzun aralık. */
export function status(p: ItemProgress | undefined): WordStatus {
  if (!p || p.seen === 0) return 'new'
  if (!p.lastOk) return 'review_needed'
  const e = p.evidence
  if (e.recall.length >= 2 && e.listening.length >= 1 && e.use.length >= 1 && (p.card.scheduled_days >= 21 || p.step >= 5)) return 'mastered'
  if (p.step >= 2) return 'remembering'
  return 'learning'
}

export const STATUS_LABEL: Record<WordStatus, [string, string]> = {
  new: ['Yeni', 'New'], learning: ['Öğreniliyor', 'Learning'], review_needed: ['Tekrar gerekli', 'Needs review'],
  remembering: ['Hatırlanıyor', 'Remembering'], mastered: ['Kalıcı öğrenildi', 'Mastered'],
}

export const isDue = (p: ItemProgress, now = Date.now()) => p.card.due <= now

/** Tekrar sırası: yanlışlar önce, sonra en çok gecikenler. */
export function dueQueue(all: ItemProgress[], now = Date.now()): ItemProgress[] {
  return all.filter((p) => p.seen > 0 && isDue(p, now)).sort((a, b) => Number(a.lastOk) - Number(b.lastOk) || a.card.due - b.card.due)
}
