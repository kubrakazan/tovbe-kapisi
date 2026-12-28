import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { hasSTT, recognize, speak, stopSpeaking, canRecord, record, type SpeakOpts } from '../lib/speech.ts'
import { lookup, type Entry } from '../lib/content.ts'
import { useApp } from '../lib/store.tsx'
import { api, serverStatus } from '../lib/api.ts'
import { db } from '../lib/db.ts'

export function Page({ title, sub, back, children }: { title: ReactNode; sub?: ReactNode; back?: string; children: ReactNode }) {
  useEffect(() => () => stopSpeaking(), [])
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 pt-4 pb-28">
      <header>
        {back && <Link to={back} className="muted text-sm">‹ Geri / Back</Link>}
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </header>
      {children}
    </div>
  )
}

export const Bar = ({ value, max = 100 }: { value: number; max?: number }) => (
  <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}>
    <div className="h-full rounded-full bg-leaf transition-all" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
)

export function Say({ text, label, opts, className = 'btn-soft' }: { text: string; label?: ReactNode; opts?: SpeakOpts; className?: string }) {
  return <button type="button" className={className} onClick={() => speak(text, opts)} aria-label={`Dinle: ${text}`}>🔊{label && <span>{label}</span>}</button>
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-full bg-sky-soft p-1 dark:bg-slate-800">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" onClick={() => onChange(id)}
          className={`min-h-10 flex-1 cursor-pointer rounded-full px-4 whitespace-nowrap ${value === id ? 'bg-white font-semibold shadow dark:bg-slate-950' : ''}`}>{label}</button>
      ))}
    </div>
  )
}

/** Konuşma tanıma düğmesi; tarayıcı desteklemiyorsa bunu açıkça söyler. */
export function Mic({ onResult, continuous = false, label }: { onResult: (t: string) => void; continuous?: boolean; label?: string }) {
  const { settings, t } = useApp()
  const [session, setSession] = useState<{ stop: () => void } | null>(null)
  const [live, setLive] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => () => session?.stop(), [session])
  if (!hasSTT()) return <p className="muted text-sm">{t('Burada mikrofon/konuşma tanıma kullanılamıyor. Yazarak devam edebilirsiniz.', 'Speech recognition is not available in this browser. Type instead.')}</p>
  const start = () => {
    setErr(''); setLive(''); stopSpeaking()
    try {
      const s = recognize({ accent: settings.accent, continuous, onText: setLive })
      setSession(s)
      s.done.then((text) => { setSession(null); if (text.trim()) onResult(text.trim()); else setErr(t('Ses algılanmadı.', 'No speech heard.')) })
        .catch((e) => { setSession(null); setErr(e.message) })
    } catch (e: any) { setErr(e.message) }
  }
  return (
    <div className="space-y-1">
      <button type="button" className={session ? 'btn !bg-rose-600' : 'btn'} onClick={() => (session ? session.stop() : start())}>
        🎤 {session ? t('Bitir', 'Stop') : label ?? t('Konuş', 'Speak')}
      </button>
      {live && <p className="italic">“{live}”</p>}
      {err && <p className="text-sm text-rose-600">{err}</p>}
    </div>
  )
}

export function Recorder() {
  const { t } = useApp()
  const [stop, setStop] = useState<null | (() => Promise<Blob>)>(null)
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  if (!canRecord()) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-soft" onClick={async () => {
        try {
          if (stop) { setUrl(URL.createObjectURL(await stop())); setStop(null) } else { const s = await record(); setStop(() => s) }
        } catch { setErr(t('Mikrofona erişilemedi.', 'Cannot access the microphone.')) }
      }}>{stop ? '⏹ ' + t('Kaydı bitir', 'Stop recording') : '⏺ ' + t('Sesimi kaydet', 'Record myself')}</button>
      {url && <audio controls src={url} className="h-10" />}
      {err && <span className="text-sm text-rose-600">{err}</span>}
    </div>
  )
}

export function Picture({ word, className = '' }: { word: Entry; className?: string }) {
  const { t } = useApp()
  if (word.img)
    return (
      <figure className={className}>
        <img src={word.img.file} alt={word.tr} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover" />
        <figcaption className="muted mt-1 text-[11px]">📷 <a href={word.img.source} target="_blank" rel="noreferrer">{word.img.author}</a> · {word.img.license}</figcaption>
      </figure>
    )
  return <SceneCard word={word} className={className} />
}

function SceneCard({ word, className }: { word: Entry; className: string }) {
  const { t } = useApp()
  const [url, setUrl] = useState('')
  const [can, setCan] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let live = true
    setUrl('')
    void db().then((d) => d.get('media', `img:${word.id}`)).then((b) => { if (live && b) setUrl(URL.createObjectURL(b)) })
    void serverStatus().then((s) => live && setCan(!!s?.openai))
    return () => { live = false }
  }, [word.id])
  const make = async () => {
    setMsg('…')
    try {
      const blob = await api<Blob>('image', { word: word.w, meaning: word.tr, example: word.ex[0]?.[0] ?? '' })
      await (await db()).put('media', blob, `img:${word.id}`)
      setUrl(URL.createObjectURL(blob)); setMsg('')
    } catch (e: any) { setMsg(e.message) }
  }
  if (url) return <figure className={className}><img src={url} alt={word.tr} className="aspect-square w-full rounded-2xl object-cover" /><figcaption className="muted text-[11px]">{t('Yapay zekâ ile üretildi; doğrulanmadı.', 'AI-generated, unverified.')}</figcaption></figure>
  if (!word.ex.length && !can) return null
  return (
    <figure className={`rounded-2xl bg-gradient-to-br from-sky-soft to-mint p-5 text-ink ${className}`}>
      <p className="text-xs font-semibold tracking-wide uppercase opacity-70">{t('Günlük hayattan sahne (fotoğraf yok)', 'Everyday scene (no photo)')}</p>
      {word.ex[0] && <p className="mt-2 text-xl">“{word.ex[0][0]}”</p>}
      {word.ex[0]?.[1] && <p className="mt-1 opacity-80">{word.ex[0][1]}</p>}
      {can && <button type="button" className="btn-soft mt-2" onClick={make}>🖼 {t('Yapay zekâ ile görsel üret', 'Generate an image')}</button>}
      {msg && <p className="text-sm">{msg}</p>}
    </figure>
  )
}

export function WordPopup({ token, onClose }: { token: string; onClose: () => void }) {
  const { content, words, reviewWord, t } = useApp()
  const w = lookup(content.byId, token)
  const clean = token.replace(/[^A-Za-z'-]/g, '')
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="card max-h-[80vh] w-full max-w-md overflow-y-auto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={clean}>
        <div className="flex items-center justify-between gap-2">
          <h2>{w?.w ?? clean}</h2>
          <button type="button" className="btn-soft" onClick={onClose}>✕</button>
        </div>
        {w ? (
          <div className="space-y-2">
            <p className="muted">/{w.ipaUS}/ · {w.pos} · {w.lv}</p>
            <p className="text-xl">{w.tr}</p>
            {w.img && <Picture word={w} />}
            {w.ex[0] && <p>“{w.ex[0][0]}” <span className="muted">{w.ex[0][1]}</span></p>}
            <div className="flex flex-wrap gap-2">
              <Say text={w.w} label="US" opts={{ accent: 'US' }} />
              <Say text={w.w} label="UK" opts={{ accent: 'UK' }} />
              <button type="button" className="btn-soft" disabled={words.has(w.id)} onClick={() => reviewWord(w.id, 1, null)}>
                {words.has(w.id) ? t('Tekrar listemde', 'In my reviews') : t('Tekrar listeme ekle', 'Add to reviews')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="muted">{t('Bu sözcük sözlükte yok (özel ad veya temel yapı olabilir).', 'Not in the dictionary.')}</p>
            <Say text={clean} label={t('Dinle', 'Listen')} />
          </div>
        )}
      </div>
    </div>
  )
}

export function Clickable({ text }: { text: string }) {
  const [token, setToken] = useState('')
  return (
    <span>
      {text.split(' ').map((w, i) => (
        <span key={i}><button type="button" className="cursor-pointer rounded hover:bg-mint dark:hover:bg-emerald-900" onClick={(e) => { e.stopPropagation(); setToken(w) }}>{w}</button> </span>
      ))}
      {token && <WordPopup token={token} onClose={() => setToken('')} />}
    </span>
  )
}

/** <form> yerine: claude.ai gibi "allow-forms" olmayan çerçevelerde tarayıcı form gönderimini engeller.
 *  Gönder düğmesine dokunma ve tek satırlık alanda Enter burada elle yakalanır. */
export function Form({ onSubmit, className, children }: { onSubmit: (e: { preventDefault: () => void }) => void; className?: string; children: ReactNode }) {
  const send = () => onSubmit({ preventDefault: () => {} })
  return <div role="form" className={className}
    onClick={(e) => { const b = (e.target as HTMLElement).closest('button'); if (b?.type === 'submit' && !b.disabled && b.hasAttribute('type')) send() }}
    onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); send() } }}>{children}</div>
}

/** Kayıt yapılamadığında kullanıcı bunu bilmeli: ders sürer ama ilerleme kapanınca kaybolabilir. */
export function SaveWarning() {
  const [failed, setFailed] = useState(false)
  useEffect(() => { const on = () => setFailed(true); addEventListener('save-failed', on); return () => removeEventListener('save-failed', on) }, [])
  if (!failed) return null
  return <button type="button" role="alert" className="fixed inset-x-2 top-2 z-50 cursor-pointer rounded-2xl bg-amber-200 p-3 text-sm text-amber-950 shadow" onClick={() => setFailed(false)}>
    ⚠️ Bu cihazda ilerleme şu an kaydedilemiyor. Derse devam edebilirsin; kaydın korunması için uygulamayı kapatıp yeniden aç. (kapatmak için dokun)
  </button>
}
