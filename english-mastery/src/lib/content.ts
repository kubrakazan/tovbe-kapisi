import type { GrammarTopic, Pattern, Podcast, Scene, Word } from './types.ts'

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = (typeof LEVELS)[number]
export type Entry = Word & { lv: Level; auto?: boolean; def?: string; core: boolean }

export interface Unit {
  id: string; level: Level; n: number; title: string; podcastDay: number; sceneDay: number | null; patternDay: number | null
  wordIds: string[]; grammar: string[]
}
export interface Content {
  words: Entry[]; core: Entry[]; byId: Map<string, Entry>; patterns: Pattern[]; podcasts: Podcast[]; scenes: Scene[]
  grammar: GrammarTopic[]; themes: Record<string, { tr: string; en: string }>; units: Unit[]
}

/** Seviye → podcast günleri. Her podcast bir ünite kutusu olur. */
const UNIT_DAYS: Record<Level, number[]> = {
  A1: [1, 2, 3, 4, 5, 6, 7, 8], A2: [9, 10, 11, 12, 13, 14, 15, 16], B1: [17, 18, 19, 20, 21, 22, 23],
  B2: [24, 25, 26, 27, 28, 29, 30], C1: [31, 32, 33], C2: [34, 35, 36],
}

async function get<T>(name: string): Promise<T> {
  const r = await fetch(`content/${name}.json`)
  if (!r.ok) throw new Error(`İçerik yüklenemedi: ${name}`)
  return r.json()
}

export async function loadContent(): Promise<Content> {
  const [raw, lex, patterns, podcasts, scenes, grammar, themes] = await Promise.all([
    get<Word[]>('words'), get<any[]>('lex'), get<Pattern[]>('patterns'), get<Podcast[]>('podcasts'), get<Scene[]>('scenes'),
    get<GrammarTopic[]>('grammar'), get<Content['themes']>('themes'),
  ])
  const core: Entry[] = raw.map((w) => ({
    ...w, core: true,
    lv: (w.cefr as Level) ?? (w.day <= 7 ? 'A1' : w.day <= 14 ? 'A2' : w.day <= 21 ? 'B1' : 'B2'),
  }))
  const extra: Entry[] = lex.map((x) => ({
    id: x.id, w: x.w, pos: x.pos, tr: x.tr, ex: x.ex ? [[x.ex, '']] : [], col: [], syn: x.syn ?? '', ant: '', day: 0,
    ipaUS: x.ipaUS, ipaUK: x.ipaUK, cefr: x.lv, zipf: 0, lv: x.lv, auto: !!x.auto, def: x.def, core: false,
  }))
  const words = [...core, ...extra]
  const units: Unit[] = []
  for (const level of LEVELS) {
    const days = UNIT_DAYS[level]
    const list = words.filter((w) => w.lv === level)
    const size = Math.ceil(list.length / days.length)
    days.forEach((d, i) => {
      const pod = podcasts.find((p) => p.day === d)!
      units.push({
        id: `${level}-${i + 1}`, level, n: i + 1, title: pod.title, podcastDay: d,
        sceneDay: d <= 30 ? d : null, patternDay: d <= 30 ? d : null,
        wordIds: list.slice(i * size, (i + 1) * size).map((w) => w.id),
        grammar: grammar.filter((g) => g.day === d).map((g) => g.id),
      })
    })
  }
  return { words, core, byId: new Map(words.map((w) => [w.id, w])), patterns, podcasts, scenes, grammar, themes, units }
}

const IRREGULAR: Record<string, string> = {
  am: 'be', is: 'be', are: 'be', was: 'be', were: 'be', been: 'be', went: 'go', gone: 'go', did: 'do', done: 'do', has: 'have', had: 'have',
  said: 'say', made: 'make', got: 'get', took: 'take', came: 'come', saw: 'see', seen: 'see', knew: 'know', thought: 'think', found: 'find',
  gave: 'give', told: 'tell', felt: 'feel', left: 'leave', kept: 'keep', taught: 'teach', bought: 'buy', brought: 'bring', met: 'meet',
  ran: 'run', sat: 'sit', stood: 'stand', wrote: 'write', written: 'write', spoke: 'speak', paid: 'pay', sent: 'send', children: 'child',
  people: 'person', men: 'man', women: 'woman', better: 'good', best: 'good',
}

/** Metindeki bir sözcüğün sözlük maddesini bulur (basit çekim çözümleme). */
export function lookup(byId: Map<string, Entry>, token: string): Entry | undefined {
  const t = token.toLowerCase().replace(/[^a-z'-]/g, '').replace(/'(s|re|ve|ll|d|m)$/, '')
  if (!t) return
  const tries = [t, IRREGULAR[t], t.replace(/ies$/, 'y'), t.replace(/es$/, ''), t.replace(/s$/, ''), t.replace(/ied$/, 'y'),
    t.replace(/ed$/, ''), t.replace(/d$/, ''), t.replace(/(.)\1ed$/, '$1'), t.replace(/ing$/, ''), t.replace(/ing$/, 'e'),
    t.replace(/(.)\1ing$/, '$1'), t.replace(/er$/, ''), t.replace(/ly$/, '')]
  for (const k of tries) if (k && byId.has(k)) return byId.get(k)
}
