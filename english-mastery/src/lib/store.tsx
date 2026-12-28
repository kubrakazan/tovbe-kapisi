import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Grade } from 'ts-fsrs'
import { db, write } from './db.ts'
import { loadContent, type Content } from './content.ts'
import { newProgress, review, Rating, dueQueue } from './srs.ts'
import { PATTERN_LADDER } from './lab.ts'
import { emptyState, emptyItem, type KItem, type KLesson, type KState } from './kalip.ts'
import { currentDay, newWordTarget } from './planner.ts'
import { setSpeechDefaults } from './speech.ts'
import type { ActivityEvent, ErrorEntry, Evidence, ItemProgress, Pattern, Profile, ResultEvent, Settings, Skill, Strand, TutorSession } from './types.ts'
import { dateKey } from './util.ts'

const DEFAULT_SETTINGS: Settings = {
  uiLang: 'tr', theme: 'system', mode: 'intense', accent: 'US', rate: 0.9, reminderTime: '21:00', timezone: 'Europe/Istanbul',
  onboarded: false, focus: true, chat: 'none', tts: 'browser', stt: 'browser',
}
const defaultProfile = (): Profile => ({
  skills: { vocab: 40, listening: 30, reading: 45, grammar: 40, sentence: 35, speaking: 25 }, placedAt: null, startDate: dateKey(), assessments: [],
})

interface Data {
  settings: Settings; profile: Profile; words: Map<string, ItemProgress>; patterns: Map<string, ItemProgress>
  events: ActivityEvent[]; errors: ErrorEntry[]; results: ResultEvent[]; days: Record<string, Record<string, boolean>>
  personal: string[] // kişisel kalıp listesi
  seenEx: Set<string> // karşılaşılan örnek cümleler ("p1:3")
  sessions: TutorSession[]; custom: Pattern[] // öğretmenin ürettiği kişisel kalıplar
  kalip: KState // Kalıp Laboratuvarı ilerlemesi; ayrı anahtar, eski kayıtlara dokunmaz
}

async function loadData(): Promise<Data> {
  const d = await db()
  const [settings, profile, days, words, patterns, events, errors, results, personal, seenEx, sessions, custom, kalip] = await Promise.all([
    d.get('kv', 'settings'), d.get('kv', 'profile'), d.get('kv', 'days'), d.getAll('words'), d.getAll('patterns'),
    d.getAll('events'), d.getAll('errors'), d.getAll('results'), d.get('kv', 'personal'), d.get('kv', 'seenEx'), d.get('kv', 'sessions'), d.get('kv', 'custom'), d.get('kv', 'kalip'),
  ])
  const p = profile ?? defaultProfile()
  if (!profile) await d.put('kv', p, 'profile')
  return {
    settings: { ...DEFAULT_SETTINGS, ...settings }, profile: p, days: days ?? {},
    words: new Map(words.map((w: ItemProgress) => [w.id, w])), patterns: new Map(patterns.map((w: ItemProgress) => [w.id, w])),
    events, errors, results, personal: personal ?? [], seenEx: new Set<string>(seenEx ?? []), sessions: sessions ?? [], custom: custom ?? [], kalip: { ...emptyState(), ...kalip },
  }
}

function makeActions(data: Data, bump: () => void) {
  // Bellekteki veri hemen güncellenir ve ekran yenilenir; diske yazma ekranı bekletmez.
  const put = async (store: 'words' | 'patterns', v: ItemProgress) => { data[store].set(v.id, v); bump(); await write((d) => d.put(store, v)) }
  const addRow = async <T extends { id?: number }>(store: 'events' | 'errors' | 'results', list: T[], row: T) => {
    list.push(row)
    bump()
    const id = await write((d) => d.add(store, { ...row }))
    if (id !== undefined) row.id = id as number
  }
  const kv = async (key: string, v: unknown) => { bump(); await write((d) => d.put('kv', v, key)) }
  return {
    setSettings: (s: Partial<Settings>) => { data.settings = { ...data.settings, ...s }; return kv('settings', data.settings) },
    setProfile: (p: Partial<Profile>) => { data.profile = { ...data.profile, ...p }; return kv('profile', data.profile) },
    markDone: (key: string, part: string) => {
      data.days = { ...data.days, [key]: { ...data.days[key], [part]: true } }
      return kv('days', data.days)
    },
    logTime: (strand: Strand, seconds: number, module: string) =>
      seconds >= 1 ? addRow('events', data.events, { ts: Date.now(), date: dateKey(), strand, seconds: Math.round(seconds), module }) : Promise.resolve(),
    addError: (e: Omit<ErrorEntry, 'ts' | 'resolved'>) => {
      // Aynı hata tekrarlanırsa yeni satır açılmaz: sayaç artar ve çözülmüşse yeniden açılır.
      const same = data.errors.find((x) => x.prompt === e.prompt && x.module === e.module && x.correct === e.correct)
      if (!same) return addRow<ErrorEntry>('errors', data.errors, { ...e, ts: Date.now(), resolved: 0, count: 1 })
      Object.assign(same, { ...e, ts: Date.now(), resolved: 0, count: (same.count ?? 1) + 1 })
      bump()
      return write((d) => d.put('errors', same)).then(() => {})
    },
    addPersonal: (ids: string[]) => {
      const fresh = ids.filter((id) => !data.personal.includes(id))
      if (!fresh.length) return Promise.resolve()
      data.personal = [...data.personal, ...fresh]
      return kv('personal', data.personal)
    },
    removePersonal: (id: string) => { data.personal = data.personal.filter((x) => x !== id); return kv('personal', data.personal) },
    saveSession: (s: TutorSession) => {
      data.sessions = [...data.sessions.filter((x) => x.id !== s.id), s]
      return kv('sessions', data.sessions)
    },
    updateKalipItem: (id: string, change: (i: KItem) => KItem) => {
      data.kalip = { ...data.kalip, start: data.kalip.start ?? dateKey(), items: { ...data.kalip.items, [id]: change(data.kalip.items[id] ?? emptyItem()) } }
      return kv('kalip', data.kalip)
    },
    saveLesson: (key: string, lesson: KLesson) => {
      data.kalip = { ...data.kalip, lessons: { ...data.kalip.lessons, [key]: lesson } }
      return kv('kalip', data.kalip)
    },
    saveKalip: (patch: Partial<KState>) => { data.kalip = { ...data.kalip, ...patch }; return kv('kalip', data.kalip) },
    addCustom: (list: Pattern[]) => {
      if (!list.length) return Promise.resolve()
      data.custom = [...data.custom, ...list]
      return kv('custom', data.custom)
    },
    /** Konuşmaları, ses kayıtlarını ve onlardan doğan hata kayıtlarını siler. ids verilmezse hepsi. */
    deleteSessions: async (ids?: string[]) => {
      const gone = data.sessions.filter((s) => !ids || ids.includes(s.id))
      const d = await db()
      for (const s of gone) if (s.audio) await d.delete('media', s.audio)
      const mine = data.errors.filter((e) => (!ids && (e.module.startsWith('tutor') || e.module === 'coach' || e.module === 'lab' || e.module === 'kalip')) || gone.some((s) => e.module === `tutor:${s.id}`))
      for (const e of mine) await d.delete('errors', e.id!)
      data.errors = data.errors.filter((e) => !mine.includes(e))
      data.sessions = data.sessions.filter((s) => !gone.includes(s))
      if (!ids) {
        // kalıp kayıtlarında saklanan kendi cümlelerin de silinmesi
        for (const p of data.patterns.values()) if (p.own.length) await put('patterns', { ...p, own: [] })
        data.kalip = { ...data.kalip, items: Object.fromEntries(Object.entries(data.kalip.items).map(([k, i]) => [k, { ...i, own: [] }])), evals: Object.fromEntries(Object.entries(data.kalip.evals).map(([k, e]) => [k, { ...e, note: '' }])) }
        await kv('kalip', data.kalip)
        for (const k of await d.getAllKeys('media')) if (String(k).startsWith('rec:')) await d.delete('media', k)
      }
      await kv('sessions', data.sessions)
    },
    markSeen: (keys: string[]) => {
      const fresh = keys.filter((k) => !data.seenEx.has(k))
      if (!fresh.length) return Promise.resolve()
      for (const k of fresh) data.seenEx.add(k)
      return kv('seenEx', [...data.seenEx])
    },
    resolveError: async (e: ErrorEntry) => { e.resolved = 1; bump(); await write((d) => d.put('errors', e)) },
    /** Bir beceride sonuç: profil üstel ortalamayla güncellenir (uyarlanabilir zorluk). */
    result: (skill: Skill, ok: boolean, isReview = false, extra: Pick<ResultEvent, 'ref' | 'ms' | 'free'> = {}) => {
      const skills = { ...data.profile.skills }
      skills[skill] = Math.round((skills[skill] * 0.97 + (ok ? 100 : 0) * 0.03) * 10) / 10
      data.profile = { ...data.profile, skills }
      void kv('profile', data.profile)
      return addRow('results', data.results, { ts: Date.now(), date: dateKey(), skill, ok, review: isReview, ...extra })
    },
    reviewWord: (id: string, grade: Grade, evidence: Evidence | null) =>
      put('words', review(data.words.get(id) ?? newProgress(id), grade, evidence)),
    reviewPattern: (id: string, ok: boolean, own?: string, evidence: Evidence = own ? 'use' : 'recall') => {
      const p = review(data.patterns.get(id) ?? newProgress(id), ok ? Rating.Good : Rating.Again, ok ? evidence : null, new Date(), PATTERN_LADDER)
      return put('patterns', own ? { ...p, own: [...p.own.slice(-9), own] } : p)
    },
  }
}

type App = Data & ReturnType<typeof makeActions> & {
  content: Content; t: (tr: string, en: string) => string; day: number; today: string; version: number
  due: ItemProgress[]; target: { n: number; reason: string }; reload: () => Promise<void>
}
const Ctx = createContext<App | null>(null)
export const useApp = () => useContext(Ctx)!

export function AppProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<Content | null>(null)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const actions = useRef<ReturnType<typeof makeActions> | null>(null)
  const reload = async () => {
    const d = await loadData()
    actions.current = makeActions(d, () => setVersion((v) => v + 1))
    setData(d)
    setVersion((v) => v + 1)
  }
  useEffect(() => {
    loadContent().then(setContent).catch((e) => setError(String(e.message ?? e)))
    reload().catch((e) => setError(String(e.message ?? e)))
  }, [])

  const settings = data?.settings
  useEffect(() => {
    if (!settings) return
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.lang = settings.uiLang
    setSpeechDefaults({ accent: settings.accent, rate: settings.rate, provider: settings.tts })
  }, [settings, version])

  const value = useMemo(() => {
    if (!content || !data || !actions.current) return null
    const merged = data.custom.length ? { ...content, patterns: [...content.patterns, ...data.custom] } : content
    const today = dateKey()
    const due = dueQueue([...data.words.values()])
    return {
      ...data, ...actions.current, content: merged, today, version, reload, due,
      day: currentDay(data.profile.startDate, today),
      t: (tr: string, en: string) => (data.settings.uiLang === 'tr' ? tr : en),
      target: newWordTarget(data.settings.mode, data.results, due.length),
    } as App
  }, [content, data, version])

  if (error) return <p className="p-8 text-center text-red-600">{error}</p>
  if (!value) return <p className="p-8 text-center text-slate-500">Yükleniyor…</p>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Sayfada geçen etkin süreyi Four Strands alanına yazar (sekme görünür ve son 2 dk içinde etkileşim varsa). */
export function useStudyTimer(strand: Strand, module: string, active = true) {
  const { logTime } = useApp()
  const log = useRef(logTime)
  log.current = logTime
  useEffect(() => {
    if (!active) return
    let acc = 0, last = Date.now(), touched = Date.now()
    const touch = () => { touched = Date.now() }
    const tick = () => {
      const now = Date.now()
      if (document.visibilityState === 'visible' && (now - touched < 120_000 || speechSynthesis?.speaking)) acc += Math.min(5, (now - last) / 1000)
      last = now
      if (acc >= 30) { void log.current(strand, acc, module); acc = 0 }
    }
    const id = setInterval(tick, 5000)
    for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, touch, true)
    return () => {
      clearInterval(id)
      tick()
      if (acc >= 3) void log.current(strand, acc, module)
      for (const e of ['pointerdown', 'keydown', 'scroll']) removeEventListener(e, touch, true)
    }
  }, [strand, module, active])
}
