import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page } from '../../components/ui.tsx'
import { shuffle } from '../../lib/util.ts'
import { kDue, learned, type Entry, type KExample } from '../../lib/kalip.ts'
import { Loading, Rate, Segments, useKalip, Voice } from './shared.tsx'

/** Türkçeyi gör → İngilizcesini söyle → göster → kendini değerlendir. */
function Card({ x, e, onDone }: { x: Entry; e: KExample; onDone: (ok: boolean) => void }) {
  const { t } = useApp()
  const [shown, setShown] = useState(false)
  const [said, setSaid] = useState('')
  return <section className="card space-y-3">
    <p className="muted text-sm" lang="en">{x.p.pattern}</p>
    <p className="text-xl">{e.turkish} <span className="chip">{e.usageLabel}</span></p>
    <Mic onResult={setSaid} />
    {said && <p className="italic">“{said}”</p>}
    {!shown ? <button type="button" className="btn" onClick={() => setShown(true)}>{t('İngilizcesini göster', 'Show English')}</button> : <>
      <div className="flex flex-wrap items-center justify-between gap-2" data-testid="answer"><p className="text-lg"><Segments e={e} /></p><Voice text={e.english} /></div>
      <Rate id={x.p.id} onDone={(g) => onDone(g !== 'again')} />
    </>}
  </section>
}

export function KalipReview() {
  const { ix, error } = useKalip()
  if (!ix) return <Loading error={error} />
  return <Queue />
}
function Queue() {
  const { ix } = useKalip()
  const { t, kalip } = useApp()
  useStudyTimer('fluency', 'kalip-review')
  const due = kDue(kalip).filter((id) => ix?.byId.has(id))
  const [n, setN] = useState(0)
  const x = ix?.byId.get(due[0])
  return <Page title={t('Kalıp tekrarı', 'Pattern review')} sub={`${due.length} ${t('başlık bekliyor', 'due')} · ${n} ${t('yapıldı', 'done')}`} back="/">
    {x ? <Card key={`${x.p.id}:${n}`} x={x} e={x.p.examples[(kalip.items[x.p.id].attempts) % 5]} onDone={() => setN(n + 1)} />
      : <p className="card">{t('Şu an tekrar bekleyen kalıp yok.', 'Nothing due right now.')} <Link to="/" className="underline">{t('Çalışmaya dön', 'Back')}</Link></p>}
  </Page>
}

export function KalipDayEnd() {
  const { ix, error } = useKalip()
  const { day = '1' } = useParams()
  if (!ix) return <Loading error={error} />
  return <DayEnd key={day} day={Math.min(50, Math.max(1, Number(day) || 1))} />
}
function DayEnd({ day }: { day: number }) {
  const { ix } = useKalip()
  const { t, kalip, saveKalip } = useApp()
  useStudyTimer('fluency', 'kalip-end')
  const all = ix!.data.days[day - 1].sections.flatMap((s) => s.patterns).map((p) => ix!.byId.get(p.id)!)
  const [mix] = useState(() => shuffle(all).slice(0, 6).map((x) => ({ x, e: shuffle(x.p.examples)[0] })))
  const [i, setI] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [rating, setRating] = useState(kalip.evals[day]?.rating ?? 0)
  const [note, setNote] = useState(kalip.evals[day]?.note ?? '')
  const [saved, setSaved] = useState(false)
  const done = all.filter((x) => learned(kalip.items[x.p.id])).length
  return <Page title={`${t('Gün sonu', 'End of day')} ${day}`} sub={`${done}/20 ${t('başlık öğrenildi', 'learned')}`} back={`/?g=${day}`}>
    {i < mix.length ? <>
      <p className="muted">{t('Karışık hatırlama', 'Mixed recall')} {i + 1}/{mix.length}</p>
      <Card key={i} x={mix[i].x} e={mix[i].e} onDone={(ok) => { setCorrect(correct + (ok ? 1 : 0)); setI(i + 1) }} />
    </> : <section className="card space-y-3">
      <h2>{t('Kısa konuşma ve öz değerlendirme', 'Short talk and self-check')}</h2>
      <p>{t(`Hatırlama: ${correct}/${mix.length}. Şimdi bugünkü kalıplardan ikisini kullanarak bir dakika kendinden bahset.`, `Recall ${correct}/${mix.length}. Now talk for one minute using two of today's patterns.`)}</p>
      <ul className="text-sm" lang="en">{mix.slice(0, 3).map(({ x }) => <li key={x.p.id}><Link to={`/kalip/p/${x.p.id}`} className="underline">{x.p.pattern}</Link></li>)}</ul>
      <Mic continuous onResult={(v) => { setNote((n) => `${n} ${v}`.trim()); setSaved(false) }} />
      <textarea className="input" rows={3} value={note} onChange={(e) => { setNote(e.target.value); setSaved(false) }} aria-label="day note" />
      <p>{t('Bugün kendini nasıl buldun?', 'How was today?')}</p>
      <div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={rating === n} className={rating === n ? 'btn' : 'btn-soft'} onClick={() => { setRating(n); setSaved(false) }}>{n}</button>)}</div>
      <button type="button" className="btn-green" disabled={!rating} onClick={async () => { await saveKalip({ evals: { ...kalip.evals, [day]: { rating, correct, total: mix.length, note } } }); setSaved(true) }}>{saved ? t('Kaydedildi ✓', 'Saved ✓') : t('Günü kaydet', 'Save day')}</button>
    </section>}
  </Page>
}
