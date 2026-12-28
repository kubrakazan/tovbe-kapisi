import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Say } from '../../components/ui.tsx'
import { api } from '../../lib/api.ts'
import { db } from '../../lib/db.ts'
import { canRecord, record } from '../../lib/speech.ts'
import { analyzeLocal, fromAi, stats, toPatterns, TOPICS, type AiAnalysis } from '../../lib/tutor.ts'
import { dateKey } from '../../lib/util.ts'
import type { TutorSession } from '../../lib/types.ts'
import { AiNotice, Report, useAi } from './common.tsx'

/** Serbest konuşma: öğrenci konuşurken hiç müdahale edilmez; analiz bitince yapılır. */
export default function Studio() {
  const app = useApp()
  const { t, content, profile } = app
  const ai = useAi()
  const [params] = useSearchParams()
  const secs = Number(params.get('secs')) || 0
  const [topic, setTopic] = useState(TOPICS.find((x) => x.id === params.get('topic')) ?? null)
  const [limit, setLimit] = useState(secs)
  const [left, setLeft] = useState(0)
  const [text, setText] = useState('')
  const [stop, setStop] = useState<null | (() => Promise<Blob>)>(null)
  const [audio, setAudio] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [result, setResult] = useState<TutorSession | null>(null)
  const started = useRef(0)
  useStudyTimer('output', 'coach', !!topic && !result)
  useEffect(() => {
    if (!left) return
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  const analyse = async () => {
    setBusy(true); setNote('')
    const original = text.trim()
    let body: Omit<TutorSession, 'id' | 'ts' | 'date' | 'topic' | 'kind'> | null = null
    if (ai) {
      try {
        const r = await api<AiAnalysis>('analyze', { provider: ai, text: original, topic: topic!.tr, level: Math.round(profile.skills.speaking), patterns: content.patterns.map((p) => p.frame) })
        const fresh = toPatterns(r, content.patterns, Date.now())
        await app.addCustom(fresh)
        body = fromAi(original, r, [...content.patterns, ...fresh])
        body.patternIds = [...new Set([...body.patternIds, ...fresh.map((p) => p.id)])]
      } catch (e: any) { setNote(`AI: ${e.message} — ${t('kural tabanlı analiz gösteriliyor.', 'showing rule-based analysis.')}`) }
    }
    body ??= analyzeLocal(original, content.patterns)
    const id = `s${Date.now()}`
    let key: string | undefined
    if (audio) { key = `rec:${id}`; await (await db()).put('media', audio, key) }
    const session: TutorSession = { ...body, id, ts: Date.now(), date: dateKey(), topic: topic!.id, kind: 'speech', audio: key }
    await app.saveSession(session)
    await app.addPersonal(session.patternIds)
    for (const f of session.fixes.filter((x) => !x.uncertain && x.important))
      await app.addError({ module: `tutor:${id}`, kind: 'speaking', prompt: f.original, answer: f.original, correct: f.corrected, note: f.explanation, ref: f.patternId })
    const m = stats(session)
    if (m.words >= 5) await app.result('speaking', m.per100 < 5, false, { free: true })
    await app.markDone(`tutor-${app.today}`, 'speech')
    await app.markDone(app.today, 'coach')
    setResult(session); setBusy(false); scrollTo(0, 0)
  }

  if (result) return <Page title={t('Konuşma analizi', 'Speech analysis')} back="/tutor">
    {note && <p className="text-sm text-amber-700">{note}</p>}
    <Report s={result} />
    <Link to="/tutor/book" className="btn-soft w-full">📘 {t('Benim İngilizce Kitabım', 'My English book')}</Link>
    <button type="button" className="btn w-full" onClick={() => { setResult(null); setText(''); setAudio(null) }}>{t('Yeniden anlat', 'Speak again')}</button>
  </Page>

  if (!topic) return <Page title={t('Serbest konuşma stüdyosu', 'Free speech studio')} sub={t('Bir konu seç, sözün kesilmeden anlat.', 'Pick a topic and talk.')} back="/tutor">
    <div className="grid grid-cols-2 gap-3">{TOPICS.map((x) => <button key={x.id} type="button" className="card cursor-pointer text-center" onClick={() => setTopic(x)}><div className="text-3xl">{x.icon}</div>{x.tr}</button>)}</div>
  </Page>

  return <Page title={`${topic.icon} ${topic.tr}`} back="/tutor">
    <AiNotice ai={ai} />
    <div className="card space-y-2">
      <p className="text-xl font-semibold">{topic.qs[0][0]}</p><Say text={topic.qs[0][0]} />
      <details><summary className="cursor-pointer">💡 {t('İpucu soruları', 'Prompts')}</summary>{topic.qs.map((q) => <p key={q[0]} className="text-sm">{q[0]} <span className="muted">({q[2]})</span></p>)}</details>
    </div>
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {[0, 30, 60, 120].map((s) => <button key={s} type="button" className={limit === s ? 'btn' : 'btn-soft'} onClick={() => { setLimit(s); setLeft(0) }}>{s ? (s < 60 ? `${s} sn` : `${s / 60} dk`) : t('Süresiz', 'No limit')}</button>)}
        {!!limit && <button type="button" className="btn-green" onClick={() => { started.current = Date.now(); setLeft(limit) }}>⏱ {left ? `${left} sn` : started.current ? t('Süre doldu / yeniden', 'Restart') : t('Süreyi başlat', 'Start timer')}</button>}
      </div>
      <Mic continuous onResult={(x) => setText((v) => (v ? `${v.replace(/[.?!]?$/, '.')} ${x}` : x))} label={t('Konuş', 'Speak')} />
      {canRecord() && <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-soft" onClick={async () => {
          try { if (stop) { setAudio(await stop()); setStop(null) } else { const s = await record(); setStop(() => s) } } catch { setNote(t('Mikrofona erişilemedi.', 'Cannot access the microphone.')) }
        }}>{stop ? '⏹ ' + t('Kaydı bitir', 'Stop') : '⏺ ' + t('Sesimi de sakla', 'Keep my voice')}</button>
        {audio && <audio controls src={URL.createObjectURL(audio)} className="h-10" />}
      </div>}
      <textarea className="input" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="speech" placeholder={t('Konuşman burada yazıya dökülür; yazabilir ve düzeltebilirsin.', 'Your speech appears here; you can edit it.')} />
      <p className="muted text-xs">{t('Yazıya döküm yanlış duyabilir; analizden önce kontrol et. Bu bir telaffuz değerlendirmesi değildir.', 'Check the transcript first. This is not pronunciation assessment.')}</p>
      <button type="button" className="btn w-full" disabled={text.trim().length < 8 || busy} onClick={analyse}>{busy ? t('Analiz ediliyor…', 'Analysing…') : t('Bitirdim, analiz et', 'Analyse')}</button>
      {note && <p className="text-sm text-amber-700">{note}</p>}
    </div>
  </Page>
}
