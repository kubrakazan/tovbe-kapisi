import { useEffect, useState } from 'react'
import { api, serverStatus } from '../lib/api.ts'
import { record, toWav16k } from '../lib/speech.ts'
import { useApp } from '../lib/store.tsx'

interface Score { accuracy: number; fluency: number; completeness: number; pron: number; words: { word: string; accuracy: number; error: string }[] }

/** Gerçek telaffuz değerlendirmesi: yalnızca Azure servisi yapılandırılmışsa. */
export default function Pronounce({ text }: { text: string }) {
  const { t, settings, result } = useApp()
  const [on, setOn] = useState<boolean | null>(null)
  const [stop, setStop] = useState<null | (() => Promise<Blob>)>(null)
  const [score, setScore] = useState<Score | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { void serverStatus().then((s) => setOn(!!s?.azure)) }, [])
  useEffect(() => { setScore(null) }, [text])
  if (on === null) return null
  if (!on) return <p className="muted text-xs">{t('Telaffuz puanlaması kapalı: sunucuda Azure Speech anahtarı yapılandırılmamış.', 'Pronunciation scoring is off: no Azure Speech key on the server.')}</p>
  const toggle = async () => {
    setMsg('')
    try {
      if (!stop) { const s = await record(); setStop(() => s); return }
      const wav = await toWav16k(await stop())
      setStop(null); setMsg(t('Değerlendiriliyor…', 'Scoring…'))
      const r = await api<Score>(`pronunciation?lang=en-${settings.accent}&text=${encodeURIComponent(text)}`, wav)
      setScore(r); setMsg(''); void result('speaking', r.pron >= 70)
    } catch (e: any) { setStop(null); setMsg(e.message) }
  }
  return <div className="space-y-1">
    <button type="button" className="btn-green" onClick={toggle}>🎯 {stop ? t('Kaydı bitir', 'Stop') : t('Telaffuzumu puanla', 'Score my pronunciation')}</button>
    {msg && <p className="text-sm">{msg}</p>}
    {score && <div className="text-sm">
      <p><b>{t('Telaffuz', 'Pronunciation')}: {score.pron}</b> · {t('doğruluk', 'accuracy')} {score.accuracy} · {t('akıcılık', 'fluency')} {score.fluency} · {t('tamlık', 'completeness')} {score.completeness}</p>
      <p>{score.words.map((w, i) => <span key={i} className={w.accuracy >= 80 ? 'text-emerald-700' : w.accuracy >= 60 ? 'text-amber-700' : 'text-rose-600'}>{w.word}({w.accuracy}) </span>)}</p>
    </div>}
  </div>
}
