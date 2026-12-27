import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Recorder, Say, Tabs } from '../../components/ui.tsx'
import { join, patternStatus, PATTERN_LADDER, PATTERN_STATUS, sentence, similar, SITUATIONS, thinkSeconds } from '../../lib/lab.ts'
import { isDue } from '../../lib/srs.ts'
import { speak } from '../../lib/speech.ts'
import { diffWords, shuffle, textMatch } from '../../lib/util.ts'
import type { Pattern } from '../../lib/types.ts'
import { AnswerBox, askOf, Builder, Colored, Feedback, sayOf, useEvaluate, useRecord, Voices, type Question, type Verdict } from './shared.tsx'
import Conversation from './Conversation.tsx'

export const STAGES = [['discover', 'Keşfet', 'Discover'], ['listen', 'Dinle', 'Listen'], ['shadow', 'Shadowing', 'Shadowing'], ['swap', 'Değiştir', 'Swap'],
  ['recall', 'Hatırla', 'Recall'], ['fast', 'Hızlı cevap', 'Fast'], ['talk', 'Konuş', 'Talk'], ['test', 'Kalıcılık', 'Retention']] as const
type Stage = (typeof STAGES)[number][0]

export default function PatternStages() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const app = useApp()
  const { content, t, patterns, seenEx } = app
  const p = content.patterns.find((x) => x.id === id)
  const stage = (STAGES.find((s) => s[0] === params.get('stage'))?.[0] ?? 'discover') as Stage
  useStudyTimer(stage === 'recall' || stage === 'fast' ? 'fluency' : stage === 'listen' || stage === 'discover' ? 'input' : 'language', 'patterns', !!p && stage !== 'talk')
  if (!p) return <Page title="404" back="/lab/library">—</Page>
  const st = patternStatus(patterns.get(p.id), p.ex.some((_, i) => seenEx.has(`${p.id}:${i}`)))
  const n = STAGES.findIndex((s) => s[0] === stage)
  const go = (s: Stage) => setParams({ stage: s }, { replace: true })
  const next = content.patterns[content.patterns.indexOf(p) + 1]
  return (
    <Page key={p.id} title={p.frame} sub={<>{p.tr} · {p.level} · {t(...PATTERN_STATUS[st])}</>} back="/lab/library">
      <Tabs<Stage> value={stage} onChange={go} tabs={STAGES.map(([k, tr, en], i) => [k, `${i + 1}. ${t(tr, en)}`])} />
      {stage === 'discover' && <Discover p={p} />}
      {stage === 'listen' && <Listen p={p} />}
      {stage === 'shadow' && <Shadow p={p} />}
      {stage === 'swap' && <section className="card space-y-3"><h2>{t('Kelime değiştir', 'Substitution')}</h2><Builder p={p} onSeen={(i) => void app.markSeen([`${p.id}:${i}`])} />
        <Link to={`/patterns/${p.id}`} className="btn-soft w-full">🧩 {t('Alıştırmalar: sürükle-bırak, tamamlama, çeviri', 'More exercises')}</Link></section>}
      {stage === 'recall' && <Recall p={p} />}
      {stage === 'fast' && <Fast p={p} />}
      {stage === 'talk' && <Talk p={p} />}
      {stage === 'test' && <Retention p={p} />}
      {n < STAGES.length - 1 ? <button type="button" className="btn w-full" onClick={() => go(STAGES[n + 1][0])}>{t('Sonraki aşama', 'Next stage')}: {t(STAGES[n + 1][1], STAGES[n + 1][2])} →</button>
        : next && <Link to={`/lab/p/${next.id}`} className="btn w-full">{t('Sonraki kalıp', 'Next pattern')} →</Link>}
    </Page>
  )
}

function Discover({ p }: { p: Pattern }) {
  const { t, content, personal, addPersonal, removePersonal, markSeen } = useApp()
  const [icon, where] = SITUATIONS[p.cat]
  useEffect(() => { void markSeen([`${p.id}:${p.ans}`]) }, [p.id])
  const mine = personal.includes(p.id)
  return <>
    <section className="card space-y-3">
      <div className="flex items-center gap-4"><span className="text-5xl" aria-hidden>{icon}</span><div><b>{p.cat}</b><p className="muted text-sm">{where}</p></div></div>
      <div className="rounded-2xl bg-sky-soft p-3 text-xl dark:bg-slate-800"><Colored p={p} i={0} /><p className="mt-1 text-base">{p.ex[0].tr}</p></div>
      <p><b>{t('Anlamı', 'Meaning')}:</b> {p.tr}</p>
      <p><b>{t('Kullanım amacı', 'Use')}:</b> {p.use}</p>
      <p><b>{t('Yapı', 'Structure')}:</b> {p.logic}</p>
      <p className="muted text-sm">{t('Koyu: sabit bölüm · Açık renk: değişken bölüm', 'Dark: fixed · Light: variable')}</p>
      <button type="button" className="btn-soft" onClick={() => (mine ? removePersonal(p.id) : addPersonal([p.id]))}>{mine ? '★ ' + t('Kişisel listemde', 'On my list') : '☆ ' + t('Kişisel listeme ekle', 'Add to my list')}</button>
    </section>
    <section className="card space-y-2"><h2>{t('Mini diyalog', 'Mini dialogue')}</h2>
      <p className="flex gap-2"><Say text={p.ask[0]} opts={{ voice: 0 }} /><span><b>A:</b> {p.ask[0]}<span className="muted block text-sm">{p.ask[1]}</span></span></p>
      <p className="flex gap-2"><Say text={sentence(p, p.ans)} opts={{ voice: 1 }} /><span><b>B:</b> {sentence(p, p.ans)}<span className="muted block text-sm">{p.ex[p.ans].tr}</span></span></p>
    </section>
    <section className="card space-y-2"><h2>{t('Sık yapılan hata', 'Common mistake')}</h2>
      <p className="text-rose-600">✗ {p.mistake[0]}</p><p className="text-emerald-700 dark:text-emerald-400">✓ {p.mistake[1]}</p><p className="muted text-sm">{p.mistake[2]}</p>
    </section>
    <section className="card space-y-2"><h2>{t('Benzer kalıplar', 'Related patterns')}</h2>
      {similar(content.patterns, p).map((x) => <Link key={x.id} to={`/lab/p/${x.id}`} className="block"><b>{x.frame}</b> <span className="muted text-sm">{x.tr}</span></Link>)}
    </section>
  </>
}

function Listen({ p }: { p: Pattern }) {
  const { t, markSeen } = useApp()
  const [rate, setRate] = useState(0.75)
  const [hide, setHide] = useState(false)
  useEffect(() => { void markSeen(p.ex.map((_, i) => `${p.id}:${i}`)) }, [p.id])
  return <section className="card space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className={rate < 0.9 ? 'btn' : 'btn-soft'} onClick={() => setRate(0.75)}>🐢 {t('Yavaş', 'Slow')}</button>
      <button type="button" className={rate >= 0.9 ? 'btn' : 'btn-soft'} onClick={() => setRate(1)}>{t('Doğal', 'Natural')}</button>
      <button type="button" className="btn-soft" onClick={() => setHide(!hide)}>{hide ? t('Türkçeyi göster', 'Show Turkish') : t('Türkçeyi gizle', 'Hide Turkish')}</button>
    </div>
    <p className="muted text-sm">{p.ex.length} {t('örnek', 'examples')}</p>
    <ul className="space-y-3">{p.ex.map((e, i) => <li key={i}>
      <div className="flex flex-wrap items-center gap-2"><Colored p={p} i={i} /><Say text={join(e.parts)} label="US" opts={{ accent: 'US', rate }} /><Say text={join(e.parts)} label="UK" opts={{ accent: 'UK', rate }} /></div>
      {!hide && <p className="muted text-sm">{e.tr}</p>}
    </li>)}</ul>
  </section>
}

function Shadow({ p }: { p: Pattern }) {
  const { t, markSeen } = useApp()
  const [i, setI] = useState(0)
  const [said, setSaid] = useState('')
  const text = sentence(p, i)
  useEffect(() => { void markSeen([`${p.id}:${i}`]) }, [p.id, i])
  return <section className="card space-y-3"><h2>Shadowing · {i + 1}/{p.ex.length}</h2>
    <p className="text-xl">{said ? diffWords(said, text).map((w, k) => <span key={k} className={w.ok ? 'text-emerald-700' : 'text-rose-600'}>{w.word} </span>) : text}</p>
    <p className="muted">{p.ex[i].tr}</p>
    <div className="flex flex-wrap gap-2"><Voices text={text} /><Say text={text} label={t('Yavaş', 'Slow')} opts={{ rate: 0.7 }} /></div>
    <Mic key={i} onResult={setSaid} label={t('Tekrar et', 'Repeat')} />
    <Recorder key={`r${i}`} />
    {said && <p className="muted text-sm">{t('Tanınan kelime eşleşmesi', 'Recognised words')}: %{Math.round(textMatch(said, text) * 100)} — {t('bu bir telaffuz puanı değildir.', 'not a pronunciation score.')}</p>}
    <button type="button" className="btn-soft" onClick={() => { setI((i + 1) % p.ex.length); setSaid('') }}>{t('Sonraki cümle', 'Next')} →</button>
  </section>
}

function Recall({ p }: { p: Pattern }) {
  const { t } = useApp()
  const evaluate = useEvaluate(), record = useRecord()
  const list = useMemo<Question[]>(() => [askOf(p), ...shuffle(p.ex.map((_, i) => i).filter((i) => i !== p.ans)).map((i) => sayOf(p, i))], [p.id])
  const [i, setI] = useState(0)
  const [v, setV] = useState<Verdict | null>(null)
  const q = list[i % list.length]
  const scene = i % list.length === 0
  return <section className="card space-y-3"><h2>{t('Hatırla: cevabı görmeden kur', 'Recall without seeing the answer')}</h2>
    <div className="rounded-2xl bg-gradient-to-br from-sky-soft to-mint p-4 text-ink">
      <p className="text-3xl" aria-hidden>{SITUATIONS[p.cat][0]}</p>
      {scene ? <><p className="text-lg font-semibold">{q.q}</p><p className="text-sm">{q.tr}</p></> : <p className="text-lg font-semibold">{q.tr}</p>}
    </div>
    <p className="muted text-sm">{t('Kalıp', 'Pattern')}: {p.tr}</p>
    <AnswerBox key={i} onSubmit={async (a, ms, spoken) => {
      const verdict = await evaluate(p, a, q.model)
      await record(p, verdict, { answer: a, prompt: scene ? q.q : q.tr, ms: scene ? ms : undefined, spoken })
      setV(verdict)
    }} />
    {v && <><Feedback v={v} model={q.model} /><button type="button" className="btn-soft" onClick={() => { setI(i + 1); setV(null) }}>{t('Sıradaki', 'Next')} →</button></>}
  </section>
}

function Fast({ p }: { p: Pattern }) {
  const { t, results } = useApp()
  const evaluate = useEvaluate(), record = useRecord()
  const [q, setQ] = useState<Question | null>(null)
  const [left, setLeft] = useState(0)
  const [v, setV] = useState<(Verdict & { ms: number }) | null>(null)
  const limit = thinkSeconds(results)
  const order = useRef([p.ans, ...shuffle(p.ex.map((_, i) => i).filter((i) => i !== p.ans))])
  const n = useRef(0)
  const started = useRef(0)
  useEffect(() => {
    if (!q || v) return
    const id = setInterval(() => setLeft(Math.max(0, limit - (Date.now() - started.current) / 1000)), 250)
    return () => clearInterval(id)
  }, [q, v])
  const ask = () => {
    const k = n.current++
    const next = k === 0 ? askOf(p) : sayOf(p, order.current[k % order.current.length])
    started.current = Date.now(); setLeft(limit); setV(null); setQ(next)
    if (k === 0) void speak(next.q)
  }
  return <section className="card space-y-3"><h2>⏱ {t('Hızlı cevap', 'Fast response')}</h2>
    <p className="muted">{t(`Düşünme süresi ${limit} sn. Doğru cevap verdikçe kısalır. Süre dolsa da cevaplayabilirsin: önce doğruluk.`, `${limit}s thinking time. It shrinks as you improve; accuracy first.`)}</p>
    {!q ? <button type="button" className="btn" onClick={ask}>{t('Başla', 'Start')}</button> : <>
      <p className="text-2xl" data-testid="countdown">{v ? `${(v.ms / 1000).toFixed(1)} sn` : `${Math.ceil(left)} sn`}</p>
      <p className="text-xl font-semibold">{q.q.startsWith('How do you say') ? q.tr : q.q}</p>
      <AnswerBox key={n.current} onSubmit={async (a, ms, spoken) => {
        const verdict = await evaluate(p, a, q.model)
        await record(p, verdict, { answer: a, prompt: q.q.startsWith('How do you say') ? q.tr : q.q, ms, spoken })
        setV({ ...verdict, ms })
      }} />
      {v && <><Feedback v={v} model={q.model} />{v.ms > limit * 1000 && <p className="muted text-sm">{t('Süreyi biraz aştın; sorun değil, tekrar dene.', 'A bit over time.')}</p>}<button type="button" className="btn-soft" onClick={ask}>{t('Sıradaki', 'Next')} →</button></>}
    </>}
  </section>
}

function Talk({ p }: { p: Pattern }) {
  const { content, personal } = useApp()
  // hedef kalıp + kişisel listeden/benzerlerden iki kalıp (araya karıştırma)
  const questions = useMemo(() => {
    const extra = [...personal.filter((id) => id !== p.id).map((id) => content.patterns.find((x) => x.id === id)!), ...similar(content.patterns, p)]
    return [p, ...[...new Set(extra)].filter(Boolean).slice(0, 2), p].map((x, k) => (k === 3 ? sayOf(x, (x.ans + 1) % x.ex.length) : askOf(x)))
  }, [p.id])
  return <Conversation questions={questions} />
}

function Retention({ p }: { p: Pattern }) {
  const { t, patterns } = useApp()
  const x = patterns.get(p.id)
  const due = x && isDue(x)
  return <>
    <section className="card space-y-2">
      <h2>{t('Kalıcılık testi', 'Retention test')}</h2>
      <p>{t('Tekrar günleri', 'Review days')}: {PATTERN_LADDER.slice(1).join(' · ')} {t('(başarına göre kayar)', '(adapts to performance)')}</p>
      <p data-testid="due">{!x ? t('Henüz çalışmadın; aşağıdaki testle başlayabilirsin.', 'Not practised yet.') : due ? '🔔 ' + t('Tekrar zamanı geldi.', 'Due now.') : `${t('Sonraki tekrar', 'Next review')}: ${new Date(x.card.due).toLocaleDateString('tr-TR')}`}</p>
      <p className="muted text-sm">{t('"Öğrenildi" sayılması için farklı günlerde kendi cümlenle hatasız kullanman gerekir; okumak yetmez.', 'Mastery needs correct independent use on different days.')}</p>
    </section>
    <Recall p={p} />
  </>
}
