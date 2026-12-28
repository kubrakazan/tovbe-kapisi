import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Bar, Page } from '../../components/ui.tsx'
import { counts, hardItem, kDue, kalipDay, learned, met, practiced, type KItem } from '../../lib/kalip.ts'
import { Loading, useKalip } from './shared.tsx'

export const mark = (i?: KItem) => (learned(i) ? '✓' : practiced(i) ? '◐' : met(i) ? '•' : '○')

export default function KalipHome() {
  const { ix, error } = useKalip()
  const { t, kalip } = useApp()
  const [params, setParams] = useSearchParams()
  if (!ix) return <Loading error={error} />
  const today = kalipDay(kalip)
  const day = Math.min(50, Math.max(1, Number(params.get('g')) || today))
  const sections = ix.data.days[day - 1].sections
  const ids = sections.flatMap((s) => s.patterns.map((p) => p.id))
  const done = ids.filter((id) => learned(kalip.items[id])).length
  const due = kDue(kalip), c = counts(ix, kalip)
  const next = ids.find((id) => !learned(kalip.items[id])) ?? ids[0]
  const prevDue = day > 1 ? due.filter((id) => ix.byId.get(id)?.day === day - 1).length : 0
  return <Page title={t('Kalıp Laboratuvarı', 'Pattern Lab 1000')} sub={t('50 gün · 1000 kalıp çalışması · 5000 örnek cümle', '50 days · 1000 pattern studies · 5000 sentences')} back="/lab">
    <section className="card space-y-3">
      <h2>{t('Gün', 'Day')} {day}{day === today && ` · ${t('bugün', 'today')}`}</h2>
      <Bar value={done} max={20} />
      <p className="muted text-sm">{done}/20 {t('başlık öğrenildi', 'learned')}. {t('Ölçüt: en az bir başarılı aktif hatırlama ve kendi kurduğun en az bir cümle. Yalnızca bakmak sayılmaz.', 'Criterion: one successful recall and one sentence of your own.')}</p>
      <div className="flex flex-wrap gap-2">
        <Link to={`/kalip/p/${next}`} className="btn">▶ {t('Çalışmaya devam et', 'Continue')}</Link>
        <Link to="/kalip/review" className="btn-soft">🔁 {t('Tekrar', 'Review')} ({due.length})</Link>
        <Link to={`/kalip/day/${day}/end`} className="btn-soft">🌙 {t('Gün sonu', 'End of day')}{kalip.evals[day] ? ' ✓' : ''}</Link>
        <Link to="/kalip/search" className="btn-soft">🔎 {t('Ara ve filtrele', 'Search')}</Link>
      </div>
      {!!prevDue && <p className="text-sm">{t(`Dünden ${prevDue} başlık tekrar bekliyor.`, `${prevDue} topics from yesterday are due.`)}</p>}
    </section>
    {sections.map((s) => <section key={s.section} className="card space-y-1">
      <h2>{t('Bölüm', 'Section')} {s.section}</h2>
      {s.patterns.map((p) => <Link key={p.id} to={`/kalip/p/${p.id}`} className="flex items-center gap-2 rounded-xl p-2 hover:bg-sky-soft dark:hover:bg-slate-800">
        <span aria-label={learned(kalip.items[p.id]) ? 'öğrenildi' : practiced(kalip.items[p.id]) ? 'çalışıldı' : met(kalip.items[p.id]) ? 'görüldü' : 'yeni'} className="w-5 text-center">{mark(kalip.items[p.id])}</span>
        <span className="flex-1"><b lang="en">{p.pattern}</b><span className="muted block text-sm">{p.meaning}</span></span>
        {hardItem(kalip.items[p.id]) && <span className="chip !bg-amber-200 !text-amber-950">{t('zor', 'hard')}</span>}
      </Link>)}
    </section>)}
    <section className="card"><h2>{t('Günler', 'Days')}</h2>
      <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-10">{ix.data.days.map((d) => {
        const all = d.sections.every((s) => s.patterns.every((p) => learned(kalip.items[p.id])))
        return <button key={d.day} type="button" aria-current={d.day === day} className={d.day === day ? 'btn !px-0' : 'btn-soft !px-0'} onClick={() => { setParams({ g: String(d.day) }); scrollTo(0, 0) }}>{d.day}{all ? '✓' : ''}</button>
      })}</div>
    </section>
    <section className="card space-y-2" data-testid="kalip-stats"><h2>{t('Toplam ilerleme', 'Totals')}</h2>
      <table className="w-full text-sm"><thead><tr><th className="text-left"></th><th>{t('Kalıp', 'Patterns')} / 1000</th><th>{t('Eşsiz kelime', 'Unique words')} / {ix.data.vocabulary.length}</th></tr></thead>
        <tbody className="text-center">{([['Karşılaştığım', c.met], ['Çalıştığım', c.practiced], ['Öğrendiğim', c.learned]] as const).map(([label, v]) =>
          <tr key={label}><th className="py-1 text-left">{label}</th><td>{v.patterns}</td><td>{v.words.size}</td></tr>)}</tbody></table>
      <p className="muted text-xs">{t('170 temel yapı × 5 biçim + 150 sabit ifade = 1000 çalışma başlığı; 1000 ayrı gramer yapısı değildir. Kelime düzeyleri (A1–B2) yaklaşıktır.', '170 base structures × 5 forms + 150 fixed expressions. Word levels are approximate.')}</p>
    </section>
  </Page>
}

export function useLimit(step = 50) {
  const [n, setN] = useState(step)
  return { n, more: () => setN((x) => x + step), reset: () => setN(step) }
}
