import { useEffect, useRef, useState } from 'react'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Mic, Page, Recorder, Say } from '../components/ui.tsx'
import Pronounce from '../components/Pronounce.tsx'
import { MODES, type Mode } from '../lib/coach.ts'
import { api, serverStatus } from '../lib/api.ts'
import { checkGrammar } from '../lib/check.ts'
import { usesPattern } from '../lib/lab.ts'
import { record, speak } from '../lib/speech.ts'

interface Fix { found: string; fix: string; why: string }
interface Turn { q: string; a: string; fixes: Fix[]; natural?: string; vocab?: string }

export default function Coach() {
  const { t } = useApp()
  const [mode, setMode] = useState<Mode | null>(null)
  if (!mode) return <Page title={t('Konuşma koçu', 'Speaking coach')} sub={t('Bir mod seç. Koç tek soru sorar ve cevabını bekler; düzeltmeler sonda gelir.', 'One question at a time; corrections come at the end.')} back="/">
    <div className="grid grid-cols-2 gap-3">{MODES.map((m) => <button key={m.id} type="button" className="card cursor-pointer text-center" onClick={() => setMode(m)}><div className="text-3xl">{m.icon}</div>{t(m.tr, m.en)}</button>)}</div>
  </Page>
  return <Chat key={mode.id} mode={mode} onExit={() => setMode(null)} />
}

function Chat({ mode, onExit }: { mode: Mode; onExit: () => void }) {
  const app = useApp()
  const { t, settings, profile, today } = app
  useStudyTimer('output', 'coach')
  const [provider, setProvider] = useState<'none' | 'anthropic' | 'openai' | null>(settings.chat === 'none' ? 'none' : null)
  const [question, setQuestion] = useState(mode.turns[0][0])
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [help, setHelp] = useState(false)
  const [note, setNote] = useState('')
  const started = useRef(Date.now())
  const level = Math.round(profile.skills.speaking)

  useEffect(() => {
    void serverStatus().then((s) => {
      if (settings.chat === 'none') return
      if (s?.[settings.chat]) setProvider(settings.chat)
      else { setProvider('none'); setNote(t('Yapay zekâ sağlayıcısına ulaşılamadı; hazır soru modu kullanılıyor.', 'AI provider unavailable; using scripted mode.')) }
    })
  }, [])
  useEffect(() => { if (!done) void speak(question, { rate: level < 40 ? 0.8 : 0.95 }) }, [question, done])

  const send = async () => {
    const a = text.trim()
    if (!a || busy) return
    setBusy(true); setNote('')
    const turn: Turn = { q: question, a, fixes: checkGrammar(a) }
    let next = mode.turns[turns.length + 1]?.[0]
    if (provider && provider !== 'none') {
      try {
        const r = await api<{ reply: string; corrections: Fix[]; natural: string; vocabulary: string }>('chat', {
          provider, role: mode.role, level,
          history: [...turns.flatMap((x) => [{ role: 'assistant', content: x.q }, { role: 'user', content: x.a }]), { role: 'assistant', content: question }, { role: 'user', content: a }],
        })
        next = r.reply
        turn.fixes = r.corrections; turn.natural = r.natural; turn.vocab = r.vocabulary
      } catch (e: any) { setNote(`AI: ${e.message} — ${t('hazır soruyla devam.', 'continuing with a scripted question.')}`) }
    }
    const all = [...turns, turn]
    setTurns(all); setText(''); setHelp(false); setBusy(false)
    void app.result('speaking', !turn.fixes.length && a.split(/\s+/).length >= 4)
    if (next && all.length < (provider === 'none' ? mode.turns.length : 10)) setQuestion(next)
    else finish(all)
  }
  const finish = (all = turns) => {
    setDone(true)
    for (const x of all) for (const f of x.fixes) {
      // düzeltmenin ilgili kalıbı varsa hata ona bağlanır ve kişisel listeye eklenir
      const p = app.content.patterns.find((y) => y.frame === (f as Fix & { pattern?: string }).pattern)
        ?? (x.natural ? app.content.patterns.find((y) => y.day === 0 && usesPattern(x.natural!, y)) : undefined)
      if (p) void app.addPersonal([p.id])
      void app.addError({ module: 'coach', kind: 'speaking', prompt: x.q, answer: x.a, correct: `${f.found} → ${f.fix}`, note: f.why, ref: p?.id })
    }
    if (all.length) void app.markDone(today, 'coach')
  }

  if (done) {
    const words = turns.flatMap((x) => x.a.toLowerCase().match(/[a-z']+/g) ?? [])
    const fixes = turns.reduce((s, x) => s + x.fixes.length, 0)
    return <Page title={t('Gelişim raporu', 'Progress report')} sub={t(mode.tr, mode.en)}>
      <div className="card grid grid-cols-2 gap-3 text-center">
        {[[turns.length, t('cevap', 'answers')], [words.length, t('toplam kelime', 'words')], [new Set(words).size, t('farklı kelime', 'unique words')], [turns.length ? Math.round(words.length / turns.length) : 0, t('cevap başına kelime', 'words per answer')], [fixes, t('düzeltme', 'corrections')], [Math.round((Date.now() - started.current) / 60000), t('dakika', 'minutes')]].map(([v, l]) => <div key={String(l)}><b className="text-2xl">{v}</b><p className="muted text-sm">{l}</p></div>)}
      </div>
      {turns.map((x, i) => <div key={i} className="card space-y-1">
        <p className="muted">{x.q}</p><p>“{x.a}”</p>
        {x.fixes.map((f, k) => <p key={k} className="text-amber-700 dark:text-amber-400">✏️ {f.found} → <b>{f.fix}</b> — {f.why}</p>)}
        {x.natural && <p>💬 {t('Daha doğal', 'More natural')}: {x.natural}</p>}
        {x.vocab && <p className="muted">📚 {x.vocab}</p>}
      </div>)}
      <p className="muted text-xs">{provider === 'none' ? t('Bu rapor kural tabanlıdır: her hatayı yakalamaz ve telaffuzu değerlendirmez.', 'Rule-based report; no pronunciation assessment.') : t('Dil geri bildirimi yapay zekâ tarafından üretildi; hata içerebilir. Telaffuz puanı ayrıca Azure ile yapılır.', 'AI feedback may contain mistakes.')}</p>
      <button type="button" className="btn w-full" onClick={onExit}>{t('Modlara dön', 'Back to modes')}</button>
    </Page>
  }

  return <Page title={`${mode.icon} ${t(mode.tr, mode.en)}`} sub={provider === 'none' ? t('Ücretsiz mod: hazır sorular + temel kontrol', 'Free mode: scripted questions') : `AI: ${provider ?? '…'}`}>
    {note && <p className="text-sm text-amber-700">{note}</p>}
    <div className="card space-y-3">
      <p className="muted text-sm">{turns.length + 1}. {t('soru', 'question')}</p>
      <p className="text-xl font-semibold" data-testid="question">{question}</p>
      <div className="flex flex-wrap gap-2"><Say text={question} label={t('Tekrar', 'Replay')} /><button type="button" className="btn-soft" onClick={() => setHelp(!help)}>💡 {t('Cümle desteği', 'Help me')}</button></div>
      {help && <p className="rounded-2xl bg-mint p-3 dark:bg-emerald-950">{provider === 'none' ? mode.turns[turns.length]?.[1] : 'I think … because … / In my opinion, …'}</p>}
    </div>
    <div className="card space-y-3">
      <Mic continuous onResult={(x) => setText((v) => (v ? v + ' ' : '') + x)} />
      {settings.stt === 'openai' && <ServerStt onText={(x) => setText((v) => (v ? v + ' ' : '') + x)} />}
      <Recorder />
      <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="your answer" placeholder={t('Cevabın (konuş veya yaz)', 'Your answer')} />
      {text && <Pronounce text={text} />}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={!text.trim() || busy} onClick={send}>{busy ? '…' : t('Gönder', 'Send')}</button>
        <button type="button" className="btn-soft" disabled={!turns.length} onClick={() => finish()}>{t('Bitir ve rapor', 'Finish')}</button>
        <button type="button" className="btn-soft" onClick={onExit}>{t('Çık', 'Exit')}</button>
      </div>
    </div>
  </Page>
}

function ServerStt({ onText }: { onText: (t: string) => void }) {
  const { t } = useApp()
  const [stop, setStop] = useState<null | (() => Promise<Blob>)>(null)
  const [msg, setMsg] = useState('')
  return <div>
    <button type="button" className="btn-soft" onClick={async () => {
      try {
        if (!stop) { const s = await record(); setStop(() => s); return }
        const blob = await stop(); setStop(null); setMsg('…')
        onText((await api<{ text: string }>('stt', blob)).text); setMsg('')
      } catch (e: any) { setStop(null); setMsg(e.message) }
    }}>{stop ? '⏹' : '🎙'} {t('Sunucuda yazıya çevir', 'Server transcription')}</button>
    {msg && <p className="text-sm">{msg}</p>}
  </div>
}
