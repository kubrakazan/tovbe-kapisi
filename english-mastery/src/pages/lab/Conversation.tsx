import { useEffect, useState } from 'react'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Say } from '../../components/ui.tsx'
import { api, serverStatus } from '../../lib/api.ts'
import { speak } from '../../lib/speech.ts'
import { usesPattern, join } from '../../lib/lab.ts'
import { AnswerBox, useEvaluate, useRecord, type Question, type Verdict } from './shared.tsx'

interface Turn { q: string; a: string; v: Verdict; ms: number }

/** Tek tek soru soran sohbet. Düzeltmeler konuşma bitince gösterilir. */
export default function Conversation({ questions, onDone }: { questions: Question[]; onDone?: (turns: number) => void }) {
  const app = useApp()
  const { t, settings, profile, content } = app
  useStudyTimer('output', 'coach')
  const evaluate = useEvaluate(), record = useRecord()
  const [turns, setTurns] = useState<Turn[]>([])
  const [ai, setAi] = useState(false)
  const [reply, setReply] = useState('')
  const [note, setNote] = useState('')
  const [done, setDone] = useState(false)
  const cur = questions[turns.length]
  const question = reply || (cur && (cur.q.startsWith('How do you say') ? `${cur.q} “${cur.tr}”` : cur.q))

  useEffect(() => { if (settings.chat !== 'none') void serverStatus().then((s) => setAi(!!s?.[settings.chat as 'openai'])) }, [])
  useEffect(() => { if (!done && cur) void speak(reply || cur.q, { rate: profile.skills.speaking < 40 ? 0.8 : 0.95 }) }, [question, done])

  const finish = (all: Turn[]) => {
    setDone(true)
    if (!all.length) return
    // aynı oturumda kullanılmayan hedef kalıplar kişisel öğrenme listesine
    void app.addPersonal(all.filter((x, i) => !usesPattern(x.a, questions[i].p)).map((_, i) => questions[i].p.id))
    onDone?.(all.length)
  }
  const send = async (a: string, ms: number, spoken: boolean) => {
    const v = await evaluate(cur.p, a, cur.model)
    await record(cur.p, v, { answer: a, prompt: cur.q.startsWith('How do you say') ? cur.tr : cur.q, ms, spoken })
    const all = [...turns, { q: question, a, v, ms }]
    setNote('')
    let next = ''
    const after = questions[all.length]
    if (ai && after && settings.chat !== 'none') {
      try {
        const r = await api<{ reply: string }>('chat', {
          provider: settings.chat, level: Math.round(profile.skills.speaking),
          role: `Friendly partner. Ask ONE short question that makes the learner use: ${after.p.frame}`.slice(0, 200),
          history: [...all.flatMap((x) => [{ role: 'assistant', content: x.q }, { role: 'user', content: x.a }])].slice(-20),
        })
        next = r.reply
      } catch (e: any) { setNote(`AI: ${e.message} — ${t('hazır soruyla devam.', 'scripted question instead.')}`) }
    }
    setReply(next); setTurns(all)
    if (!after) finish(all)
  }

  if (done || !cur) return <div className="space-y-3" data-testid="talk-report">
    <div className="card"><h2>{t('Konuşma raporu', 'Report')}</h2>
      <p>{turns.filter((x) => x.v.ok).length} / {turns.length} {t('cevap hatasız', 'clean answers')}{turns.length > 0 && ` · ${t('ortalama başlama süresi', 'avg. time to start')} ${Math.round(turns.reduce((s, x) => s + x.ms, 0) / turns.length / 1000)} sn`}</p>
    </div>
    {turns.map((x, i) => <div key={i} className="card space-y-1">
      <p className="muted">{x.q}</p><p>“{x.a}”</p>
      {x.v.notes.map((n) => <p key={n} className="text-amber-700 dark:text-amber-400">✏️ {n}</p>)}
      <p className="flex flex-wrap items-center gap-2"><Say text={join([x.v.ok ? questions[i].model : x.v.corrected])} /><span className="muted text-sm">{x.v.ok ? questions[i].model : x.v.corrected} · {questions[i].p.frame}</span></p>
    </div>)}
    <button type="button" className="btn-soft w-full" onClick={() => { setTurns([]); setDone(false); setReply('') }}>{t('Yeniden konuş', 'Again')}</button>
  </div>

  return <div className="card space-y-3">
    <p className="muted text-sm">{turns.length + 1} / {questions.length} · {ai ? `AI: ${settings.chat}` : t('Ücretsiz mod: hazır sorular', 'Free mode: scripted questions')}</p>
    <p className="text-xl font-semibold" data-testid="question">{question}</p>
    <Say text={reply || cur.q} label={t('Tekrar', 'Replay')} />
    <p className="rounded-2xl bg-mint p-3 text-sm dark:bg-emerald-950">{t('Kullan', 'Use')}: <b>{cur.p.frame}</b> — {cur.p.tr}</p>
    <AnswerBox key={turns.length} onSubmit={send} />
    {note && <p className="text-sm text-amber-700">{note}</p>}
    {!!turns.length && <button type="button" className="btn-soft" onClick={() => finish(turns)}>{t('Bitir ve rapor', 'Finish')}</button>}
  </div>
}
