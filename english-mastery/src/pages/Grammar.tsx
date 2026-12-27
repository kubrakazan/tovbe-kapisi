import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Mic, Page, Recorder, Say } from '../components/ui.tsx'
import { Parts } from './Patterns.tsx'
import { checkGrammar } from '../lib/check.ts'
import type { GrammarTopic } from '../lib/types.ts'

export function GrammarList() {
  const { content, t } = useApp()
  return <Page title={t('Görsel gramer merkezi', 'Visual grammar')} back="/">
    <div className="grid grid-cols-2 gap-3">{content.grammar.map((g) => <Link key={g.id} to={`/grammar/${g.id}`} className="card !p-4">
      <b>{g.titleTr}</b><span className="muted block text-sm">{g.title} · {t('Gün', 'Day')} {g.day}</span>
    </Link>)}</div>
  </Page>
}

function Timeline({ items }: { items: NonNullable<GrammarTopic['timeline']> }) {
  const min = Math.min(-2, ...items.map((i) => i.at)), max = Math.max(2, ...items.map((i) => i.at))
  const x = (v: number) => 40 + ((v - min) / (max - min)) * 400
  return <svg viewBox="0 0 480 150" className="w-full" role="img" aria-label="timeline">
    <line x1="20" x2="460" y1="80" y2="80" stroke="currentColor" strokeWidth="3" />
    <path d="M460 80l-12-7v14z" fill="currentColor" />
    <line x1={x(0)} x2={x(0)} y1="55" y2="105" stroke="#e11d48" strokeWidth="3" />
    <text x={x(0)} y="125" textAnchor="middle" fontSize="13" fill="currentColor">now / şimdi</text>
    {items.map((i, k) => <g key={k}>
      <circle cx={x(i.at)} cy="80" r="9" fill="#2f6fb3" />
      <text x={Math.min(400, Math.max(80, x(i.at)))} y={k % 2 ? 145 : 40 - (k > 1 ? 20 : 0)} textAnchor="middle" fontSize="13" fill="currentColor">{i.label}</text>
    </g>)}
  </svg>
}

export function GrammarPage() {
  const { id } = useParams()
  const { content, t, markDone, addError } = useApp()
  const g = content.grammar.find((x) => x.id === id)
  const [own, setOwn] = useState('')
  useStudyTimer('language', 'grammar')
  if (!g) return <Page title="404" back="/grammar">—</Page>
  const issues = own ? checkGrammar(own) : []
  return <Page key={g.id} title={g.titleTr} sub={g.title} back="/grammar">
    <p className="card">{g.rule}</p>
    {g.timeline && <div className="card"><Timeline items={g.timeline} /></div>}
    {g.visual && <div className="grid grid-cols-2 gap-2">{g.visual.map(([a, b]) => <div key={a + b} className="card !p-3 text-center"><b className="text-lg">{a}</b><p className="muted">{b}</p></div>)}</div>}
    <div className="card space-y-3">{g.forms.map((f) => <div key={f.label}>
      <p className="muted text-sm">{f.label}</p>
      <div className="flex items-center gap-2"><Say text={f.parts.map((p) => p[0]).join(' ')} /><Parts parts={f.parts.map((p) => p[0])} roles={f.parts.map((p) => p[1])} /></div>
    </div>)}</div>
    <div className="grid gap-2 sm:grid-cols-2">{[g.compare.a, g.compare.b].map((c) => <div key={c.title} className="card !bg-sky-soft dark:!bg-slate-800"><b>{c.title}</b><p className="text-lg">{c.en}</p><p className="muted">{c.tr}</p></div>)}</div>
    <p className="card !bg-mint dark:!bg-emerald-950">💡 {g.compare.note}</p>
    <ul className="card space-y-2">{g.examples.map(([en, tr]) => <li key={en} className="flex gap-2"><Say text={en} /><span>{en}<span className="muted block text-sm">{tr}</span></span></li>)}</ul>
    <h2>{t('Kendini dene', 'Quiz')}</h2>
    <GrammarQuiz g={g} onDone={() => markDone(g.id, 'quiz')} />
    <h2>{t('Konuşma uygulaması', 'Speak')}</h2>
    {g.speak.map((q) => <div key={q} className="card space-y-2">
      <div className="flex items-center gap-2"><Say text={q} /><b>{q}</b></div>
      <Mic onResult={setOwn} /><Recorder />
    </div>)}
    <div className="card space-y-2">
      <textarea className="input" rows={2} value={own} onChange={(e) => setOwn(e.target.value)} aria-label="answer" placeholder={t('Cevabın', 'Your answer')} />
      {issues.map((i) => <p key={i.found} className="text-amber-700">“{i.found}” → “{i.fix}” — {i.why}</p>)}
      {!!issues.length && <button type="button" className="btn-soft" onClick={() => issues.forEach((i) => void addError({ module: 'grammar', kind: 'speaking', prompt: own, answer: i.found, correct: i.fix, note: i.why }))}>{t('Hata defterine ekle', 'Add to notebook')}</button>}
    </div>
  </Page>
}

function GrammarQuiz({ g, onDone }: { g: GrammarTopic; onDone: () => void }) {
  const { result, addError } = useApp()
  const [ans, setAns] = useState<Record<number, string>>({})
  const [shown] = useState(() => g.quiz.map((q) => [...q.opts].sort()))
  return <div className="space-y-3">{g.quiz.map((q, i) => <div key={q.q} className="card space-y-2">
    <b>{q.q}</b>
    {shown[i].map((o) => <button key={o} type="button" disabled={ans[i] !== undefined} className={`opt ${ans[i] !== undefined && o === q.opts[0] ? 'opt-ok' : ans[i] === o ? 'opt-no' : ''}`} onClick={() => {
      const ok = o === q.opts[0], n = { ...ans, [i]: o }
      setAns(n); void result('grammar', ok)
      if (!ok) void addError({ module: 'grammar', kind: 'quiz', prompt: q.q, answer: o, correct: q.opts[0], note: q.why })
      if (Object.keys(n).length === g.quiz.length) onDone()
    }}>{o}</button>)}
    {ans[i] !== undefined && <p className="muted text-sm">{q.why}</p>}
  </div>)}</div>
}
