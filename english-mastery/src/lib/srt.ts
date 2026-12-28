export interface Cue { start: number; end: number; text: string }

export function parseSrt(src: string): Cue[] {
  const time = (s: string) => {
    const p = s.trim().replace(',', '.').split(':').map(Number)
    return p.reduce((a, b) => a * 60 + b, 0)
  }
  return src.replace(/\r/g, '').split(/\n\n+/).flatMap((block) => {
    const lines = block.split('\n')
    const i = lines.findIndex((l) => l.includes('-->'))
    if (i < 0) return []
    const [a, b] = lines[i].split('-->')
    const text = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim()
    return text ? [{ start: time(a), end: time(b.trim().split(' ')[0]), text }] : []
  })
}
