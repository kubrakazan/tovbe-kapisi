import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Say, Form } from '../../components/ui.tsx'
import { hasTTS, speak, stopSpeaking } from '../../lib/speech.ts'
import { checkGrammar } from '../../lib/check.ts'
import { shuffle } from '../../lib/util.ts'
import { cloze, gradeItem, sameAnswer, usesAnchor, type KExample, type KPattern, type KSection } from '../../lib/kalip.ts'
import { Legend, Loading, NoVoice, Segments, useKalip, Voice } from './shared.tsx'
import { HUES } from './Today.tsx'

export default function Lesson() {
  const { ix, error } = useKalip()
  const { day = '1', section = '1' } = useParams()
  if (!ix) return <Loading error={error} />
  const d = Math.min(50, Math.max(1, Number(day) || 1)), s = Math.min(5, Math.max(1, Number(section) || 1))
  return <Run key={`${d}-${s}`} day={d} sec={ix.data.days[d - 1].sections[s - 1]} />
}

type Kind = 'listen' | 'write' | 'order'
interface Q { kind: Kind; p: KPattern; e: KExample; options: string[] }
const STEPS = ['👂 Dinle ve oku', '✅ Test', '✍️ Cümle kur', '🏆 Sonuç']

function makeQuestions(sec: KSection, offset: number[]): Q[] {
  const all = sec.patterns.flatMap((p) => p.examples.map((e) => e.turkish))
  const q = (kind: Kind, shift: number) => sec.patterns.map((p, i) => {
    const e = p.examples[(offset[i] + shift) % p.examples.length]
    const options = kind === 'listen' ? shuffle([e.turkish, ...shuffle([...new Set(all)].filter((x) => x !== e.turkish)).slice(0, 3)]) : []
    return { kind, p, e, options }
  })
  return [...q('listen', 0), ...q('write', 1), ...q('order', 2)]
}

function Run({ day, sec }: { day: number; sec: KSection }) {
  const app = useApp()
  const { t, kalip, updateKalipItem, saveLesson } = app
  const key = `${day}-${sec.section}`
  // yarım kalan ders kaldığı yerden açılır; biten ders baştan başlar
  const [saved] = useState(() => { const l = kalip.lessons?.[key]; return l && l.step < 3 ? l : undefined })
  const [step, setStep] = useState(saved?.step ?? 0)
  const [n, setN] = useState(saved?.n ?? 0)
  const [offset] = useState(() => saved?.offset ?? sec.patterns.map((p) => kalip.items[p.id]?.attempts ?? 0))
  const [questions] = useState(() => makeQuestions(sec, offset))
  const id = (q: Q) => `${q.kind}:${q.e.id}`
  const [wrong, setWrong] = useState<Q[]>(() => questions.filter((q) => saved?.wrong.includes(id(q))))
  useEffect(() => {
    const before = kalip.lessons?.[key]
    if (!before && !step && !n) return // yalnızca açıp çıkmak "yarım ders" sayılmaz
    void saveLesson(key, { step, n, offset, wrong: wrong.map(id), done: before?.done || step === 3, score: step === 3 ? questions.length - wrong.length : before?.score })
  }, [step, n, wrong])
  const restart = () => { setWrong([]); setN(0); setStep(0) }
  useStudyTimer(step === 2 ? 'output' : 'language', 'kalip-ders')
  useEffect(() => { scrollTo(0, 0); stopSpeaking() }, [step, n])
  const hue = HUES[sec.section - 1]

  // kayıtlar beklenmez: bellek hemen güncellenir, telefonda yazma takılsa bile ders ilerler
  const finishTest = (misses: Q[]) => {
    for (const p of sec.patterns) {
      const missed = misses.filter((m) => m.p.id === p.id).length
      // yanlışı olan kalıp erken tekrara alınır; doğru yaptığı sorular yine de başarılı hatırlama sayılır
      void updateKalipItem(p.id, (i) => {
        const next = gradeItem(i, missed ? 'again' : 'good')
        return missed && missed < questions.filter((q) => q.p.id === p.id).length ? { ...next, recalls: next.recalls + 1 } : next
      })
    }
    setStep(2); setN(0)
  }
  const answered = (q: Q, ok: boolean) => {
    void app.result(q.kind === 'listen' ? 'listening' : 'sentence', ok, false)
    const misses = ok ? wrong : [...wrong, q]
    setWrong(misses)
    if (n + 1 < questions.length) setN(n + 1)
    else finishTest(misses)
  }

  return <Page title={`${t('Gün', 'Day')} ${day} · ${t('Bölüm', 'Section')} ${sec.section}`} back={`/?g=${day}`}>
    <div className="flex gap-1">{STEPS.map((label, i) => <div key={label} aria-current={i === step ? 'step' : undefined} className={`flex-1 rounded-2xl p-2 text-center text-xs font-semibold sm:text-sm ${i === step ? `bg-gradient-to-br ${hue} text-white` : i < step ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'}`}>{label}</div>)}</div>
    {step < 3 && (step > 0 || n > 0) && <button type="button" className="muted block w-full cursor-pointer text-center text-sm underline" onClick={restart}>↺ {t('Kaldığın yerdesin · Baştan başla', 'Resumed · Start over')}</button>}
    {step === 0 && <Learn key={n} p={sec.patterns[n]} hue={hue} n={n} onSeen={() => updateKalipItem(sec.patterns[n].id, (i) => (i.seen ? i : { ...i, seen: app.today }))}
      onBack={n ? () => setN(n - 1) : undefined} onNext={() => { if (n < 3) setN(n + 1); else { setStep(1); setN(0) } }} />}
    {step === 1 && <>
      <p className="text-center font-semibold" data-testid="progress">{t('Soru', 'Question')} {n + 1} / {questions.length}</p>
      <Question key={n} q={questions[n]} onDone={(ok) => answered(questions[n], ok)} />
    </>}
    {step === 2 && <Own key={n} p={sec.patterns[n]} n={n} onNext={() => { if (n < 3) setN(n + 1); else { setStep(3); setN(0) } }} />}
    {step === 3 && <section className="space-y-3">
      <div className={`rounded-3xl bg-gradient-to-br ${hue} p-6 text-center text-white`} data-testid="score">
        <p className="text-5xl">{wrong.length === 0 ? '🌟' : wrong.length <= 4 ? '👏' : '💪'}</p>
        <p className="text-3xl font-bold">{questions.length - wrong.length} / {questions.length}</p>
        <p>{wrong.length ? t('Yanlışlarını aşağıda dinle. Bu kalıplar yakında tekrar karşına gelecek.', 'Listen to your mistakes; these patterns will come back soon.') : t('Hepsi doğru!', 'All correct!')}</p>
      </div>
      {wrong.map((q) => <div key={q.kind + q.e.id} className="card flex items-center justify-between gap-2 !p-3"><span><Segments e={q.e} /><span className="muted block text-sm">{q.e.turkish}</span></span><Voice text={q.e.english} /></div>)}
      {sec.patterns.some((p) => !kalip.items[p.id]?.made) && <p className="text-center text-sm">{t('Kendi cümleni kurmadığın kalıplar "öğrenildi" sayılmaz.', 'Patterns without your own sentence are not marked learned.')}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {sec.section < 5 ? <Link className="btn" to={`/ders/${day}/${sec.section + 1}`}>{t('Sonraki bölüm', 'Next section')} ›</Link>
          : <Link className="btn" to={`/kalip/day/${day}/end`}>🌙 {t('Gün sonu', 'End of day')}</Link>}
        <Link className="btn-soft" to={`/?g=${day}`}>{t('Ders listesi', 'Lessons')}</Link>
      </div>
    </section>}
  </Page>
}

function Learn({ p, hue, n, onSeen, onBack, onNext }: { p: KPattern; hue: string; n: number; onSeen: () => void; onBack?: () => void; onNext: () => void }) {
  const { t } = useApp()
  const [playing, setPlaying] = useState(-1)
  const alive = useRef(true)
  useEffect(() => { onSeen(); alive.current = true; return () => { alive.current = false } }, [])
  const playAll = async () => {
    for (let i = 0; i < p.examples.length && alive.current; i++) { setPlaying(i); await speak(p.examples[i].english) }
    if (alive.current) setPlaying(-1)
  }
  return <>
    <section className={`rounded-3xl bg-gradient-to-br ${hue} p-5 text-white`}>
      <p className="text-sm opacity-90">{t('Kalıp', 'Pattern')} {n + 1} / 4</p>
      <p className="text-3xl font-bold" lang="en">{p.pattern}</p>
      <p className="mt-1 text-xl">= {p.meaning}</p>
      <p className="mt-2 rounded-2xl bg-white/20 p-3 text-sm">💡 {p.usage}</p>
      {hasTTS() && <button type="button" className="mt-3 cursor-pointer rounded-full bg-white px-5 py-2 font-bold text-slate-900" onClick={playAll}>▶ {t('Hepsini dinle', 'Play all')}</button>}
    </section>
    <NoVoice />
    <Legend />
    <ol className="space-y-2">{p.examples.map((e, i) => <li key={e.id} className={`card space-y-1 !p-4 ${i === playing ? '!ring-4 !ring-yellow-400' : ''}`}>
      <p className="text-xl"><Segments e={e} /></p>
      <p className="muted">{e.turkish}</p>
      <div className="flex items-center justify-between gap-2"><span className="chip">{e.usageLabel}</span><Voice text={e.english} /></div>
    </li>)}</ol>
    <div className="flex justify-between gap-2">
      <button type="button" className="btn-soft" disabled={!onBack} onClick={onBack}>‹ {t('Geri', 'Back')}</button>
      <button type="button" className="btn" onClick={onNext}>{n < 3 ? t('Sonraki kalıp', 'Next pattern') : t('Teste geç', 'Start test')} ›</button>
    </div>
  </>
}

const TITLE: Record<Kind, [string, string]> = {
  listen: ['👂 Dinle, doğru Türkçesini seç', 'bg-sky-600'],
  write: ['✏️ Boşluğa eksik bölümü yaz', 'bg-amber-600'],
  order: ['🧩 Kelimeleri sıraya diz', 'bg-violet-600'],
}

function Question({ q, onDone }: { q: Q; onDone: (ok: boolean) => void }) {
  const { t } = useApp()
  const { e, kind } = q
  const gap = useMemo(() => cloze(e), [e])
  const tokens = useMemo(() => {
    const w = e.english.split(' ').map((text, k) => ({ text, k }))
    const out = shuffle(w)
    return w.length > 1 && out.every((o, k) => o.k === k) ? [...out.slice(1), out[0]] : out
  }, [e])
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [choice, setChoice] = useState('')
  const [ok, setOk] = useState<boolean | null>(null)
  const busy = useRef(false)
  useEffect(() => { if (kind === 'listen') void speak(e.english) }, [])
  const verdict = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ok !== null) verdict.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [ok])
  const built = picked.map((k) => tokens.find((o) => o.k === k)!.text).join(' ')
  const grade = () => setOk(kind === 'write' ? sameAnswer(text, gap.answer) || sameAnswer(gap.before + text + gap.after, e.english) : sameAnswer(built, e.english))
  return <Form className="card space-y-3" onSubmit={(ev) => { ev.preventDefault(); if (ok === null && (kind === 'write' ? text.trim() : picked.length)) grade() }}>
    <p className={`rounded-2xl ${TITLE[kind][1]} p-3 text-center font-semibold text-white`}>{TITLE[kind][0]}</p>
    {kind === 'listen' && <>
      {hasTTS() ? <div className="flex justify-center gap-2"><Say text={e.english} label={t('Tekrar dinle', 'Again')} className="btn" /><Say text={e.english} label="🐢" opts={{ rate: 0.6 }} /></div>
        : <p className="text-xl" lang="en">{e.english}</p>}
      <div className="space-y-2">{q.options.map((o) => <button key={o} type="button" disabled={ok !== null} data-correct={o === e.turkish}
        className={`opt ${ok !== null && o === e.turkish ? 'opt-ok' : choice === o && ok === false ? 'opt-no' : ''}`} onClick={() => { setChoice(o); setOk(o === e.turkish) }}>{o}</button>)}</div>
    </>}
    {kind !== 'listen' && <p className="text-xl">{e.turkish}</p>}
    {kind === 'write' && <>
      <p className="text-xl" lang="en" data-testid="cloze">{gap.before}<span className="mx-1 inline-block min-w-16 border-b-4 border-amber-500">&nbsp;</span>{gap.after}</p>
      <input className="input" value={text} disabled={ok !== null} onChange={(v) => setText(v.target.value)} aria-label="recall" autoComplete="off" autoCapitalize="off" placeholder={`${gap.answer[0]}… (${gap.answer.length} ${t('harf', 'letters')})`} />
    </>}
    {kind === 'order' && <>
      <div className="flex min-h-14 flex-wrap gap-2 rounded-2xl border-2 border-dashed border-violet-400 p-2" aria-label="sentence" lang="en">{picked.map((k) =>
        <button key={k} type="button" disabled={ok !== null} className="btn !bg-violet-600" onClick={() => setPicked(picked.filter((p) => p !== k))}>{tokens.find((o) => o.k === k)!.text}</button>)}</div>
      <div className="flex flex-wrap gap-2" data-testid="tokens" lang="en">{tokens.filter((o) => !picked.includes(o.k)).map((o) =>
        <button key={o.k} type="button" disabled={ok !== null} className="btn-soft" onClick={() => setPicked([...picked, o.k])}>{o.text}</button>)}</div>
    </>}
    {ok === null && kind !== 'listen' && <div className="flex gap-2">
      <button type="submit" className="btn" disabled={kind === 'write' ? !text.trim() : !picked.length}>{t('Kontrol et', 'Check')}</button>
      <button type="button" className="btn-soft" onClick={() => setOk(false)}>{t('Bilmiyorum', "I don't know")}</button>
    </div>}
    {ok !== null && <div ref={verdict} className={`space-y-2 rounded-2xl p-4 ${ok ? 'bg-emerald-100 dark:bg-emerald-950' : 'bg-rose-100 dark:bg-rose-950'}`} data-testid="verdict">
      <p className="text-lg font-bold">{ok ? `✓ ${t('Doğru!', 'Correct!')}` : `✗ ${t('Doğrusu:', 'Answer:')}`}</p>
      <p className="text-xl"><Segments e={e} /></p>
      <p>{e.turkish}</p>
      <div className="flex flex-wrap items-center justify-between gap-2"><Voice text={e.english} />
        <span className="flex gap-2">{!ok && kind !== 'listen' && <button type="button" className="btn-soft" onClick={() => setOk(true)}>{t('Cevabım da doğruydu', 'Mine was right too')}</button>}
          <button type="button" className="btn" onClick={() => { if (busy.current) return; busy.current = true; onDone(ok) }}>{t('Devam', 'Next')} ›</button></span></div>
    </div>}
  </Form>
}

function Own({ p, n, onNext }: { p: KPattern; n: number; onNext: () => void }) {
  const app = useApp()
  const { t, updateKalipItem } = app
  const [text, setText] = useState('')
  const [notes, setNotes] = useState<string[] | null>(null)
  const check = () => {
    const out = checkGrammar(text).map((f) => `“${f.found}” → “${f.fix}” — ${f.why}`)
    if (!usesAnchor(text, p.pattern)) out.push(`Kalıbı kullanmayı dene: ${p.pattern}`)
    if (text.trim().split(/\s+/).length < 3) out.push('En az 3 kelimelik bir cümle kur.')
    if (/[çğışöü]/i.test(text)) out.push('Cümlede Türkçe harf var.')
    setNotes(out)
  }
  const save = async () => {
    await updateKalipItem(p.id, (i) => ({ ...i, made: true, own: [...i.own.slice(-9), text.trim()] }))
    await app.result('sentence', true, false)
    onNext()
  }
  return <section className="card space-y-3">
    <p className="rounded-2xl bg-teal-600 p-3 text-center font-semibold text-white">✍️ {t('Kendinle ilgili bir cümle kur', 'Make a sentence about yourself')} ({n + 1}/4)</p>
    <p className="text-2xl font-bold" lang="en">{p.pattern}</p>
    <p>{p.meaning}</p>
    <p className="muted text-sm" lang="en">{t('Örnek', 'Example')}: {p.examples[0].english}</p>
    <Mic onResult={(v) => { setText(v); setNotes(null) }} />
    <textarea className="input" rows={2} value={text} onChange={(e) => { setText(e.target.value); setNotes(null) }} aria-label="own sentence" placeholder={t('İngilizce yaz veya söyle', 'Type or say it')} />
    {notes && <div className="space-y-1" data-testid="talk-check">{notes.length ? notes.map((x) => <p key={x} className="text-amber-700 dark:text-amber-400">✏️ {x}</p>) : <p className="text-emerald-700 dark:text-emerald-400">✓ {t('Bilinen bir hata bulunmadı.', 'No known mistake found.')}</p>}
      <p className="muted text-xs">{t('Bu basit denetim her hatayı yakalamaz.', 'This simple check misses mistakes.')}</p></div>}
    <div className="flex flex-wrap gap-2">
      {notes === null ? <button type="button" className="btn" disabled={!text.trim()} onClick={check}>{t('Kontrol et', 'Check')}</button>
        : <button type="button" className="btn-green" onClick={save}>{t('Kaydet ve devam', 'Save and continue')}</button>}
      <button type="button" className="btn-soft" onClick={onNext}>{t('Geç', 'Skip')}</button>
    </div>
  </section>
}
