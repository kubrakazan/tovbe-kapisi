import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Page, Say, Mic, Form } from '../components/ui.tsx'
import type { Pattern } from '../lib/types.ts'
import { canonical, shuffle } from '../lib/util.ts'
import { checkSentence, frameAnchor } from '../lib/check.ts'
import { isDue } from '../lib/srs.ts'
import { api } from '../lib/api.ts'
import { join } from '../lib/lab.ts'

const ROLE: Record<string, [string, string, string]> = {
  S: ['bg-sky-200 text-sky-950', 'Özne', 'Subject'], V: ['bg-rose-200 text-rose-950', 'Fiil', 'Verb'], C: ['bg-violet-200 text-violet-950', 'Kalıp', 'Pattern'],
  X: ['bg-amber-200 text-amber-950', 'Tamamlayıcı', 'Complement'], T: ['bg-emerald-200 text-emerald-950', 'Zaman/Yer', 'Time/Place'],
}
export const Parts = ({ parts, roles }: { parts: string[]; roles: string[] }) => (
  <span className="flex flex-wrap gap-1">{parts.map((p, i) => <span key={i} className={`rounded-lg px-2 py-0.5 ${ROLE[roles[i]]?.[0] ?? ''}`}>{p}</span>)}</span>
)

export function Library() {
  const { t, content, patterns } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const cats = useMemo(() => [...new Set(content.patterns.map((p) => p.cat))].sort((a, b) => a.localeCompare(b, 'tr')), [content])
  const s = q.toLocaleLowerCase('tr')
  const list = content.patterns.filter((p) => (!cat || p.cat === cat) && (!s || `${p.frame} ${p.tr} ${p.use}`.toLocaleLowerCase('tr').includes(s)))
  return (
    <Page title={t('Cümle kalıpları laboratuvarı', 'Sentence pattern lab')} sub={`${list.length} ${t('kalıp', 'patterns')}`} back="/">
      <Link to="/patterns/today" className="btn w-full">{t('Bugünün kalıpları', "Today's patterns")}</Link>
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Kalıp veya anlam ara…', 'Search…')} aria-label="search" />
      <select className="input" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="category">
        <option value="">{t('Tüm kategoriler', 'All categories')}</option>{cats.map((c) => <option key={c}>{c}</option>)}
      </select>
      <ul className="space-y-2">{list.map((p) => <li key={p.id}>
        <Link to={`/patterns/${p.id}`} className="card flex items-center gap-3 !p-3">
          <span className="flex-1"><b>{p.frame}</b><span className="muted block text-sm">{p.tr} · {p.cat} · {t('Gün', 'Day')} {p.day}</span></span>
          {(patterns.get(p.id)?.correct ?? 0) >= 2 && <span className="chip">✓</span>}
        </Link>
      </li>)}</ul>
    </Page>
  )
}

export function DayPatterns() {
  const app = useApp()
  const { t, content, patterns, today } = app
  const day = Number(useParams().day) || app.day
  const list = content.patterns.filter((p) => p.day === day)
  const due = content.patterns.filter((p) => { const x = patterns.get(p.id); return p.day !== day && x && isDue(x) }).slice(0, 10)
  const grammar = content.grammar.filter((g) => g.day <= day).at(-1)
  const row = (p: Pattern) => <li key={p.id}><Link to={`/patterns/${p.id}`} className="card flex gap-3 !p-3"><span>{patterns.has(p.id) ? '✓' : '○'}</span><span className="flex-1"><b>{p.frame}</b><span className="muted block text-sm">{p.tr}</span></span></Link></li>
  return (
    <Page title={`${t('Gün', 'Day')} ${day}: ${list.length} ${t('yeni kalıp', 'new patterns')}`} back="/">
      {!!due.length && <><h2>{t('Önce tekrar', 'Review first')}</h2><ul className="space-y-2">{due.map(row)}</ul></>}
      <ul className="space-y-2">{list.map(row)}</ul>
      {grammar && <Link to={`/grammar/${grammar.id}`} className="btn-soft w-full">📐 {t('Kısa gramer', 'Short grammar')}: {grammar.titleTr}</Link>}
      <button type="button" className="btn w-full" onClick={() => app.markDone(today, 'patterns')}>{t('Bu bölümü tamamladım', 'Mark as done')}</button>
      <Link to="/patterns" className="btn-soft w-full">{t('Tüm kütüphane', 'Full library')}</Link>
    </Page>
  )
}

export function PatternLab() {
  const { id } = useParams()
  const { content, t } = useApp()
  const p = content.patterns.find((x) => x.id === id)
  if (!p) return <Page title="404" back="/patterns">—</Page>
  const next = content.patterns[content.patterns.indexOf(p) + 1]
  return (
    <Page key={p.id} title={p.frame} sub={p.tr} back={`/patterns/day/${p.day}`}>
      <Link to={`/lab/p/${p.id}`} className="btn w-full">💬 {t('8 aşamalı konuşma laboratuvarı', '8-stage speaking lab')}</Link>
      <Info p={p} />
      <Order p={p} />
      <Complete p={p} />
      <Translate p={p} />
      <Own p={p} />
      {next && <Link to={`/patterns/${next.id}`} className="btn w-full">{t('Sonraki kalıp', 'Next pattern')} →</Link>}
    </Page>
  )
}

function Info({ p }: { p: Pattern }) {
  const { t } = useApp()
  useStudyTimer('language', 'patterns')
  return <section className="card space-y-3">
    <p><b>{t('Kullanım', 'Use')}:</b> {p.use}</p>
    <p><b>{t('Kurulum', 'Structure')}:</b> {p.logic}</p>
    <p className="flex flex-wrap gap-2 text-sm">{[...new Set(p.roles)].map((r) => <span key={r} className={`rounded-lg px-2 ${ROLE[r][0]}`}>{t(ROLE[r][1], ROLE[r][2])}</span>)}</p>
    <ul className="space-y-2">{p.ex.map((e) => <li key={join(e.parts)} className="flex gap-2">
      <Say text={join(e.parts)} />
      <span><Parts parts={e.parts} roles={p.roles} /><span className="muted text-sm">{e.tr}</span></span>
    </li>)}</ul>
    {([['➖', t('Olumsuz', 'Negative'), p.neg], ['❓', t('Soru', 'Question'), p.q]] as const).map(([icon, label, [en, tr]]) =>
      <p key={label} className="flex items-center gap-2"><Say text={en} /><span>{icon} <b>{label}:</b> {en}<span className="muted block text-sm">{tr}</span></span></p>)}
  </section>
}

function Order({ p }: { p: Pattern }) {
  const { t, reviewPattern, result } = useApp()
  const [i, setI] = useState(0)
  const sentence = join(p.ex[i].parts)
  const tokens = useMemo(() => shuffle(sentence.split(' ').map((w, k) => ({ w, k }))), [sentence])
  const [picked, setPicked] = useState<number[]>([])
  const [res, setRes] = useState<boolean | null>(null)
  const words = picked.map((k) => tokens.find((x) => x.k === k)!.w)
  const add = (k: number, at = picked.length) => { setRes(null); setPicked((s) => { const n = s.filter((x) => x !== k); n.splice(at, 0, k); return n }) }
  return <section className="card space-y-3">
    <h2>{t('Sürükle-bırak: cümleyi kur', 'Drag and drop: build the sentence')}</h2>
    <p className="muted">{p.ex[i].tr} — {t('sürükleyin veya dokunun', 'drag or tap')}</p>
    <div className="flex min-h-14 flex-wrap gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-2 dark:border-slate-700" data-testid="drop"
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => add(Number(e.dataTransfer.getData('text')))}>
      {picked.map((k, idx) => <button key={k} type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text', String(k))}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.stopPropagation(); add(Number(e.dataTransfer.getData('text')), idx) }}
        onClick={() => { setRes(null); setPicked((s) => s.filter((x) => x !== k)) }} className="btn-soft">{words[idx]}</button>)}
    </div>
    <div className="flex flex-wrap gap-2" data-testid="bank">{tokens.filter((x) => !picked.includes(x.k)).map((x) =>
      <button key={x.k} type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text', String(x.k))} onClick={() => add(x.k)} className="btn-soft">{x.w}</button>)}</div>
    <div className="flex gap-2">
      <button type="button" className="btn" disabled={picked.length !== tokens.length} onClick={() => {
        const ok = words.join(' ') === sentence
        setRes(ok); void reviewPattern(p.id, ok); void result('sentence', ok)
      }}>{t('Kontrol et', 'Check')}</button>
      <button type="button" className="btn-soft" onClick={() => { setI((i + 1) % p.ex.length); setPicked([]); setRes(null) }}>{t('Başka cümle', 'Another')}</button>
    </div>
    {res !== null && <p className={res ? 'text-emerald-700' : 'text-rose-600'}>{res ? '✓ ' + sentence : '✗ ' + t('Sırayı tekrar dene.', 'Try another order.')}</p>}
  </section>
}

function Gap({ answer, onResult, children }: { answer: string; onResult: (ok: boolean, given: string) => void; children: React.ReactNode }) {
  const { t } = useApp()
  const [text, setText] = useState('')
  const [res, setRes] = useState<boolean | null>(null)
  return <Form className="space-y-2" onSubmit={(e) => {
    e.preventDefault()
    if (!text.trim()) return
    const ok = canonical(text) === canonical(answer)
    setRes(ok); onResult(ok, text)
  }}>
    {children}
    <input className="input" value={text} onChange={(e) => { setText(e.target.value); setRes(null) }} autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="answer" />
    <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button>
    {res !== null && <p className={res ? 'text-emerald-700' : 'text-rose-600'}>{res ? '✓ ' + t('Doğru', 'Correct') : `✗ ${t('Beklenen', 'Expected')}: ${answer}`}</p>}
  </Form>
}

function Complete({ p }: { p: Pattern }) {
  const { t, reviewPattern, result, addError } = useApp()
  const e = useMemo(() => p.ex[1 + Math.floor(Math.random() * (p.ex.length - 1))], [p.id])
  const hole = e.parts.reduce((last, x, k) => (/[a-z]/i.test(x) ? k : last), 0)
  const answer = e.parts[hole].replace(/[.?!]+$/, '')
  return <section className="card"><h2>{t('Cümleyi tamamla', 'Complete the sentence')}</h2>
    <Gap answer={answer} onResult={(ok, given) => {
      void reviewPattern(p.id, ok); void result('sentence', ok)
      if (!ok) void addError({ module: 'patterns', kind: 'pattern', prompt: `${join(e.parts.slice(0, hole))} _____ (${e.tr})`, answer: given, correct: answer, ref: p.id })
    }}><p className="text-xl">{join(e.parts.slice(0, hole))} _____</p><p className="muted">{e.tr}</p></Gap>
  </section>
}

function Translate({ p }: { p: Pattern }) {
  const { t, reviewPattern, result, addError } = useApp()
  const [i, setI] = useState(0)
  const e = p.ex[(i + 2) % p.ex.length], answer = join(e.parts)
  return <section className="card space-y-2"><h2>{t("Türkçeden İngilizceye", 'Translate into English')}</h2>
    <Gap key={i} answer={answer} onResult={(ok, given) => {
      void reviewPattern(p.id, ok); void result('sentence', ok)
      if (!ok) void addError({ module: 'patterns', kind: 'pattern', prompt: e.tr, answer: given, correct: answer, ref: p.id })
    }}><p className="text-xl">{e.tr}</p></Gap>
    <button type="button" className="btn-soft" onClick={() => setI(i + 1)}>{t('Başka cümle', 'Another')}</button>
    <p className="muted text-xs">{t('Başka doğru çeviriler de olabilir; kontrol örnek cümleye göre yapılır.', 'Other correct translations may exist.')}</p>
  </section>
}

function Own({ p }: { p: Pattern }) {
  const { t, reviewPattern, result, patterns, settings, addError } = useApp()
  const [text, setText] = useState('')
  const [notes, setNotes] = useState<string[] | null>(null)
  const mine = patterns.get(p.id)?.own ?? []
  const seen = new Set([...mine, ...p.ex.map((e) => join(e.parts))].map(canonical))
  const submit = async () => {
    const r = checkSentence(text, frameAnchor(p.frame))
    const out = [...r.messages, ...r.issues.map((i) => `“${i.found}” → “${i.fix}” — ${i.why}`)]
    if (seen.has(canonical(text))) out.push(t('Farklı kelimelerle yeni bir cümle kurun.', 'Make a new sentence with different words.'))
    if (!out.length && settings.chat !== 'none') {
      try {
        const ai = await api<{ correct: boolean; corrected: string; explanation: string }>('feedback', { provider: settings.chat, text, context: `Pattern: ${p.frame}` })
        if (!ai.correct) out.push(`${ai.corrected} — ${ai.explanation}`)
      } catch (e: any) { out.push(`AI: ${e.message}`) }
    }
    const ok = !out.length
    setNotes(out)
    await reviewPattern(p.id, ok, ok ? text.trim() : undefined)
    await result('sentence', ok)
    if (ok) setText('')
    else if (r.issues.length) await addError({ module: 'patterns', kind: 'pattern', prompt: p.frame, answer: text, correct: r.issues[0].fix, note: r.issues[0].why, ref: p.id })
  }
  return <section className="card space-y-2"><h2>{t('Kendi cümleni kur', 'Your own sentence')}</h2>
    <p className="muted">{t('Kalıbı farklı kelimelerle kullan.', 'Use the pattern with new words.')}</p>
    <textarea className="input" rows={2} value={text} onChange={(e) => { setText(e.target.value); setNotes(null) }} aria-label="own sentence" />
    <Mic onResult={setText} />
    <button type="button" className="btn" disabled={!text.trim()} onClick={submit}>{t('Kontrol et', 'Check')}</button>
    {notes && (notes.length ? notes.map((n) => <p key={n} className="text-sm text-amber-700 dark:text-amber-400">{n}</p>) : <p className="text-emerald-700">✓ {t('Kaydedildi.', 'Saved.')}</p>)}
    {!!mine.length && <ul className="muted list-disc pl-5 text-sm">{mine.map((s) => <li key={s}>{s}</li>)}</ul>}
  </section>
}
