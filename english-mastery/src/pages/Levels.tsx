import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { LEVELS, type Level, type Unit } from '../lib/content.ts'
import { Bar, Clickable, Mic, Page, Recorder, Say, Tabs, Form } from '../components/ui.tsx'
import { Session } from '../components/session.tsx'
import { Dictation } from './Podcast.tsx'
import { checkSentence } from '../lib/check.ts'
import { shuffle } from '../lib/util.ts'

const PARTS = [['words', 'Kelimeler', 'Words', '🗂'], ['listening', 'Dinleme', 'Listening', '👂'], ['podcast', 'Podcast', 'Podcast', '🎙'],
  ['reading', 'Okuma', 'Reading', '📖'], ['speaking', 'Konuşma', 'Speaking', '🗣'], ['writing', 'Yazma', 'Writing', '✍️']] as const

function unitProgress(u: Unit, words: Map<string, unknown>, done: Record<string, boolean> = {}) {
  const seen = u.wordIds.filter((id) => words.has(id)).length
  const parts = PARTS.filter(([p]) => (p === 'words' ? seen === u.wordIds.length : done[p])).length
  return { seen, parts, pct: ((seen / Math.max(1, u.wordIds.length) + PARTS.slice(1).filter(([p]) => done[p]).length) / PARTS.length) * 100 }
}

export default function Levels() {
  const { t, content, words, days, profile } = useApp()
  const avg = Object.values(profile.skills).reduce((a, b) => a + b, 0) / 6
  const mine: Level = avg < 30 ? 'A1' : avg < 50 ? 'A2' : avg < 70 ? 'B1' : avg < 85 ? 'B2' : 'C1'
  const [level, setLevel] = useState<Level>((sessionStorage.getItem('level') as Level) || mine)
  const pick = (l: Level) => { sessionStorage.setItem('level', l); setLevel(l) }
  const units = content.units.filter((u) => u.level === level)
  const count = content.words.filter((w) => w.lv === level).length
  return (
    <Page title={t('Seviye paketleri', 'Level packs')} sub={t('Her kutu bir paket: kelime, dinleme, podcast, okuma, konuşma, yazma.', 'Each box is a pack: words, listening, podcast, reading, speaking, writing.')}>
      <Tabs<Level> value={level} onChange={pick} tabs={LEVELS.map((l) => [l, l === mine ? `${l} ★` : l])} />
      <p className="muted text-sm">{level}: {count} {t('kelime', 'words')} · {units.length} {t('paket', 'packs')} · ★ {t('tahmini seviyen', 'your estimated level')}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {units.map((u) => {
          const p = unitProgress(u, words, days[u.id])
          return <Link key={u.id} to={`/levels/${u.id}`} className={`card flex flex-col gap-2 !p-4 ${p.parts === PARTS.length ? '!bg-mint dark:!bg-emerald-950' : ''}`}>
            <span className="chip self-start">{u.level} · {t('Paket', 'Pack')} {u.n}</span>
            <b className="flex-1 leading-tight">{u.title}</b>
            <span className="muted text-sm">{u.wordIds.length} {t('kelime', 'words')} · {p.parts}/{PARTS.length} {t('bölüm', 'parts')}</span>
            <Bar value={p.pct} />
          </Link>
        })}
      </div>
      <Link to="/dictionary" className="btn-soft w-full">🔎 {t('Tüm kelimelerde ara', 'Search all words')}</Link>
    </Page>
  )
}

export function UnitPage() {
  const { id } = useParams()
  const app = useApp()
  const { t, content, days, words } = app
  const u = content.units.find((x) => x.id === id)
  const [part, setPart] = useState('')
  if (!u) return <Page title="404" back="/levels">—</Page>
  const done = days[u.id] ?? {}
  const p = unitProgress(u, words, done)
  const podcast = content.podcasts.find((x) => x.day === u.podcastDay)!
  const scene = u.sceneDay ? content.scenes.find((x) => x.day === u.sceneDay) : null
  const patterns = u.patternDay ? content.patterns.filter((x) => x.day === u.patternDay) : []
  const list = u.wordIds.map((w) => content.byId.get(w)!)
  return (
    <Page title={u.title} sub={`${u.level} · ${t('Paket', 'Pack')} ${u.n} · ${p.seen}/${list.length} ${t('kelime görüldü', 'words met')}`} back="/levels">
      <Bar value={p.pct} />
      <div className="grid grid-cols-3 gap-2">
        {PARTS.map(([key, tr, en, icon]) => key === 'podcast'
          ? <Link key={key} to={`/podcast/${u.podcastDay}?unit=${u.id}`} className="card !p-3 text-center"><div className="text-2xl">{icon}</div>{t(tr, en)} {done[key] && '✓'}</Link>
          : <button key={key} type="button" onClick={() => setPart(key)} className={`card cursor-pointer !p-3 text-center ${part === key ? '!ring-2 !ring-brand' : ''}`}>
            <div className="text-2xl">{icon}</div>{t(tr, en)} {(key === 'words' ? p.seen === list.length : done[key]) && '✓'}
          </button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {scene && <Link className="btn-soft" to={`/cinema/${scene.day}`}>🎬 {t('Film sahnesi', 'Scene')}: {scene.title}</Link>}
        {!!patterns.length && <Link className="btn-soft" to={`/patterns/day/${u.patternDay}`}>🧩 {patterns.length} {t('cümle kalıbı', 'patterns')}</Link>}
        {u.grammar.map((g) => <Link key={g} className="btn-soft" to={`/grammar/${g}`}>📐 {content.grammar.find((x) => x.id === g)!.titleTr}</Link>)}
      </div>
      {part === 'words' && <UnitWords unit={u} />}
      {part === 'listening' && <UnitListening unit={u} onDone={() => app.markDone(u.id, 'listening')} />}
      {part === 'reading' && <Reading day={u.podcastDay} onDone={() => app.markDone(u.id, 'reading')} />}
      {part === 'speaking' && <Speaking prompts={podcast.talk} patterns={patterns.slice(0, 3).map((x) => x.frame)} onDone={() => app.markDone(u.id, 'speaking')} />}
      {part === 'writing' && <Writing words={list} title={podcast.title} onDone={() => app.markDone(u.id, 'writing')} />}
    </Page>
  )
}

function UnitWords({ unit }: { unit: Unit }) {
  const { t, content, words } = useApp()
  const [batch, setBatch] = useState<string[] | null>(null)
  const sets = Array.from({ length: Math.ceil(unit.wordIds.length / 10) }, (_, i) => unit.wordIds.slice(i * 10, i * 10 + 10))
  if (batch) return <Session mode="learn" strand="language" words={batch.map((id) => content.byId.get(id)!)}
    done={<button type="button" className="btn" onClick={() => setBatch(null)}>{t('Setlere dön', 'Back to sets')}</button>} />
  return <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
    {sets.map((s, i) => {
      const seen = s.filter((id) => words.has(id)).length
      return <button key={i} type="button" className={`opt !text-center ${seen === s.length ? 'opt-ok' : ''}`} onClick={() => setBatch(s)}>Set {i + 1}<span className="muted block text-sm">{seen}/{s.length}</span></button>
    })}
  </div>
}

function UnitListening({ unit, onDone }: { unit: Unit; onDone: () => void }) {
  const { content } = useApp()
  useStudyTimer('input', 'listening')
  const [lines] = useState(() => {
    const own = unit.wordIds.map((id) => content.byId.get(id)!).filter((w) => w.ex.length && w.ex[0][0].split(' ').length <= 12)
    const pod = content.podcasts.find((p) => p.day === unit.podcastDay)!.lines.filter((l) => l[0].split(' ').length <= 14)
    return shuffle([...shuffle(own).slice(0, 4).map((w) => w.ex[0] as [string, string]), ...shuffle(pod).slice(0, 4)]).slice(0, 6)
  })
  return <Dictation lines={lines} onDone={onDone} />
}

function Reading({ day, onDone }: { day: number; onDone: () => void }) {
  const { content, t, result } = useApp()
  useStudyTimer('input', 'reading')
  const p = content.podcasts.find((x) => x.day === day)!
  const [qs] = useState(() => p.qs.map((q) => ({ ...q, shown: shuffle(q.opts) })))
  const [ans, setAns] = useState<Record<number, string>>({})
  return <div className="space-y-3">
    <article className="card leading-relaxed">{p.lines.map(([en]) => <span key={en}><Clickable text={en} /> </span>)}</article>
    {qs.map((q, i) => <div key={i} className="card space-y-2">
      <b>{q.q}</b>
      {q.shown.map((o) => <button key={o} type="button" disabled={ans[i] !== undefined} className={`opt ${ans[i] !== undefined && o === q.opts[0] ? 'opt-ok' : ans[i] === o ? 'opt-no' : ''}`}
        onClick={() => { const n = { ...ans, [i]: o }; setAns(n); void result('reading', o === q.opts[0]); if (Object.keys(n).length === qs.length) onDone() }}>{o}</button>)}
    </div>)}
    <p className="muted text-sm">{t('Bilmediğin kelimeye dokun.', 'Tap a word you do not know.')}</p>
  </div>
}

function Speaking({ prompts, patterns, onDone }: { prompts: string[]; patterns: string[]; onDone: () => void }) {
  const { t } = useApp()
  useStudyTimer('output', 'coach')
  const [said, setSaid] = useState<Record<number, string>>({})
  return <div className="space-y-3">
    {!!patterns.length && <p className="card !p-3 text-sm">{t('Şu kalıpları kullanmayı dene', 'Try these patterns')}: <b>{patterns.join(' · ')}</b></p>}
    {prompts.map((q, i) => <div key={q} className="card space-y-2">
      <div className="flex items-center gap-2"><Say text={q} /><b>{q}</b></div>
      <Mic continuous onResult={(x) => setSaid((s) => ({ ...s, [i]: x }))} />
      <Recorder />
      <textarea className="input" rows={2} value={said[i] ?? ''} onChange={(e) => setSaid((s) => ({ ...s, [i]: e.target.value }))} placeholder={t('Söylediğin (veya yazdığın) metin', 'What you said')} aria-label="answer" />
      {said[i] && <p className="muted text-sm">{said[i].split(/\s+/).filter(Boolean).length} {t('kelime', 'words')}</p>}
    </div>)}
    <button type="button" className="btn" onClick={onDone}>{t('Konuşmayı tamamladım', 'Done speaking')}</button>
    <Link to="/coach" className="btn-soft">{t('Koçla devam et', 'Continue with the coach')}</Link>
  </div>
}

function Writing({ words, title, onDone }: { words: { w: string; tr: string }[]; title: string; onDone: () => void }) {
  const { t, addError, result } = useApp()
  useStudyTimer('output', 'writing')
  const [targets] = useState(() => shuffle(words).slice(0, 3))
  const [text, setText] = useState('')
  const [notes, setNotes] = useState<string[] | null>(null)
  return <Form className="card space-y-3" onSubmit={(e) => {
    e.preventDefault()
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim())
    const r = checkSentence(text, targets.map((x) => x.w))
    const out = [...r.messages, ...r.issues.map((i) => `“${i.found}” → “${i.fix}” — ${i.why}`)]
    if (sentences.length < 3) out.push(t('En az 3 cümle yazın.', 'Write at least 3 sentences.'))
    for (const i of r.issues) void addError({ module: 'writing', kind: 'quiz', prompt: i.found, answer: i.found, correct: i.fix, note: i.why })
    void result('sentence', !out.length)
    setNotes(out)
    if (sentences.length >= 3 && !r.messages.length) onDone()
  }}>
    <p><b>{title}</b> {t('konusunda en az 3 cümle yaz ve şu kelimeleri kullan:', '— write at least 3 sentences using:')}</p>
    <p>{targets.map((x) => <span key={x.w} className="chip mr-2">{x.w} ({x.tr})</span>)}</p>
    <textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="writing" />
    <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button>
    {notes && (notes.length ? notes.map((n) => <p key={n} className="text-sm text-amber-700 dark:text-amber-400">{n}</p>)
      : <p className="text-emerald-700">✓ {t('Temel kontrolden geçti (her hatayı yakalamaz).', 'Passed the basic check.')}</p>)}
  </Form>
}
