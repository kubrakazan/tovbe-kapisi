import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Page } from '../../components/ui.tsx'
import { db } from '../../lib/db.ts'
import { HOSTED } from '../../lib/env.ts'
import { stats, TOPICS } from '../../lib/tutor.ts'
import type { TutorSession } from '../../lib/types.ts'
import { ConfirmButton, Report } from './common.tsx'

const topicOf = (id: string) => TOPICS.find((x) => x.id === id) ?? TOPICS[TOPICS.length - 1]
const when = (ts: number) => new Date(ts).toLocaleDateString('tr-TR')

export default function Book() {
  const { t, sessions } = useApp()
  const list = [...sessions].reverse()
  // aynı konuda en az 6 gün arayla yapılan ilk ve son konuşma karşılaştırılır
  const compare = TOPICS.flatMap((tp) => {
    const of = sessions.filter((s) => s.topic === tp.id)
    const last = of.at(-1), first = of.find((s) => last && last.ts - s.ts >= 6 * 86_400_000)
    return first && last ? [{ tp, a: stats(first), b: stats(last), from: first.ts, to: last.ts }] : []
  })
  const weekOld = TOPICS.filter((tp) => { const l = sessions.filter((s) => s.topic === tp.id).at(-1); return l && Date.now() - l.ts >= 7 * 86_400_000 })
  return <Page title={t('Benim İngilizce Kitabım', 'My English book')} sub={`${list.length} ${t('bölüm', 'chapters')}`} back="/tutor">
    {!list.length && <p className="card">{t('Henüz bölüm yok. İlk konuşmanı yap; dersin burada birikecek.', 'No chapters yet.')}</p>}
    {!!weekOld.length && <section className="card space-y-2"><h2>{t('Yeniden anlatma zamanı', 'Talk about it again')}</h2>
      {weekOld.map((x) => <Link key={x.id} to={`/tutor/speak?topic=${x.id}`} className="btn-soft mr-2">{x.icon} {x.tr}</Link>)}</section>}
    {!!compare.length && <section className="card space-y-2"><h2>{t('Gelişim karşılaştırması', 'Progress by topic')}</h2>
      {compare.map((c) => <p key={c.tp.id} className="text-sm"><b>{c.tp.tr}</b> ({when(c.from)} → {when(c.to)}): {c.a.words} → {c.b.words} {t('kelime', 'words')}, {c.a.unique} → {c.b.unique} {t('farklı', 'unique')}, {c.a.per100} → {c.b.per100} {t('hata/100', 'errors/100')}</p>)}</section>}
    {!!list.length && <Link to="/tutor/book/print" className="btn w-full">📄 {t('PDF olarak dışa aktar', 'Export as PDF')}</Link>}
    <ul className="space-y-2">{list.map((s) => <li key={s.id}><Link to={`/tutor/book/${s.id}`} className="card flex gap-3 !p-3">
      <span className="text-2xl">{topicOf(s.topic).icon}</span><span className="flex-1"><b>{topicOf(s.topic).tr}</b><span className="muted block text-sm">{when(s.ts)} · {s.kind === 'chat' ? t('sohbet', 'chat') : t('konuşma', 'speech')} · {s.fixes.length} {t('düzeltme', 'fixes')}</span></span>
    </Link></li>)}</ul>
  </Page>
}

export function Chapter() {
  const app = useApp()
  const { t, sessions } = app
  const s = sessions.find((x) => x.id === useParams().id)
  if (!s) return <Page title={t('Bölüm bulunamadı', 'Not found')} back="/tutor/book">—</Page>
  return <Page title={`${topicOf(s.topic).icon} ${topicOf(s.topic).tr}`} sub={when(s.ts)} back="/tutor/book">
    {s.audio && <Audio id={s.audio} />}
    <Report s={s} />
    <section className="card space-y-2"><h2>{t('Tekrar alıştırması', 'Review exercises')}</h2>
      {s.patternIds.map((id) => <Link key={id} to={`/lab/p/${id}?stage=recall`} className="btn-soft mr-2">{app.content.patterns.find((p) => p.id === id)?.frame}</Link>)}
      <Link to={`/tutor/speak?topic=${s.topic}`} className="btn-soft">{t('Aynı konuyu yeniden anlat', 'Talk again')}</Link></section>
    <ConfirmButton label={'🗑 ' + t('Bu konuşmayı sil', 'Delete')} onConfirm={() => void app.deleteSessions([s.id])} />
  </Page>
}

function Audio({ id }: { id: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => { void db().then((d) => d.get('media', id)).then((b) => b && setUrl(URL.createObjectURL(b))) }, [id])
  return url ? <audio controls src={url} className="w-full" /> : null
}

/** Yazdırma görünümü: tarayıcının "PDF olarak kaydet" seçeneğiyle dışa aktarılır. */
export function Print() {
  const { t, sessions } = useApp()
  return <Page title={t('Benim İngilizce Kitabım', 'My English book')} back="/tutor/book">
    <button type="button" className="btn no-print w-full" onClick={() => print()}>🖨 {t('Yazdır / PDF olarak kaydet', 'Print / save as PDF')}</button>
    <p className="muted no-print text-sm">{t('Açılan pencerede hedef olarak "PDF olarak kaydet" seç. Ses kayıtları PDF’e eklenmez.', 'Choose "Save as PDF".')}</p>
    {HOSTED && <p className="no-print text-sm text-amber-700">{t('Bu önizlemede yazdırma penceresi açılmayabilir; PDF için tam sürümü kullan.', 'Printing may be blocked in this preview.')}</p>}
    {sessions.map((s: TutorSession) => <article key={s.id} className="chapter space-y-3"><h2>{topicOf(s.topic).tr} — {when(s.ts)}</h2><Report s={s} open /></article>)}
  </Page>
}
