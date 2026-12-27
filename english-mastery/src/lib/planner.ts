/** Günlük ders akışı, Four Strands süre dengesi ve uyarlanabilir yeni kelime sayısı. */
import type { ActivityEvent, ResultEvent, Strand, StudyMode } from './types.ts'

export interface Block {
  id: string; path: string; tr: string; en: string; minutes: number; split: Partial<Record<Strand, number>>
}

const b = (id: string, path: string, tr: string, en: string, split: Partial<Record<Strand, number>>): Block => ({
  id, path, tr, en, split, minutes: Object.values(split).reduce((s, v) => s + v, 0),
})

export function plan(mode: StudyMode, day: number): Block[] {
  const wrapTr = [7, 14, 21, 30].includes(day) ? 'Kapsamlı değerlendirme' : 'Gün sonu değerlendirmesi'
  const P = (m: number[]) => [
    b('review', '/review', 'Aktif kelime tekrarı', 'Active review', { fluency: m[0] }),
    b('words', '/words', 'Yeni görsel kelimeler', 'New words', { language: m[1], output: m[2] }),
    b('patterns', '/patterns/today', 'Cümle kalıpları ve gramer', 'Patterns & grammar', { language: m[3], output: m[4] }),
    b('cinema', `/cinema/${day}`, 'Film sahnesi', 'Cinema scene', { input: m[5] }),
    b('podcast', `/podcast/${day}`, 'Podcast ve dinleme', 'Podcast & listening', { input: m[6] }),
    b('shadow', '/shadowing', 'Shadowing ve telaffuz', 'Shadowing', { fluency: m[7] }),
    b('speak', '/coach', 'Sesli konuşma', 'Speaking', { output: m[8] }),
    b('wrap', '/assessment', wrapTr, 'Daily check', { fluency: m[9] }),
  ].filter((x) => x.minutes > 0)
  if (mode === 'intense') return P([15, 22, 3, 8, 7, 15, 15, 10, 20, 5])
  if (mode === 'standard') return P([12, 18, 2, 5, 5, 11, 12, 8, 15, 2])
  return P([8, 6, 1, 2, 0, 0, 8, 0, 7, 0])
}

export function strandMinutes(events: ActivityEvent[]): Record<Strand, number> {
  const r: Record<Strand, number> = { input: 0, output: 0, language: 0, fluency: 0 }
  for (const e of events) r[e.strand] += e.seconds / 60
  return r
}

/** En geride kalan alanı bulur (toplam süre anlamlıysa). */
export function weakestStrand(m: Record<Strand, number>): { strand: Strand; share: number } | null {
  const total = Object.values(m).reduce((s, v) => s + v, 0)
  if (total < 15) return null
  const [strand, v] = (Object.entries(m) as [Strand, number][]).sort((a, c) => a[1] - c[1])[0]
  return v / total < 0.2 ? { strand, share: v / total } : null
}

export const STRAND_LABEL: Record<Strand, [string, string]> = {
  input: ['Anlam odaklı girdi', 'Meaning-focused input'], output: ['Konuşma ve yazma', 'Meaning-focused output'],
  language: ['Dil yapıları', 'Language-focused learning'], fluency: ['Akıcılık', 'Fluency'],
}
export const STRAND_LINK: Record<Strand, string> = { input: '/podcast', output: '/coach', language: '/words', fluency: '/review' }

export function newWordTarget(mode: StudyMode, reviews: ResultEvent[], dueCount: number): { n: number; reason: string } {
  const base = mode === 'intense' ? 40 : mode === 'standard' ? 30 : 10
  let n = base, reason = 'Standart hedef.'
  const recent = reviews.filter((r) => r.review).slice(-100)
  if (recent.length >= 20) {
    const acc = recent.filter((r) => r.ok).length / recent.length
    if (acc < 0.6) { n = Math.round(base * 0.5); reason = `Son tekrarlarda başarı %${Math.round(acc * 100)}; yük azaltıldı.` }
    else if (acc < 0.75) { n = Math.round(base * 0.75); reason = `Son tekrarlarda başarı %${Math.round(acc * 100)}; yük biraz azaltıldı.` }
    else reason = `Son tekrarlarda başarı %${Math.round(acc * 100)}; tam hedef.`
  }
  if (dueCount > 250) { n = Math.min(n, 10); reason = `${dueCount} tekrar bekliyor; önce tekrarları bitirin.` }
  else if (dueCount > 150) { n = Math.min(n, 20); reason = `${dueCount} tekrar bekliyor; yeni kelime sınırlandı.` }
  return { n, reason }
}

export function currentDay(startDate: string, today: string): number {
  const d = Math.floor((Date.parse(today) - Date.parse(startDate)) / 86_400_000) + 1
  return Math.min(30, Math.max(1, d))
}
