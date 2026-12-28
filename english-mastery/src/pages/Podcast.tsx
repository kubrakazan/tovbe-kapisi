import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Clickable, Mic, Page, Recorder, Say, Tabs, Form } from '../components/ui.tsx'
import Pronounce from '../components/Pronounce.tsx'
import { speak, stopSpeaking } from '../lib/speech.ts'
import { canonical, diffWords, shuffle, textMatch } from '../lib/util.ts'

export function PodcastList() {
  const { content, t, day } = useApp()
  return <Page title="🎙 Podcast Studio" sub={t('Her gün yeni bir bölüm; seviyeye göre uzar ve zorlaşır.', 'One episode a day.')} back="/">
    <ul className="space-y-2">{content.units.map((u) => {
      const p = content.podcasts.find((x) => x.day === u.podcastDay)!
      return <li key={u.id}><Link to={`/podcast/${p.day}`} className={`card flex gap-3 !p-3 ${p.day === day ? '!ring-2 !ring-brand' : ''}`}>
        <span className="chip self-center">{u.level}</span><span className="flex-1"><b>{p.title}</b><span className="muted block text-sm">{p.topic} · {p.day <= 30 ? `${t('Gün', 'Day')} ${p.day}` : t('İleri seviye', 'Advanced')}</span></span>
      </Link></li>
    })}</ul>
  </Page>
}

/** Cümle cümle seslendirme + eşzamanlı metin. */
export function useLinePlayer(lines: string[], rate: number, voiceOf: (i: number) => number = () => 0, onLine?: (i: number) => Promise<boolean> | boolean) {
  const [index, setIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const run = useRef(0)
  const rateRef = useRef(rate)
  rateRef.current = rate
  const stop = () => { run.current++; stopSpeaking(); setPlaying(false) }
  useEffect(() => stop, [])
  const play = async (from = 0, one = false) => {
    stop()
    const mine = run.current
    setPlaying(true)
    for (let i = from; i < lines.length && run.current === mine; i++) {
      setIndex(i)
      if (onLine && !(await onLine(i))) break
      if (run.current !== mine) return
      await speak(lines[i], { rate: rateRef.current, voice: voiceOf(i) })
      if (one) break
      await new Promise((r) => setTimeout(r, 250))
    }
    if (run.current === mine) setPlaying(false)
  }
  return { index, playing, play, stop, setIndex }
}

export function PodcastPage() {
  const day = Number(useParams().day)
  const [params] = useSearchParams()
  const app = useApp()
  const { content, t, profile } = app
  const p = content.podcasts.find((x) => x.day === day)
  // dinleme becerisi düşükse varsayılan yavaş, yükseldikçe hızlanır
  const auto = profile.skills.listening < 45 ? 0.75 : profile.skills.listening < 65 ? 0.9 : 1
  const [rate, setRate] = useState(auto)
  const [tab, setTab] = useState<'listen' | 'quiz' | 'cloze' | 'dictation' | 'shadow' | 'talk'>('listen')
  const [showEn, setShowEn] = useState(profile.skills.listening < 55)
  const [showTr, setShowTr] = useState(false)
  useStudyTimer(tab === 'talk' ? 'output' : tab === 'shadow' ? 'fluency' : 'input', 'podcast')
  const player = useLinePlayer(p?.lines.map((l) => l[0]) ?? [], rate)
  if (!p) return <Page title="404" back="/podcast">—</Page>
  const words = p.lines.reduce((s, l) => s + l[0].split(' ').length, 0)
  const finish = async () => {
    await app.markDone(app.today, 'podcast')
    const unit = params.get('unit') ?? content.units.find((u) => u.podcastDay === day)?.id
    if (unit) await app.markDone(unit, 'podcast')
  }
  return (
    <Page title={p.title} sub={`${p.topic} · ${words} ${t('kelime', 'words')} · ≈${Math.max(1, Math.round((words / (150 * rate)) * 10) / 10)} dk`} back="/podcast">
      <div className="card space-y-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => (player.playing ? player.stop() : player.play(Math.max(0, player.index)))}>{player.playing ? '⏸ ' + t('Duraklat', 'Pause') : '▶ ' + t('Oynat', 'Play')}</button>
          <button type="button" className="btn-soft" onClick={() => player.play(0)}>⏮ {t('Baştan', 'Restart')}</button>
          <button type="button" className={rate < 0.85 ? 'btn' : 'btn-soft'} onClick={() => setRate(0.75)}>🐢 {t('Yavaş', 'Slow')}</button>
          <button type="button" className={rate >= 0.85 ? 'btn' : 'btn-soft'} onClick={() => setRate(1)}>{t('Doğal', 'Natural')}</button>
        </div>
        <p className="muted text-xs">{t('Ses, cihazınızın (veya seçtiğiniz servisin) metin okuma sesiyle üretilir.', 'Audio is text-to-speech.')}</p>
      </div>
      <Tabs value={tab} onChange={(v) => { player.stop(); setTab(v) }} tabs={[['listen', t('Metin', 'Text')], ['quiz', t('Anlama', 'Quiz')], ['cloze', t('Boşluk', 'Cloze')], ['dictation', t('Dikte', 'Dictation')], ['shadow', 'Shadowing'], ['talk', t('Konuş', 'Talk')]]} />

      {tab === 'listen' && <div className="card space-y-2">
        <div className="flex gap-4">
          <label><input type="checkbox" checked={showEn} onChange={(e) => setShowEn(e.target.checked)} /> {t('İngilizce metin', 'English transcript')}</label>
          <label><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> Türkçe</label>
        </div>
        {p.lines.map(([en, tr], i) => <div key={i} className={`flex gap-2 rounded-xl p-2 ${player.index === i ? 'bg-sky-soft dark:bg-slate-800' : ''}`}>
          <button type="button" className="cursor-pointer" aria-label={`play line ${i + 1}`} onClick={() => player.play(i, true)}>▶</button>
          <div>{showEn ? <Clickable text={en} /> : <span className="muted">• • •</span>}{showTr && <span className="muted block text-sm">{tr}</span>}</div>
        </div>)}
        <button type="button" className="btn-green" onClick={finish}>✓ {t('Dinlemeyi tamamladım', 'Done')}</button>
      </div>}

      {tab === 'quiz' && <Quiz key={day} qs={p.qs} onDone={finish} />}
      {tab === 'cloze' && <Cloze key={day} lines={p.lines} />}
      {tab === 'dictation' && <Dictation key={day} lines={p.lines.filter((l) => l[0].split(' ').length <= 14).slice(0, 8)} />}
      {tab === 'shadow' && <ShadowList lines={p.lines} rate={rate} />}
      {tab === 'talk' && <div className="space-y-3">
        <Summary day={day} />
        {p.talk.map((q) => <div key={q} className="card space-y-2"><div className="flex items-center gap-2"><Say text={q} /><b>{q}</b></div><Mic continuous onResult={() => {}} /><Recorder /></div>)}
        <button type="button" className="btn-green" onClick={finish}>✓ {t('Tamamladım', 'Done')}</button>
      </div>}
    </Page>
  )
}

export function Quiz({ qs, onDone }: { qs: { q: string; opts: string[] }[]; onDone?: () => void }) {
  const { result, addError } = useApp()
  const [shown] = useState(() => qs.map((q) => shuffle(q.opts)))
  const [ans, setAns] = useState<Record<number, string>>({})
  return <div className="space-y-3">{qs.map((q, i) => <div key={q.q} className="card space-y-2">
    <b>{q.q}</b>
    {shown[i].map((o) => <button key={o} type="button" disabled={ans[i] !== undefined} className={`opt ${ans[i] !== undefined && o === q.opts[0] ? 'opt-ok' : ans[i] === o ? 'opt-no' : ''}`}
      onClick={() => {
        const n = { ...ans, [i]: o }, ok = o === q.opts[0]
        setAns(n); void result('listening', ok)
        if (!ok) void addError({ module: 'podcast', kind: 'quiz', prompt: q.q, answer: o, correct: q.opts[0] })
        if (Object.keys(n).length === qs.length) onDone?.()
      }}>{o}</button>)}
  </div>)}</div>
}

function Cloze({ lines }: { lines: [string, string][] }) {
  const { t, result } = useApp()
  const [items] = useState(() => shuffle(lines.filter((l) => /\b[a-zA-Z]{5,}\b/.test(l[0]))).slice(0, 5).map(([en]) => {
    const word = shuffle(en.match(/\b[a-zA-Z]{5,}\b/g)!)[0]
    return { en, word, gap: en.replace(new RegExp(`\\b${word}\\b`), '_____') }
  }))
  const [vals, setVals] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  return <Form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setChecked(true); items.forEach((it, i) => void result('listening', canonical(vals[i] ?? '') === canonical(it.word))) }}>
    {items.map((it, i) => <div key={i} className="card space-y-2">
      <div className="flex gap-2"><Say text={it.en} /><span>{it.gap}</span></div>
      <input className="input" value={vals[i] ?? ''} onChange={(e) => { const n = vals.slice(); n[i] = e.target.value; setVals(n) }} aria-label={`gap ${i + 1}`} autoCapitalize="off" spellCheck={false} />
      {checked && <p className={canonical(vals[i] ?? '') === canonical(it.word) ? 'text-emerald-700' : 'text-rose-600'}>{it.word}</p>}
    </div>)}
    <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button>
  </Form>
}

export function Dictation({ lines, onDone }: { lines: [string, string][]; onDone?: () => void }) {
  const { t, result, addError } = useApp()
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [res, setRes] = useState<{ word: string; ok: boolean }[] | null>(null)
  if (!lines.length) return null
  if (i >= lines.length) return <div className="card"><p>✓ {t('Dikte bitti.', 'Dictation complete.')}</p><button type="button" className="btn-soft" onClick={() => setI(0)}>{t('Tekrar', 'Again')}</button></div>
  const [en, tr] = lines[i]
  return <Form className="card space-y-3" onSubmit={(e) => {
    e.preventDefault()
    const d = diffWords(text, en), ok = textMatch(text, en) >= 0.85
    setRes(d); void result('listening', ok)
    if (!ok) void addError({ module: 'dictation', kind: 'dictation', prompt: en, answer: text, correct: en })
  }}>
    <p className="muted">{t('Dinle ve duyduğunu yaz', 'Listen and type')} · {i + 1}/{lines.length}</p>
    <div className="flex gap-2"><Say text={en} label={t('Dinle', 'Play')} className="btn" /><Say text={en} label={t('Yavaş', 'Slow')} opts={{ rate: 0.6 }} /></div>
    <textarea className="input" rows={2} value={text} onChange={(e) => setText(e.target.value)} aria-label="dictation" spellCheck={false} autoCapitalize="off" />
    {!res ? <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button> : <>
      <p>{res.map((w, k) => <span key={k} className={w.ok ? 'text-emerald-700' : 'font-bold text-rose-600'}>{w.word} </span>)}</p>
      {tr && <p className="muted">{tr}</p>}
      <button type="button" className="btn" onClick={() => { setI(i + 1); setText(''); setRes(null); if (i + 1 >= lines.length) onDone?.() }}>{t('Sonraki', 'Next')} →</button>
    </>}
  </Form>
}

export function ShadowList({ lines, rate }: { lines: [string, string][]; rate?: number }) {
  const { t, result } = useApp()
  const [i, setI] = useState(0)
  const [said, setSaid] = useState('')
  const [en, tr] = lines[i % lines.length]
  return <div className="card space-y-3">
    <p className="muted">{t('Dinle, hemen arkasından aynı ritimle tekrar et.', 'Listen, then repeat with the same rhythm.')} · {(i % lines.length) + 1}/{lines.length}</p>
    <p className="text-2xl"><Clickable text={en} /></p>
    <p className="muted">{tr}</p>
    <div className="flex flex-wrap gap-2"><Say text={en} label={t('Dinle', 'Play')} className="btn" opts={rate ? { rate } : {}} /><Say text={en} label={t('Yavaş', 'Slow')} opts={{ rate: 0.65 }} /></div>
    <Recorder />
    <Pronounce text={en} />
    <Mic onResult={(x) => { setSaid(x); void result('speaking', textMatch(x, en) >= 0.7) }} label={t('Tekrar et', 'Repeat')} />
    {said && <div>
      <p>{diffWords(said, en).map((w, k) => <span key={k} className={w.ok ? 'text-emerald-700' : 'text-rose-600'}>{w.word} </span>)}</p>
      <p className="muted text-xs">{t('Tanınan metin eşleşmesi', 'Recognised-text match')}: %{Math.round(textMatch(said, en) * 100)} — {t('telaffuz puanı değildir.', 'not a pronunciation score.')}</p>
    </div>}
    <button type="button" className="btn-soft" onClick={() => { setI(i + 1); setSaid('') }}>{t('Sonraki cümle', 'Next')} →</button>
  </div>
}

function Summary({ day }: { day: number }) {
  const { t, content } = useApp()
  const p = content.podcasts.find((x) => x.day === day)!
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  const content_words = [...new Set(p.lines.flatMap((l) => canonical(l[0]).split(' ')).filter((w) => w.length > 5))]
  const used = content_words.filter((w) => canonical(text).split(' ').includes(w))
  return <div className="card space-y-2">
    <b>{t('İngilizce özetle (3 cümle)', 'Summarise in English (3 sentences)')}</b>
    <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="summary" />
    <button type="button" className="btn-soft" disabled={text.trim().length < 15} onClick={() => setShown(true)}>{t('Kontrol listesi', 'Checklist')}</button>
    {shown && <ul className="text-sm">
      <li>{text.split(/[.!?]+/).filter((s) => s.trim()).length >= 3 ? '✓' : '○'} {t('En az 3 cümle', '3+ sentences')}</li>
      <li>{used.length >= 3 ? '✓' : '○'} {t('Bölümden kelimeler', 'Words from the episode')}: {used.join(', ') || '—'}</li>
    </ul>}
  </div>
}
