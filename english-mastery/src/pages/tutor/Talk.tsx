import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Say } from '../../components/ui.tsx'
import { api } from '../../lib/api.ts'
import { speak } from '../../lib/speech.ts'
import { checkGrammar } from '../../lib/check.ts'
import { analyzeLocal, TOPICS, usedPatterns, type Topic } from '../../lib/tutor.ts'
import { dateKey } from '../../lib/util.ts'
import type { SessionFix, TutorSession } from '../../lib/types.ts'
import { AiNotice, Report, useAi } from './common.tsx'

type Mode = 'now' | 'end' | 'major'
const MODES: [Mode, string, string][] = [['now', 'Anında düzelt', 'Her cevaptan sonra'], ['end', 'Sonda düzelt', 'Konuşma bitince toplu'], ['major', 'Serbest sohbet', 'Yalnızca önemli hatalar, sonda']]
interface Msg { q: string; qTr: string; a: string; fixes: SessionFix[] }

export default function Talk() {
  const app = useApp()
  const { t, settings, content, profile, personal } = app
  const ai = useAi()
  const [topic, setTopic] = useState<Topic | null>(null)
  const [mode, setMode] = useState<Mode>('end')
  const [rate, setRate] = useState(profile.skills.speaking < 40 ? 0.8 : 0.95)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [q, setQ] = useState<[string, string, string]>(['', '', ''])
  const [asked, setAsked] = useState(0)
  const [text, setText] = useState('')
  const [hint, setHint] = useState(false)
  const [tr, setTr] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [result, setResult] = useState<TutorSession | null>(null)
  useStudyTimer('output', 'coach', !!topic && !result)
  useEffect(() => { if (q[0]) void speak(q[0], { rate }) }, [q])

  // öğrenilmekte olan kalıplar sohbete geri getirilir
  const recycle = personal.map((id) => content.patterns.find((p) => p.id === id)!).filter(Boolean).slice(-5)

  const scripted = (tp: Topic, n: number): [string, string, string] | null => {
    // her üçüncü soruda kişisel listedeki bir kalıp
    if (n % 3 === 2 && recycle.length) { const p = recycle[Math.floor(n / 3) % recycle.length]; return [p.ask[0], p.ask[1], p.frame] }
    const k = n - (recycle.length ? Math.floor(n / 3) : 0)
    return tp.qs[k] ?? null
  }
  const start = (tp: Topic) => { setTopic(tp); setMsgs([]); setAsked(1); setQ(tp.qs[0]) }

  const finish = async (all: Msg[]) => {
    if (!all.length) return setTopic(null)
    const original = all.map((m) => m.a.replace(/[.?!]?$/, (x) => x || '.')).join(' ')
    const fixes = all.flatMap((m) => m.fixes).filter((f) => mode !== 'major' || f.important)
    const local = analyzeLocal(original, content.patterns)
    const id = `s${Date.now()}`
    const session: TutorSession = {
      ...local, id, ts: Date.now(), date: dateKey(), topic: topic!.id, kind: 'chat', ai: !!ai, fixes,
      corrected: ai ? all.map((m) => m.fixes.reduce((s, f) => s.replace(f.original, f.corrected), m.a)).join(' ') : local.corrected,
      patternIds: [...new Set(fixes.map((f) => f.patternId).filter((x): x is string => !!x))],
      strengths: usedPatterns(original, content.patterns).slice(0, 6).map((p) => `“${p.frame}” — ${p.tr}`),
    }
    await app.saveSession(session)
    await app.addPersonal(session.patternIds)
    for (const f of fixes.filter((x) => !x.uncertain)) await app.addError({ module: `tutor:${id}`, kind: 'speaking', prompt: f.original, answer: f.original, correct: f.corrected, note: f.explanation, ref: f.patternId })
    await app.markDone(`tutor-${app.today}`, 'talk')
    await app.markDone(app.today, 'coach')
    setResult(session); scrollTo(0, 0)
  }

  const send = async () => {
    const a = text.trim()
    if (!a || busy || !topic) return
    setBusy(true); setNote('')
    let fixes = analyzeLocal(a, content.patterns).fixes
    let next: [string, string, string] | null = scripted(topic, asked)
    if (ai) {
      try {
        const r = await api<{ reply: string; replyTr: string; corrections: { found: string; fix: string; why: string }[] }>('chat', {
          provider: ai, level: Math.round(profile.skills.speaking),
          role: `Friendly teacher chatting about ${topic.id}. Get the learner to use: ${recycle.map((p) => p.frame).join('; ')}`.slice(0, 200),
          history: [...msgs.flatMap((m) => [{ role: 'assistant', content: m.q }, { role: 'user', content: m.a }]), { role: 'assistant', content: q[0] }, { role: 'user', content: a }].slice(-20),
        })
        next = asked < 12 ? [r.reply, r.replyTr, 'I think … because …'] : null
        fixes = r.corrections.map((c) => ({ original: c.found, corrected: c.fix, explanation: c.why, important: true,
          patternId: content.patterns.find((p) => p.frame === checkGrammar(a).find((i) => i.pattern)?.pattern)?.id }))
      } catch (e: any) { setNote(`AI: ${e.message} — ${t('hazır soruyla devam.', 'scripted question.')}`) }
    }
    const all = [...msgs, { q: q[0], qTr: q[1], a, fixes }]
    setMsgs(all); setText(''); setHint(false); setTr(false); setBusy(false)
    await app.result('speaking', !fixes.length && a.split(/\s+/).length >= 4, false, { free: true })
    if (next) { setAsked(asked + 1); setQ(next) } else await finish(all)
  }

  if (result) return <Page title={t('Konuşma analizi', 'Analysis')} back="/tutor"><Report s={result} />
    <button type="button" className="btn w-full" onClick={() => { setResult(null); setTopic(null) }}>{t('Yeni sohbet', 'New chat')}</button></Page>

  if (!topic) return <Page title={t('Karşılıklı konuşma', 'Conversation teacher')} back="/tutor">
    <AiNotice ai={ai} />
    <div className="card space-y-2"><h2>{t('Düzeltme modu', 'Correction mode')}</h2>
      {MODES.map(([id, title, sub]) => <button key={id} type="button" className={`opt ${mode === id ? '!border-brand' : ''}`} aria-pressed={mode === id} onClick={() => setMode(id)}><b>{title}</b><span className="muted block text-sm">{sub}</span></button>)}
      <label className="block">{t('Konuşma hızı', 'Speed')}: {rate}× <input type="range" min={0.6} max={1.2} step={0.05} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full" /></label>
    </div>
    <div className="grid grid-cols-2 gap-3">{TOPICS.map((x) => <button key={x.id} type="button" className="card cursor-pointer text-center" onClick={() => start(x)}><div className="text-3xl">{x.icon}</div>{x.tr}</button>)}</div>
  </Page>

  const last = msgs.at(-1)
  return <Page title={`${topic.icon} ${topic.tr}`} sub={ai ? `AI: ${settings.chat}` : t('Ücretsiz mod: hazır sorular (cevabına göre üretilmez)', 'Scripted questions')}>
    {mode === 'now' && last && <div className="card space-y-1" data-testid="instant">
      {last.fixes.length ? last.fixes.map((f, i) => <p key={i} className="text-amber-700 dark:text-amber-400">✏️ {f.corrected} — {f.explanation}</p>) : <p className="text-emerald-700">✓ {t('Bilinen hata yok.', 'No known mistake.')}</p>}
    </div>}
    <div className="card space-y-2">
      <p className="muted text-sm">{asked}. {t('soru', 'question')}</p>
      <p className="text-xl font-semibold" data-testid="question">{q[0]}</p>
      {tr && <p className="muted">{q[1]}</p>}
      <div className="flex flex-wrap gap-2">
        <Say text={q[0]} label={t('Tekrar', 'Replay')} opts={{ rate }} />
        <button type="button" className="btn-soft" onClick={() => setHint(!hint)}>💡 {t('İpucu', 'Hint')}</button>
        <button type="button" className="btn-soft" onClick={() => setTr(!tr)}>🇹🇷 {t('Çeviri', 'Translate')}</button>
      </div>
      {hint && <p className="rounded-2xl bg-mint p-3 dark:bg-emerald-950">{q[2]}</p>}
    </div>
    <div className="card space-y-3">
      <Mic continuous onResult={(x) => setText((v) => (v ? `${v} ${x}` : x))} />
      <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="your answer" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={!text.trim() || busy} onClick={send}>{busy ? '…' : t('Gönder', 'Send')}</button>
        <button type="button" className="btn-soft" disabled={!msgs.length} onClick={() => finish(msgs)}>{t('Bitir ve analiz et', 'Finish')}</button>
        <Link to="/tutor" className="btn-soft">{t('Çık', 'Exit')}</Link>
      </div>
      {note && <p className="text-sm text-amber-700">{note}</p>}
    </div>
  </Page>
}
