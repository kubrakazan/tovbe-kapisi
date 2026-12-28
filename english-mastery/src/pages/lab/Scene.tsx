import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Clickable, Mic, Page, Recorder, Say, Tabs } from '../../components/ui.tsx'
import { useLinePlayer } from '../Podcast.tsx'
import { Stage } from '../Cinema.tsx'
import { join, slots } from '../../lib/lab.ts'
import { textMatch } from '../../lib/util.ts'
import type { Pattern, Scene } from '../../lib/types.ts'
import { Builder } from './shared.tsx'

interface Line { who: 0 | 1; en: string; tr: string; p?: Pattern; i?: number }
const PLACES = ['cafe', 'school', 'office', 'home', 'street', 'station', 'conference']

/** Günün kalıplarının yazılı soru-cevap çiftlerinden sahne (5 kalıp) veya podcast (10 kalıp) kurar. */
function compose(list: Pattern[], kind: 'scene' | 'podcast', day: number): Line[] {
  const lines = (kind === 'scene' ? list.slice((day % 2) * 5, (day % 2) * 5 + 5) : list).flatMap((p): Line[] => [
    { who: 0, en: p.ask[0], tr: p.ask[1] }, { who: 1, en: join(p.ex[p.ans].parts), tr: p.ex[p.ans].tr, p, i: p.ans },
  ])
  if (kind === 'scene') return lines
  return [{ who: 0, en: 'Welcome to Pattern Talk. Today I have some short questions for Maya.', tr: "Pattern Talk'a hoş geldiniz. Bugün Maya'ya kısa sorularım var." },
    ...lines, { who: 0, en: 'Thank you, Maya. See you next time!', tr: 'Teşekkürler Maya. Görüşmek üzere!' }]
}

function Marked({ line }: { line: Line }) {
  if (!line.p) return <Clickable text={line.en} />
  const s = slots(line.p)
  return <>{line.p.ex[line.i!].parts.map((x, k) => x && <span key={k} className={s[k].fixed ? 'rounded bg-violet-200 px-1 text-violet-950' : ''}><Clickable text={x} /></span>)}</>
}

export default function LabScene() {
  const app = useApp()
  const { t, content } = app
  const day = Math.min(30, Math.max(1, Number(useParams().day) || app.day))
  const [params] = useSearchParams()
  const kind = params.get('kind') === 'podcast' ? 'podcast' : 'scene'
  // ids verilirse kişisel dersin kalıpları kullanılır
  const ids = params.get('ids')
  const lines = useMemo(() => compose(ids ? ids.split(',').map((id) => content.patterns.find((p) => p.id === id)!).filter(Boolean) : content.patterns.filter((p) => p.day === day), kind, ids ? 0 : day), [day, kind, ids])
  const [en, setEn] = useState(true)
  const [tr, setTr] = useState(false)
  const [rate, setRate] = useState(0.9)
  const [mode, setMode] = useState<'watch' | 'repeat' | 'role' | 'build'>(params.get('mode') === 'repeat' ? 'repeat' : 'watch')
  const [role, setRole] = useState<0 | 1>(1)
  const [waiting, setWaiting] = useState(false)
  const [said, setSaid] = useState('')
  const resume = useRef<((v: boolean) => void) | null>(null)
  useStudyTimer(mode === 'watch' ? 'input' : mode === 'repeat' ? 'fluency' : 'output', kind === 'scene' ? 'cinema' : 'podcast')
  const player = useLinePlayer(lines.map((l) => l.en), rate, (i) => lines[i].who, (i) => {
    if (mode !== 'role' || lines[i].who !== role) return true
    setWaiting(true)
    return new Promise<boolean>((res) => { resume.current = (v) => { setWaiting(false); res(v) } })
  })
  useEffect(() => () => resume.current?.(false), [])
  const i = Math.max(0, player.index)
  const line = lines[i]
  useEffect(() => setSaid(''), [i])
  const stopAll = () => { resume.current?.(false); setWaiting(false); player.stop() }
  const scene: Scene = { day, title: '', place: '', bg: PLACES[day % PLACES.length], speakers: ['Alex', 'Maya'], lines: [], seconds: 0 }
  const current = line.p ? line : lines.find((l, k) => k > i && l.p)
  const text = (l: Line) => <>{en ? <Marked line={l} /> : <span className="opacity-50">• • •</span>}{tr && <span className="block text-sm text-amber-500">{l.tr}</span>}</>
  return <Page title={kind === 'scene' ? `🎬 ${t('Kalıp sahnesi', 'Pattern scene')}` : '🎙 Pattern Talk'} sub={ids ? t('Kişisel kalıplarınla kısa soru-cevaplar', 'Short Q&A with your patterns') : `${t('Gün', 'Day')} ${day} · ${t('günün kalıplarıyla kısa soru-cevaplar', 'short Q&A with today’s patterns')}`} back={ids ? '/tutor/today' : `/lab/day/${day}`}>
    <div className="card space-y-3">
      {kind === 'scene' && <><Stage scene={scene} speaker={line.who} talking={player.playing && !waiting} />
        <div className="min-h-16 rounded-xl bg-slate-900 p-3 text-center text-white" data-testid="subtitle">{waiting ? <b>🎤 {t('Sıra sende', 'Your turn')}: {line.tr}</b> : text(line)}</div>
        <p className="muted text-center text-xs">{t('Animasyonlu sahne — video değildir; ses metin okumadır.', 'Animated scene, not video.')}</p></>}
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn" onClick={() => (player.playing ? stopAll() : player.play(0))}>{player.playing ? '⏹ ' + t('Durdur', 'Stop') : '▶ ' + t('Oynat', 'Play')}</button>
        <button type="button" className="btn-soft" onClick={() => { stopAll(); void player.play(i, true) }}>🔁 {t('Cümle', 'Line')}</button>
        <select className="btn-soft" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="speed">{[0.6, 0.75, 0.9, 1, 1.15].map((r) => <option key={r} value={r}>{r}×</option>)}</select>
      </div>
      <div className="flex justify-center gap-4"><label><input type="checkbox" checked={en} onChange={(e) => setEn(e.target.checked)} /> English</label><label><input type="checkbox" checked={tr} onChange={(e) => setTr(e.target.checked)} /> Türkçe</label></div>
    </div>
    <Tabs value={mode} onChange={(m) => { stopAll(); setMode(m) }} tabs={[['watch', t('İzle/dinle', 'Watch')], ['repeat', 'Shadowing'], ['role', t('Rol yap', 'Role-play')], ['build', t('Alternatif kur', 'Alternatives')]]} />
    {mode === 'repeat' && <div className="card space-y-2"><p className="text-xl">{line.en}</p><Say text={line.en} /><Mic key={i} onResult={setSaid} />{said && <p className="muted text-sm">“{said}” · {t('kelime eşleşmesi', 'word match')} %{Math.round(textMatch(said, line.en) * 100)} ({t('telaffuz puanı değil', 'not pronunciation')})</p>}<Recorder key={`r${i}`} />
      <button type="button" className="btn-soft" onClick={() => void player.play((i + 1) % lines.length, true)}>{t('Sonraki replik', 'Next line')} →</button></div>}
    {mode === 'role' && <div className="card space-y-3">
      <div className="flex gap-2">{(['Alex', 'Maya'] as const).map((n, k) => <button key={n} type="button" className={role === k ? 'btn' : 'btn-soft'} onClick={() => { stopAll(); setRole(k as 0 | 1) }}>{n}</button>)}</div>
      {waiting ? <><p>{t('Repliğini İngilizce söyle:', 'Say your line:')} <b>{line.tr}</b></p><Mic key={i} onResult={setSaid} />{said && <p>“{said}” → {line.en}</p>}<button type="button" className="btn-green" onClick={() => resume.current?.(true)}>{t('Devam', 'Continue')} →</button></>
        : <button type="button" className="btn" onClick={() => player.play(0)}>▶ {t('Canlandırmayı başlat', 'Start')}</button>}
    </div>}
    {mode === 'build' && current?.p && <div className="card space-y-2"><h2>{current.p.frame}</h2><Builder key={current.p.id} p={current.p} /></div>}
    <div className="card space-y-2">{lines.map((l, k) => <div key={k} className={`flex gap-2 rounded-xl p-2 ${player.index === k ? 'bg-sky-soft dark:bg-slate-800' : ''}`}>
      <button type="button" className="cursor-pointer" aria-label={`play line ${k + 1}`} onClick={() => { stopAll(); void player.play(k, true) }}>▶</button>
      <div><b>{l.who ? 'Maya' : 'Alex'}:</b> {text(l)}</div>
    </div>)}</div>
    <button type="button" className="btn-green w-full" onClick={() => app.markDone(ids ? `tutor-${app.today}` : `lab${day}`, kind)}>✓ {t('Tamamladım', 'Done')}{app.days[ids ? `tutor-${app.today}` : `lab${day}`]?.[kind] && ' ✓'}</button>
  </Page>
}
