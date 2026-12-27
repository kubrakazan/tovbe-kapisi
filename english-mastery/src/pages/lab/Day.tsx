import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Say, Tabs } from '../../components/ui.tsx'
import { Session } from '../../components/session.tsx'
import { errorPatterns, sentence, usesPattern } from '../../lib/lab.ts'
import { isDue } from '../../lib/srs.ts'
import { shuffle, textMatch } from '../../lib/util.ts'
import type { Pattern } from '../../lib/types.ts'
import { AnswerBox, askOf, Colored, Feedback, sayOf, useEvaluate, useRecord, Voices, type Question, type Verdict } from './shared.tsx'
import Conversation from './Conversation.tsx'

const useDay = () => {
  const app = useApp()
  const day = Math.min(30, Math.max(1, Number(useParams().day) || app.day))
  const list = app.content.patterns.filter((p) => p.day === day)
  return { app, day, list, key: `lab${day}`, done: app.days[`lab${day}`] ?? {} }
}

export default function LabDay() {
  const { app, day, list, done } = useDay()
  const { t, content, patterns, errors, personal, words, today } = app
  const learned = [...words.values()].filter((w) => w.introduced === today).length
  const review = [...new Set([...errorPatterns(errors).map((x) => x.id), ...[...patterns.values()].filter((x) => isDue(x)).map((x) => x.id), ...personal])]
    .map((id) => content.patterns.find((p) => p.id === id)!).filter((p) => p && p.day !== day).slice(0, 8)
  const seen = list.reduce((s, p) => s + p.ex.filter((_, i) => app.seenEx.has(`${p.id}:${i}`)).length, 0)
  const step = (part: string, to: string, icon: string, title: string, sub: string) => <Link to={to} className="card flex items-center gap-3 !p-3">
    <span className="text-2xl">{done[part] ? '✅' : icon}</span><span><b>{title}</b><span className="muted block text-sm">{sub}</span></span>
  </Link>
  return <Page title={`${t('Gün', 'Day')} ${day} · Pattern Lab`} sub={`${Object.keys(done).length} / 9 ${t('bölüm tamam', 'parts done')}`} back="/lab">
    <section className="card space-y-2"><h2>1. {t('Aralıklı tekrar', 'Spaced review')}</h2>
      {review.length ? review.map((p) => <Link key={p.id} to={`/lab/p/${p.id}?stage=test`} className="block"><b>{p.frame}</b> <span className="muted text-sm">{p.tr}</span></Link>)
        : <p className="muted">{t('Bugün tekrar bekleyen kalıp yok.', 'Nothing due.')}</p>}
    </section>
    <section className="card space-y-1"><h2>2. {list.length} {t('yeni kalıp', 'new patterns')}</h2>
      {list.map((p) => <Link key={p.id} to={`/lab/p/${p.id}`} className="block">{patterns.has(p.id) ? '✓' : '○'} <b>{p.frame}</b> <span className="muted text-sm">{p.tr}</span></Link>)}
    </section>
    {step('words', `/lab/day/${day}/words`, '🗂', `3. ${t('35 yeni kelime', '35 new words')}`, `${t('Bugün öğrenilmeye başlanan', 'Started today')}: ${learned}`)}
    {step('drill', `/lab/day/${day}/drill`, '🪜', `4. ${t('150 örnek cümle: tanı → anla → hatırla → kullan', '150 examples in stages')}`, `${t('Karşılaşılan', 'Met')}: ${seen}/150`)}
    {step('podcast', `/lab/scene/${day}?kind=podcast`, '🎙', `5. ${t('Kalıp podcasti', 'Pattern podcast')}`, t('Günün kalıplarıyla soru-cevap', 'Q&A with today’s patterns'))}
    {step('scene', `/lab/scene/${day}`, '🎬', `6. ${t('Kısa sahne', 'Short scene')}`, t('Animasyonlu, altyazılı, rol yapmalı', 'Animated with role-play'))}
    {step('shadow', `/lab/day/${day}/drill?tab=shadow`, '👥', '7. Shadowing', t('10 cümle', '10 sentences'))}
    {step('qa', `/lab/day/${day}/talk`, '🗣', `8. ${t('Sesli soru-cevap', 'Spoken Q&A')}`, t('Tek tek 10 soru', '10 questions'))}
    {step('free', `/lab/day/${day}/talk?kind=free`, '🎤', `9. ${t('Doğaçlama konuşma', 'Free speaking')}`, t('Günün kalıplarıyla kendi konuşman', 'Your own talk'))}
    {step('eval', `/lab/day/${day}/drill?tab=eval`, '📝', `10. ${t('Gün sonu değerlendirmesi', 'End-of-day check')}`, t('10 cümle', '10 items'))}
    {done.eval && <p className="chip">{t('Gün değerlendirildi', 'Day evaluated')}</p>}
    {Object.keys(done).length >= 8 && <p className="card">🎉 {t('Harika, bugünün programı neredeyse tamam.', 'Great work.')}</p>}
    <button type="button" className="btn-soft w-full" onClick={() => app.markDone(today, 'patterns')}>{t('Kalıp bölümünü günlük planda tamamlandı say', 'Mark in daily plan')}</button>
  </Page>
}

/** 35 kelime, 10'arlı setler hâlinde. */
export function LabWords() {
  const { app, day, key } = useDay()
  const { t, content, words, today } = app
  const [batch, setBatch] = useState<string[] | null>(null)
  const learned = [...words.values()].filter((w) => w.introduced === today).length
  const left = Math.max(0, 35 - learned)
  const queue = content.core.filter((w) => !words.has(w.id))
  useEffect(() => { if (left === 0 && !app.days[key]?.words) void app.markDone(key, 'words') }, [left])
  return <Page title={t('35 yeni kelime', '35 new words')} sub={`${learned} / 35`} back={`/lab/day/${day}`}>
    {batch ? <Session mode="learn" strand="language" words={batch.map((id) => content.byId.get(id)!)} done={<button type="button" className="btn" onClick={() => setBatch(null)}>{t('Devam', 'Continue')}</button>} />
      : <div className="card space-y-3 text-center">
        {left && queue.length ? <button type="button" className="btn" onClick={() => setBatch(queue.slice(0, Math.min(10, left)).map((w) => w.id))}>{t('Sonraki set', 'Next set')} ({Math.min(10, left)})</button>
          : <p>✓ {t('Bugünkü 35 kelime tamam.', 'Done for today.')}</p>}
      </div>}
  </Page>
}

type Tab = 'know' | 'understand' | 'recall' | 'use' | 'shadow' | 'eval'
interface Item { p: Pattern; i: number }
/** Her kalıbın örnekleri aşamalara bölünür: 5 tanıma, 5 anlama, 3 hatırlama, 2 kullanma = kalıp başına 15. */
const slice = (list: Pattern[], from: number, to: number): Item[] => Array.from({ length: to - from }, (_, k) => list.map((p) => ({ p, i: from + k }))).flat()

export function LabDrill() {
  const { app, day, list, key, done } = useDay()
  const { t } = app
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') ?? 'know') as Tab
  useStudyTimer(tab === 'recall' || tab === 'shadow' ? 'fluency' : tab === 'know' || tab === 'understand' ? 'input' : 'language', 'patterns')
  const items = useMemo(() => ({
    know: slice(list, 0, 5), understand: slice(list, 5, 10), recall: slice(list, 10, 13), use: slice(list, 13, 15),
    shadow: list.map((p) => ({ p, i: p.ans })), eval: list.map((p) => ({ p, i: Math.floor(Math.random() * p.ex.length) })),
  }), [day])
  const finishTab = async (name: Tab) => {
    if (name === 'shadow' || name === 'eval') return app.markDone(key, name)
    await app.markDone(key, `d_${name}`)
    const now = { ...done, [`d_${name}`]: true }
    if (['know', 'understand', 'recall', 'use'].every((x) => now[`d_${x}`])) await app.markDone(key, 'drill')
  }
  const labels: [Tab, string][] = [['know', `${t('Tanı', 'Recognise')} 50`], ['understand', `${t('Anla', 'Understand')} 50`], ['recall', `${t('Hatırla', 'Recall')} 30`], ['use', `${t('Kullan', 'Use')} 20`], ['shadow', 'Shadowing'], ['eval', t('Gün sonu', 'Evaluate')]]
  return <Page title={t('Örnek cümle çalışması', 'Example drill')} sub={`${t('Gün', 'Day')} ${day}`} back={`/lab/day/${day}`}>
    <Tabs<Tab> value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} tabs={labels} />
    <Run key={tab} tab={tab} items={items[tab]} onDone={() => void finishTab(tab)} />
  </Page>
}

function Run({ tab, items, onDone }: { tab: Tab; items: Item[]; onDone: () => void }) {
  const { t, markSeen, reviewPattern, result, content } = useApp()
  const evaluate = useEvaluate(), record = useRecord()
  const [n, setN] = useState(0)
  const [score, setScore] = useState(0)
  const [chosen, setChosen] = useState('')
  const [said, setSaid] = useState('')
  const [v, setV] = useState<Verdict | null>(null)
  const item = items[n]
  const options = useMemo(() => {
    if (!item || tab !== 'understand') return []
    const others = shuffle(content.patterns.filter((p) => p.id !== item.p.id)).slice(0, 3).map((p) => p.ex[0].tr)
    return shuffle([item.p.ex[item.i].tr, ...others])
  }, [n])
  useEffect(() => { if (item) void markSeen([`${item.p.id}:${item.i}`]) }, [n])
  useEffect(() => { if (!item && items.length) onDone() }, [n])
  if (!item) return <div className="card space-y-2 text-center" data-testid="drill-done"><h2>✓ {t('Bu aşama tamam', 'Stage complete')}</h2>{tab !== 'know' && tab !== 'shadow' && <p>{score} / {items.length} {t('doğru', 'correct')}</p>}
    <button type="button" className="btn-soft" onClick={() => { setN(0); setScore(0) }}>{t('Baştan', 'Again')}</button></div>
  const { p, i } = item
  const text = sentence(p, i)
  const next = () => { setN(n + 1); setChosen(''); setSaid(''); setV(null) }
  const q: Question = tab === 'use' ? askOf(p) : sayOf(p, i)
  return <div className="card space-y-3">
    <p className="muted text-sm">{n + 1} / {items.length} · {p.frame}</p>
    {(tab === 'know' || tab === 'shadow') && <>
      <div className="text-xl"><Colored p={p} i={i} /></div><p className="muted">{p.ex[i].tr}</p><Voices text={text} />
      {tab === 'shadow' && <><Mic key={n} onResult={setSaid} label={t('Tekrar et', 'Repeat')} />{said && <p className="muted text-sm">“{said}” · {t('kelime eşleşmesi', 'word match')} %{Math.round(textMatch(said, text) * 100)} ({t('telaffuz puanı değil', 'not pronunciation')})</p>}</>}
      <button type="button" className="btn w-full" onClick={next}>{t('Sıradaki', 'Next')} →</button>
    </>}
    {tab === 'understand' && <>
      <p className="text-xl">{text}</p><Say text={text} />
      {options.map((o) => <button key={o} type="button" disabled={!!chosen} className={`opt ${chosen && o === p.ex[i].tr ? 'opt-ok' : chosen === o ? 'opt-no' : ''}`} onClick={() => {
        setChosen(o); const ok = o === p.ex[i].tr; if (ok) setScore(score + 1); void result('reading', ok, false, { ref: p.id })
      }}>{o}</button>)}
      {chosen && <button type="button" className="btn w-full" onClick={next}>{t('Sıradaki', 'Next')} →</button>}
    </>}
    {(tab === 'recall' || tab === 'use' || tab === 'eval') && <>
      <p className="text-xl font-semibold">{tab === 'use' ? q.q : p.ex[i].tr}</p>
      <p className="muted text-sm">{tab === 'use' ? `${q.tr} — ${t('kendi cevabını bu kalıpla kur', 'answer with this pattern')}: ${p.tr}` : t('İngilizcesini söyle veya yaz.', 'Say or write it in English.')}</p>
      <AnswerBox key={n} onSubmit={async (a, ms, spoken) => {
        const verdict = await evaluate(p, a, q.model)
        // çeviri aşamalarında hedef cümleyle birebir eşleşme de doğru sayılır
        if (tab !== 'use' && textMatch(a, q.model) === 1) { verdict.ok = true; verdict.notes = [] }
        if (tab === 'use') await record(p, verdict, { answer: a, prompt: q.q, ms, spoken })
        else { await reviewPattern(p.id, verdict.ok); await result('sentence', verdict.ok, false, { ref: p.id }); if (!verdict.ok) await record(p, verdict, { answer: a, prompt: p.ex[i].tr }) }
        if (verdict.ok) setScore((s) => s + 1)
        setV(verdict)
      }} />
      {v && <><Feedback v={v} model={q.model} /><button type="button" className="btn w-full" onClick={next}>{t('Sıradaki', 'Next')} →</button></>}
    </>}
  </div>
}

export function LabTalk() {
  const { app, day, list, key } = useDay()
  const { t } = app
  const [params] = useSearchParams()
  const free = params.get('kind') === 'free'
  if (free) return <Free />
  return <Page title={t('Sesli soru-cevap', 'Spoken Q&A')} sub={`${t('Gün', 'Day')} ${day}`} back={`/lab/day/${day}`}>
    <Conversation key={day} questions={list.map(askOf)} onDone={() => void app.markDone(key, 'qa')} />
  </Page>
}

const TOPICS = ['Tell me about your day.', 'Talk about your last weekend.', 'Describe your plans for next month.', 'Talk about your job and your students.', 'Talk about something you want to learn.', 'Describe a problem and how you solved it.', 'What do you think about artificial intelligence in schools?']

function Free() {
  const { app, day, list, key } = useDay()
  const { t } = app
  const evaluate = useEvaluate()
  const [report, setReport] = useState<{ used: Pattern[]; notes: string[]; words: number } | null>(null)
  useStudyTimer('output', 'coach')
  const topic = TOPICS[(day - 1) % TOPICS.length]
  return <Page title={t('Doğaçlama konuşma', 'Free speaking')} sub={`${t('Gün', 'Day')} ${day}`} back={`/lab/day/${day}`}>
    <div className="card space-y-3">
      <p className="text-xl font-semibold">{topic}</p><Say text={topic} />
      <p className="muted text-sm">{t('En az 3 cümle söyle; bugünün kalıplarından olabildiğince çok kullan:', 'Say at least 3 sentences using today’s patterns:')}</p>
      <p className="text-sm">{list.map((p) => p.frame).join(' · ')}</p>
      <AnswerBox onSubmit={async (a, ms, spoken) => {
        const parts = a.split(/(?<=[.?!])\s+/).filter(Boolean)
        const used: Pattern[] = [], notes: string[] = []
        for (const s of parts) {
          const p = list.find((x) => usesPattern(s, x) && !used.includes(x))
          if (!p) continue
          used.push(p)
          const v = await evaluate(p, s, sentence(p, 0))
          notes.push(...v.notes)
          await app.reviewPattern(p.id, v.ok, v.ok ? s : undefined, spoken ? 'speaking' : 'use')
          await app.result(spoken ? 'speaking' : 'sentence', v.ok, false, { ref: p.id, ms: used.length === 1 ? ms : undefined, free: true })
          if (!v.ok) await app.addError({ module: 'lab', kind: 'pattern', prompt: topic, answer: s, correct: v.corrected, note: v.why, ref: p.id })
        }
        setReport({ used, notes, words: a.split(/\s+/).length })
        if (parts.length >= 3) await app.markDone(key, 'free')
      }} />
      {report && <div data-testid="free-report">
        <p>{report.words} {t('kelime', 'words')} · {report.used.length} {t('günün kalıbı', 'patterns used')}: {report.used.map((p) => p.frame).join(', ') || '—'}</p>
        {report.notes.map((n, i) => <p key={i} className="text-amber-700">✏️ {n}</p>)}
        <p className="muted text-xs">{t('Bölümün tamamlanması için en az 3 cümle gerekir.', 'At least 3 sentences needed.')}</p>
      </div>}
    </div>
  </Page>
}
