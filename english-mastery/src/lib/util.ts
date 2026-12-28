export const dateKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function shuffle<T>(a: T[], rnd: () => number = Math.random): T[] {
  const r = a.slice()
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()

const EXPAND: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'], [/\b(\w+)'re\b/g, '$1 are'], [/\b(\w+)'ve\b/g, '$1 have'], [/\b(\w+)'ll\b/g, '$1 will'],
  [/\bcan't\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\b(\w+)n't\b/g, '$1 not'], [/\b(it|he|she|that|there|what|where)'s\b/g, '$1 is'],
]
export const canonical = (s: string) => EXPAND.reduce((t, [r, v]) => t.replace(r, v), normalize(s))

export function levenshtein(a: string[], b: string[]): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

/** 0..1 — kelime düzeyinde metin benzerliği (telaffuz puanı DEĞİLDİR). */
export function textMatch(said: string, target: string): number {
  const a = canonical(said).split(' ').filter(Boolean), b = canonical(target).split(' ').filter(Boolean)
  if (!b.length) return 0
  return Math.max(0, 1 - levenshtein(a, b) / Math.max(a.length, b.length))
}

/** Hedefteki hangi kelimeler söylenen/yazılan metinde sırasıyla bulundu (LCS). */
export function diffWords(said: string, target: string): { word: string; ok: boolean }[] {
  const t = target.split(/\s+/).filter(Boolean)
  const a = canonical(said).split(' '), b = t.map(canonical)
  const n = a.length, m = b.length
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const ok = new Array<boolean>(m).fill(false)
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) { ok[j] = true; i++; j++ } else if (L[i + 1][j] >= L[i][j + 1]) i++
    else j++
  }
  return t.map((word, j) => ({ word, ok: ok[j] }))
}
