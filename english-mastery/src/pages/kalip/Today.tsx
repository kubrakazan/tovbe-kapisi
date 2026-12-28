import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { counts, kDue, kalipDay, learned } from '../../lib/kalip.ts'
import { Loading, useKalip } from './shared.tsx'

// her bölümün kendi rengi: derste de aynı renk kullanılır
export const HUES = ['from-sky-500 to-blue-600', 'from-emerald-500 to-teal-600', 'from-amber-500 to-orange-600', 'from-violet-500 to-purple-600', 'from-rose-500 to-pink-600']

export default function Today() {
  const { ix, error } = useKalip()
  const { t, kalip } = useApp()
  const [params, setParams] = useSearchParams()
  if (!ix) return <Loading error={error} />
  const today = kalipDay(kalip)
  const day = Math.min(50, Math.max(1, Number(params.get('g')) || today))
  const sections = ix.data.days[day - 1].sections
  const lessonOf = (s: (typeof sections)[number]) => kalip.lessons?.[`${day}-${s.section}`]
  const isDone = (s: (typeof sections)[number]) => !!lessonOf(s)?.done
  const label = (s: (typeof sections)[number]) => {
    const l = lessonOf(s)
    if (l && l.step < 3 && (l.step || l.n)) return `▶ ${t('Devam', 'Resume')}: ${[`${t('Kalıp', 'Pattern')} ${l.n + 1}/4`, `${t('Soru', 'Question')} ${l.n + 1}/12`, `${t('Cümle', 'Sentence')} ${l.n + 1}/4`][l.step]}`
    if (l?.done) return `✓ ${t('Tamam', 'Done')} · ${l.score}/12`
    return s === next ? `▶ ${t('Başla', 'Start')}` : t('Aç', 'Open')
  }
  const done = sections.filter(isDone).length
  const next = sections.find((s) => !isDone(s))
  const due = kDue(kalip).length, c = counts(ix, kalip)
  const go = (n: number) => { setParams({ g: String(n) }); scrollTo(0, 0) }
  return <div className="mx-auto max-w-3xl space-y-4 px-4 pt-4 pb-28">
    <header className="rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-500 p-5 text-white">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="h-11 w-11 cursor-pointer rounded-full bg-white/20 text-2xl disabled:opacity-30" disabled={day === 1} onClick={() => go(day - 1)} aria-label={t('Önceki gün', 'Previous day')}>‹</button>
        <h1 className="text-center">{t('Gün', 'Day')} {day} / 50{day === today && <span className="block text-sm font-normal">{t('Bugünün dersi', "Today's lesson")}</span>}</h1>
        <button type="button" className="h-11 w-11 cursor-pointer rounded-full bg-white/20 text-2xl disabled:opacity-30" disabled={day === 50} onClick={() => go(day + 1)} aria-label={t('Sonraki gün', 'Next day')}>›</button>
      </div>
      <div className="mt-3 flex justify-center gap-2" role="img" aria-label={`${done}/5 ${t('bölüm tamam', 'sections done')}`}>{sections.map((s) => <span key={s.section} className={`h-3 flex-1 rounded-full ${isDone(s) ? 'bg-yellow-300' : 'bg-white/30'}`} />)}</div>
      <p className="mt-2 text-center">{done}/5 {t('bölüm tamamlandı', 'sections done')}</p>
    </header>
    <p className="text-center">{t('Her bölüm 4 kalıp: 👂 dinle ve oku → ✅ test ol → ✍️ kendi cümleni kur.', 'Each section: listen and read → test → your own sentence.')}</p>
    {sections.map((s, i) => <Link key={s.section} to={`/ders/${day}/${s.section}`} data-testid="section" className={`block rounded-3xl bg-gradient-to-br ${HUES[i]} p-5 text-white shadow-md transition hover:brightness-110`}>
      <div className="flex items-center justify-between"><h2>{t('Bölüm', 'Section')} {s.section}</h2>
        <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-slate-900">{label(s)}</span></div>
      <ul className="mt-2 space-y-1">{s.patterns.map((p) => <li key={p.id} className="flex gap-2"><span>{learned(kalip.items[p.id]) ? '✓' : '•'}</span><span><b lang="en">{p.pattern}</b> <span className="opacity-90">— {p.meaning}</span></span></li>)}</ul>
    </Link>)}
    {!!due && <Link to="/kalip/review" className="btn w-full !bg-fuchsia-600">🔁 {t(`${due} kalıp tekrar bekliyor`, `${due} patterns to review`)}</Link>}
    <div className="grid grid-cols-3 gap-2 text-center" data-testid="kalip-stats">
      {([[t('Gördüğüm', 'Met'), c.met.patterns, 'bg-sky-100 dark:bg-sky-950'], [t('Çalıştığım', 'Practised'), c.practiced.patterns, 'bg-amber-100 dark:bg-amber-950'], [t('Öğrendiğim', 'Learned'), c.learned.patterns, 'bg-emerald-100 dark:bg-emerald-950']] as const).map(([l, v, bg]) =>
        <div key={l} className={`rounded-2xl p-3 ${bg}`}><b className="text-2xl">{v}</b><p className="text-sm">{l}</p></div>)}
    </div>
  </div>
}
