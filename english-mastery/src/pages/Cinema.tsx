import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Clickable, Mic, Page, Recorder, Say, Tabs } from '../components/ui.tsx'
import { useLinePlayer } from './Podcast.tsx'
import { diffWords, textMatch } from '../lib/util.ts'
import { db } from '../lib/db.ts'
import { parseSrt, type Cue } from '../lib/srt.ts'
import type { Scene } from '../lib/types.ts'

const BG: Record<string, [string, string, string]> = {
  cafe: ['#f3e2c7', '#b98a5e', '☕ CAFÉ'], home: ['#e6eefb', '#c9a27e', 'HOME'], school: ['#e3f4ea', '#a98b6b', 'STAFF ROOM'],
  clinic: ['#eef7fb', '#9fc3d6', '✚ CLINIC'], market: ['#f1f8e4', '#8fae6b', 'MARKET'], station: ['#e8ebf2', '#8a93a8', 'STATION'],
  office: ['#eef0f7', '#8d8fb3', 'OFFICE'], airport: ['#dcecfb', '#7d9cc0', '✈ GATE 12'], hotel: ['#f8eee0', '#a77e61', 'HOTEL'],
  street: ['#d9ecf9', '#8d8d93', 'MAIN STREET'], classroom: ['#f2f6e9', '#9c8364', 'CLASSROOM'], conference: ['#e7e9f8', '#54608f', 'CONFERENCE'],
  interview: ['#efeae4', '#7c6a5a', 'INTERVIEW'], poster: ['#e4f3f1', '#6f8f95', 'POSTER HALL'],
}
type Sub = 'none' | 'en' | 'tr' | 'both'

function Figure({ x, color, hair, talking, name }: { x: number; color: string; hair: string; talking: boolean; name: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className={talking ? 'bob' : ''}>
        <path d="M-52 250 q4 -88 52 -88 t52 88z" fill={color} />
        <circle cx="0" cy="125" r="36" fill="#f0c9a4" />
        <path d="M-37 122 q0 -46 37 -44 q40 0 37 46 q-10 -26 -30 -24 q-20 14 -44 22z" fill={hair} />
        <circle cx="-12" cy="124" r="3.5" fill="#333" /><circle cx="12" cy="124" r="3.5" fill="#333" />
        {talking ? <ellipse cx="0" cy="143" rx="8" ry="6" fill="#8c3b3b" className="mouth" /> : <path d="M-9 142 q9 7 18 0" stroke="#8c3b3b" strokeWidth="3" fill="none" />}
      </g>
      <text x="0" y="272" textAnchor="middle" fontSize="15" fill="#1f2a3d" fontWeight="600">{name}</text>
    </g>
  )
}

export const Stage = ({ scene, speaker, talking }: { scene: Scene; speaker: number; talking: boolean }) => {
  const [wall, floor, sign] = BG[scene.bg] ?? BG.home
  return (
    <svg viewBox="0 0 480 280" className="w-full rounded-2xl" role="img" aria-label={`${scene.place}: ${scene.speakers.join(', ')}`}>
      <rect width="480" height="280" fill={wall} />
      <rect y="215" width="480" height="65" fill={floor} opacity="0.55" />
      <rect x="170" y="22" width="140" height="40" rx="10" fill="#fff" opacity="0.85" />
      <text x="240" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1f2a3d">{sign}</text>
      <rect x="24" y="40" width="80" height="70" rx="8" fill="#fff" opacity="0.5" /><rect x="376" y="40" width="80" height="70" rx="8" fill="#fff" opacity="0.5" />
      <Figure x={130} color="#2f6fb3" hair="#4a3226" talking={talking && speaker === 0} name={scene.speakers[0]} />
      <Figure x={350} color="#23875f" hair="#1d1d22" talking={talking && speaker === 1} name={scene.speakers[1]} />
    </svg>
  )
}

export function CinemaList() {
  const { content, t, day } = useApp()
  return (
    <Page title="🎬 English Cinema" sub={t('Özgün animasyonlu sahneler: çizim + metin okuma sesi + eşzamanlı altyazı (gerçek video değildir).', 'Original animated scenes — not real video.')} back="/">
      <Link to="/cinema/upload" className="btn-soft w-full">📁 {t('Kendi videonu yükle', 'Use your own video')}</Link>
      <ul className="space-y-2">{content.scenes.map((s) => <li key={s.day}>
        <Link to={`/cinema/${s.day}`} className={`card flex gap-3 !p-3 ${s.day === day ? '!ring-2 !ring-brand' : ''}`}>
          <span className="chip self-center">{content.units.find((u) => u.sceneDay === s.day)?.level}</span>
          <span><b>{s.title}</b><span className="muted block text-sm">{s.place} · ≈{s.seconds} sn · {t('Gün', 'Day')} {s.day}</span></span>
        </Link>
      </li>)}</ul>
    </Page>
  )
}

export function ScenePage() {
  const day = Number(useParams().day)
  const app = useApp()
  const { content, t } = app
  const scene = content.scenes.find((s) => s.day === day)
  const [sub, setSub] = useState<Sub>('none')
  const [rate, setRate] = useState(1)
  const [mode, setMode] = useState<'watch' | 'repeat' | 'role'>('watch')
  const [role, setRole] = useState<0 | 1>(1)
  const [waiting, setWaiting] = useState(false)
  const resume = useRef<((v: boolean) => void) | null>(null)
  useStudyTimer(mode === 'watch' ? 'input' : mode === 'repeat' ? 'fluency' : 'output', 'cinema')
  const lines = scene?.lines ?? []
  const player = useLinePlayer(lines.map((l) => l[1]), rate, (i) => lines[i][0], (i) => {
    if (mode !== 'role' || lines[i][0] !== role) return true
    setWaiting(true)
    return new Promise<boolean>((res) => { resume.current = (v) => { setWaiting(false); res(v) } })
  })
  useEffect(() => () => resume.current?.(false), [])
  if (!scene) return <Page title="404" back="/cinema">—</Page>
  const i = Math.max(0, player.index)
  const [speaker, en, tr] = lines[i]
  const finish = async () => {
    await app.markDone(app.today, 'cinema')
    const unit = content.units.find((u) => u.sceneDay === day)
    if (unit) await app.markDone(unit.id, 'scene')
  }
  const stopAll = () => { resume.current?.(false); setWaiting(false); player.stop() }
  return (
    <Page title={scene.title} sub={`${scene.place} · ≈${scene.seconds} sn`} back="/cinema">
      <div className="card space-y-3">
        <Stage scene={scene} speaker={speaker} talking={player.playing && !waiting} />
        <div className="min-h-16 rounded-xl bg-slate-900 p-3 text-center text-white" data-testid="subtitle">
          {player.index < 0 ? <span className="opacity-60">▶</span> : waiting ? <b>🎤 {t('Sıra sende', 'Your turn')}: {tr}</b> : <>
            {(sub === 'en' || sub === 'both') && <p><b>{scene.speakers[speaker]}:</b> <Clickable text={en} /></p>}
            {(sub === 'tr' || sub === 'both') && <p className="text-amber-200">{tr}</p>}
          </>}
        </div>
        <p className="muted text-center text-xs">{t('Animasyonlu sahne oynatıcısı — video değildir; sesler metin okumadır.', 'Animated scene player, not video.')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn" onClick={() => (player.playing ? stopAll() : player.play(0))}>{player.playing ? '⏹ ' + t('Durdur', 'Stop') : '▶ ' + t('Oynat', 'Play')}</button>
          <button type="button" className="btn-soft" onClick={() => { stopAll(); void player.play(Math.max(0, i - 1), true) }} aria-label="previous">⏮</button>
          <button type="button" className="btn-soft" onClick={() => { stopAll(); void player.play(i, true) }}>🔁 {t('Cümle', 'Line')}</button>
          <button type="button" className="btn-soft" onClick={() => { stopAll(); void player.play(Math.min(lines.length - 1, player.index + 1), true) }} aria-label="next">⏭</button>
          <select className="btn-soft" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="speed">{[0.6, 0.75, 0.9, 1, 1.15].map((r) => <option key={r} value={r}>{r}×</option>)}</select>
        </div>
        <Tabs<Sub> value={sub} onChange={setSub} tabs={[['none', t('Altyazısız', 'None')], ['en', 'English'], ['tr', 'Türkçe'], ['both', t('Çift dil', 'Both')]]} />
      </div>
      <Tabs value={mode} onChange={(m) => { stopAll(); setMode(m) }} tabs={[['watch', t('İzle', 'Watch')], ['repeat', t('Sesli tekrar', 'Repeat')], ['role', t('Rol canlandır', 'Role-play')]]} />

      {mode === 'repeat' && <RepeatLine en={en} tr={tr} key={i} />}
      {mode === 'role' && <div className="card space-y-3">
        <p>{t('Canlandıracağın karakter', 'Your character')}:</p>
        <div className="flex gap-2">{scene.speakers.map((n, k) => <button key={n} type="button" className={role === k ? 'btn' : 'btn-soft'} onClick={() => { stopAll(); setRole(k as 0 | 1) }}>{n}</button>)}</div>
        {waiting ? <>
          <p className="muted">{t('Repliğini İngilizce söyle:', 'Say your line in English:')} <b>{tr}</b></p>
          <RepeatLine en={en} tr={tr} hidden key={i} />
          <button type="button" className="btn-green" onClick={() => resume.current?.(true)}>{t('Devam', 'Continue')} →</button>
        </> : <button type="button" className="btn" onClick={() => player.play(0)}>▶ {t('Canlandırmayı başlat', 'Start role-play')}</button>}
      </div>}
      <details className="card"><summary className="cursor-pointer font-semibold">{t('Diyaloğun tamamı', 'Full dialogue')}</summary>
        {lines.map(([s, e, r], k) => <p key={k} className="mt-2 flex gap-2"><Say text={e} opts={{ voice: s }} /><span><b>{scene.speakers[s]}:</b> <Clickable text={e} /><span className="muted block text-sm">{r}</span></span></p>)}
      </details>
      <button type="button" className="btn-green w-full" onClick={finish}>✓ {t('Sahneyi tamamladım', 'Done')}</button>
    </Page>
  )
}

function RepeatLine({ en, tr, hidden }: { en: string; tr: string; hidden?: boolean }) {
  const { t, result } = useApp()
  const [said, setSaid] = useState('')
  const [show, setShow] = useState(!hidden)
  return <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
    {show ? <p className="text-lg">{en}<span className="muted block text-sm">{tr}</span></p> : <button type="button" className="btn-soft" onClick={() => setShow(true)}>{t('Repliği göster', 'Show line')}</button>}
    <Say text={en} label={t('Dinle', 'Listen')} />
    <Recorder />
    <Mic onResult={(x) => { setSaid(x); void result('speaking', textMatch(x, en) >= 0.6) }} />
    {said && <p>{diffWords(said, en).map((w, k) => <span key={k} className={w.ok ? 'text-emerald-700' : 'text-rose-600'}>{w.word} </span>)}<span className="muted block text-xs">{t('Metin eşleşmesi; telaffuz puanı değildir.', 'Text match, not a pronunciation score.')}</span></p>}
  </div>
}

export function UploadScene() {
  const { t } = useApp()
  const [url, setUrl] = useState('')
  const [en, setEn] = useState<Cue[]>([])
  const [tr, setTr] = useState<Cue[]>([])
  const [time, setTime] = useState(0)
  const [sub, setSub] = useState<Sub>('en')
  const video = useRef<HTMLVideoElement>(null)
  const stopAt = useRef(Infinity)
  useStudyTimer('input', 'cinema')
  const show = (blob: Blob) => setUrl(URL.createObjectURL(blob))
  useEffect(() => {
    void (async () => {
      const d = await db()
      const v = await d.get('media', 'upload:video')
      if (v) show(v)
      setEn((await d.get('media', 'upload:en')) ?? [])
      setTr((await d.get('media', 'upload:tr')) ?? [])
    })()
  }, [])
  const at = (cues: Cue[]) => cues.find((c) => time >= c.start && time <= c.end)?.text
  const srt = async (file: File | undefined, key: 'en' | 'tr') => {
    if (!file) return
    const cues = parseSrt(await file.text())
    ;(key === 'en' ? setEn : setTr)(cues)
    await (await db()).put('media', cues, `upload:${key}`)
  }
  return (
    <Page title={t('Kendi videon', 'Your video')} sub={t('Yalnızca kullanma hakkın olan videoları yükle. Dosya bu cihazdan çıkmaz.', 'Only upload videos you are allowed to use. Stays on this device.')} back="/cinema">
      <div className="card space-y-3">
        <label className="block">{t('Video dosyası', 'Video file')}<input className="input" type="file" accept="video/*" onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) { show(f); await (await db()).put('media', f, 'upload:video') }
        }} /></label>
        <label className="block">{t('İngilizce altyazı (.srt/.vtt)', 'English subtitles')}<input className="input" type="file" accept=".srt,.vtt" onChange={(e) => srt(e.target.files?.[0], 'en')} /></label>
        <label className="block">{t('Türkçe altyazı (.srt/.vtt)', 'Turkish subtitles')}<input className="input" type="file" accept=".srt,.vtt" onChange={(e) => srt(e.target.files?.[0], 'tr')} /></label>
      </div>
      {url && <div className="card space-y-3">
        <video ref={video} src={url} controls playsInline className="w-full rounded-xl" onTimeUpdate={(e) => { const v = e.currentTarget; setTime(v.currentTime); if (v.currentTime >= stopAt.current) { v.pause(); stopAt.current = Infinity } }} />
        <div className="min-h-14 rounded-xl bg-slate-900 p-3 text-center text-white">
          {sub !== 'tr' && sub !== 'none' && at(en) && <p><Clickable text={at(en)!} /></p>}
          {(sub === 'tr' || sub === 'both') && <p className="text-amber-200">{at(tr)}</p>}
        </div>
        <Tabs<Sub> value={sub} onChange={setSub} tabs={[['none', t('Altyazısız', 'None')], ['en', 'English'], ['tr', 'Türkçe'], ['both', t('Çift dil', 'Both')]]} />
        <label>{t('Hız', 'Speed')} <select className="btn-soft" defaultValue="1" onChange={(e) => { video.current!.playbackRate = Number(e.target.value) }}>{[0.5, 0.75, 1, 1.25].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>
        {!!en.length && <ul className="max-h-72 space-y-1 overflow-y-auto">{en.map((c, i) => <li key={i} className="flex gap-2">
          <button type="button" className="btn-soft !min-h-8 !px-3" onClick={() => { const v = video.current!; v.currentTime = c.start; stopAt.current = c.end; void v.play() }}>▶</button><span>{c.text}</span>
        </li>)}</ul>}
        <Recorder />
      </div>}
    </Page>
  )
}
