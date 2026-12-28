import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Page } from '../../components/ui.tsx'
import { hardItem, learned } from '../../lib/kalip.ts'
import { Loading, useKalip } from './shared.tsx'
import { mark, useLimit } from './Home.tsx'

export default function KalipSearch() {
  const { ix, error } = useKalip()
  const { t, kalip } = useApp()
  const [q, setQ] = useState('')
  const [label, setLabel] = useState('')
  const [level, setLevel] = useState('')
  const [day, setDay] = useState('')
  const [only, setOnly] = useState('')
  const limit = useLimit()
  const texts = useMemo(() => new Map(ix?.list.map((x) => [x.p.id, [x.p.pattern, x.p.meaning, ...x.p.examples.flatMap((e) => [e.english, e.turkish])].join(' \n ').toLocaleLowerCase('tr')]) ?? []), [ix])
  const labels = useMemo(() => [...new Set(ix?.list.flatMap((x) => x.labels) ?? [])], [ix])
  if (!ix) return <Loading error={error} />
  // İngilizce "I" Türkçe küçük harfe "ı" olarak döner; iki tarafı aynı kuralla çeviriyoruz
  const s = q.trim().toLocaleLowerCase('tr')
  const list = ix.list.filter((x) => {
    const i = kalip.items[x.p.id]
    return (!s || texts.get(x.p.id)!.includes(s)) && (!label || x.labels.includes(label)) && (!day || x.day === Number(day)) &&
      (!level || x.words.some((w) => ix.vocab.get(w)!.level === level)) &&
      (!only || (only === 'fav' ? !!i?.fav : only === 'hard' ? hardItem(i) : only === 'learned' ? learned(i) : !learned(i)))
  })
  const set = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); limit.reset() }
  return <Page title={t('Ara ve filtrele', 'Search')} sub={<span data-testid="result-count">{list.length} {t('başlık', 'topics')}</span>} back="/">
    <input className="input" value={q} onChange={set(setQ)} aria-label="search" placeholder={t('İngilizce veya Türkçe ara…', 'English or Turkish…')} />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <select className="input" aria-label={t('Zaman / kullanım', 'Tense')} value={label} onChange={set(setLabel)}><option value="">{t('Tüm zamanlar', 'All tenses')}</option>{labels.map((l) => <option key={l}>{l}</option>)}</select>
      <select className="input" aria-label={t('Kelime düzeyi', 'Word level')} value={level} onChange={set(setLevel)}><option value="">{t('Tüm düzeyler', 'All levels')}</option>{['A1', 'A2', 'B1', 'B2'].map((l) => <option key={l}>{l}</option>)}</select>
      <select className="input" aria-label={t('Gün', 'Day')} value={day} onChange={set(setDay)}><option value="">{t('Tüm günler', 'All days')}</option>{ix.data.days.map((d) => <option key={d.day} value={d.day}>Gün {d.day}</option>)}</select>
      <select className="input" aria-label={t('Durum', 'Status')} value={only} onChange={set(setOnly)}><option value="">{t('Hepsi', 'All')}</option><option value="fav">{t('Favoriler', 'Favourites')}</option><option value="hard">{t('Zorlandıklarım', 'Difficult')}</option><option value="learned">{t('Öğrendiklerim', 'Learned')}</option><option value="todo">{t('Öğrenmediklerim', 'Not yet')}</option></select>
    </div>
    <ul className="space-y-2">{list.slice(0, limit.n).map((x) => <li key={x.p.id}><Link to={`/kalip/p/${x.p.id}`} className="card flex items-center gap-3 !p-3">
      <span className="w-5">{mark(kalip.items[x.p.id])}</span><span className="flex-1"><b lang="en">{x.p.pattern}</b><span className="muted block text-sm">{x.p.meaning}</span></span><span className="muted text-xs">Gün {x.day}</span></Link></li>)}</ul>
    {list.length > limit.n && <button type="button" className="btn-soft w-full" onClick={limit.more}>{t('Daha fazla göster', 'More')} ({list.length - limit.n})</button>}
  </Page>
}
