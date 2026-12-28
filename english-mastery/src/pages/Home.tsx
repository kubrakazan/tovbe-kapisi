import { Link } from 'react-router-dom'
import { useApp } from '../lib/store.tsx'
import { plan, strandMinutes, weakestStrand, STRAND_LABEL, STRAND_LINK } from '../lib/planner.ts'
import { status } from '../lib/srs.ts'
import { Bar, Page, Tabs } from '../components/ui.tsx'
import type { Strand, StudyMode } from '../lib/types.ts'
import { dateKey } from '../lib/util.ts'

export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => dateKey(new Date(Date.now() - (n - 1 - i) * 86_400_000)))
export const addDays = (start: string, n: number) => dateKey(new Date(Date.parse(start + 'T12:00:00') + n * 86_400_000))

export default function Home() {
  const app = useApp()
  const { t, day, settings, profile, content, today, days } = app
  const blocks = plan(settings.mode, day)
  const done = days[today] ?? {}
  const events = app.events.filter((e) => e.date === today)
  const minutes = events.reduce((s, e) => s + e.seconds, 0) / 60
  const goal = blocks.reduce((s, b) => s + b.minutes, 0)
  const all = [...app.words.values()]
  const week = lastDays(7)
  const strands = strandMinutes(app.events.filter((e) => week.includes(e.date)))
  const total = Object.values(strands).reduce((s, v) => s + v, 0)
  const weak = weakestStrand(strands)
  const listen = app.results.filter((r) => r.skill === 'listening').slice(-50)
  const speakMin = app.events.filter((e) => e.module === 'coach' || e.module === 'shadowing').reduce((s, e) => s + e.seconds, 0) / 60
  const perDay = week.map((d) => ({ d, m: app.events.filter((e) => e.date === d).reduce((s, e) => s + e.seconds, 0) / 60 }))
  const max = Math.max(30, ...perDay.map((x) => x.m))
  const full = (date: string) => plan(settings.mode, 1).every((b) => days[date]?.[b.id])
  const next = blocks.find((b) => !done[b.id])

  const stats: [string, string | number][] = [
    [t('Karşılaşılan kelime', 'Words met'), all.filter((p) => p.seen > 0).length],
    [t('Kalıcı öğrenilen', 'Mastered'), all.filter((p) => status(p) === 'mastered').length],
    [t('Tekrar bekleyen', 'Due for review'), app.due.length],
    [t('Öğrenilen kalıp', 'Patterns learned'), [...app.patterns.values()].filter((p) => p.correct >= 2).length],
    [t('Dinleme başarısı', 'Listening accuracy'), listen.length ? `%${Math.round((100 * listen.filter((r) => r.ok).length) / listen.length)}` : '—'],
    [t('Konuşma süresi', 'Speaking time'), `${Math.round(speakMin)} dk`],
    [t('Tamamlanan ders', 'Lessons completed'), Object.keys(days).filter((k) => /^\d{4}-/.test(k) && full(k)).length],
    [t('Açık hata', 'Open mistakes'), app.errors.filter((e) => !e.resolved).length],
  ]

  return (
    <Page title="English Mastery" sub={`${t('Gün', 'Day')} ${day}/30 · ${content.themes[day]?.[settings.uiLang] ?? ''}`}>
      {!profile.placedAt && <Link to="/placement" className="card block !bg-mint dark:!bg-emerald-950">
        <b>{t('Önce seviyeni belirleyelim (yaklaşık 10 dk)', 'Take the placement test (about 10 min)')} →</b>
      </Link>}

      <section className="card space-y-3">
        <div className="flex items-center justify-between"><h2>{t('Bugünün dersi', "Today's lesson")}</h2><span className="muted">{Math.round(minutes)} / {goal} dk</span></div>
        <Bar value={minutes} max={goal} />
        <Tabs<StudyMode> value={settings.mode} onChange={(mode) => app.setSettings({ mode })}
          tabs={[['intense', t('Yoğun 120', 'Intensive 120')], ['standard', t('Standart 90', 'Standard 90')], ['quick', t('Kısa ~30', 'Quick ~30')]]} />
        <ol className="space-y-2">
          {blocks.map((b) => <li key={b.id}>
            <Link to={b.path} className={`flex items-center gap-3 rounded-2xl p-3 ${done[b.id] ? 'bg-mint dark:bg-emerald-950' : next?.id === b.id ? 'bg-sky-soft dark:bg-slate-800' : 'bg-slate-50 dark:bg-slate-800/50'}`}>
              <span aria-hidden>{done[b.id] ? '✓' : '○'}</span>
              <span className="flex-1 font-medium">{t(b.tr, b.en)}{b.id === 'words' && ` (${app.target.n})`}</span>
              <span className="muted text-sm">{b.minutes} dk</span>
            </Link>
          </li>)}
        </ol>
        <p className="muted text-sm">{app.target.reason}</p>
        {next && <Link to={next.path} className="btn w-full">{t('Devam et', 'Continue')}: {t(next.tr, next.en)}</Link>}
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, v]) => <div key={label} className="card !p-3 text-center"><div className="text-2xl font-bold">{v}</div><div className="muted text-sm">{label}</div></div>)}
      </section>
      <Link to="/kalip" className="btn-soft w-full">🧪 {t('Kalıp Laboratuvarı (50 gün)', 'Pattern Lab 1000')}</Link>
      <Link to="/errors" className="btn-soft w-full">📓 {t('Hata defterim', 'My mistake notebook')}</Link>

      <section className="card space-y-3">
        <h2>{t('30 günlük takvim', '30-day calendar')}</h2>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {Array.from({ length: 30 }, (_, i) => {
            const date = addDays(profile.startDate, i)
            const some = app.events.some((e) => e.date === date)
            return <div key={i} title={date} className={`rounded-xl py-2 text-center text-sm ${full(date) ? 'bg-leaf text-white' : some ? 'bg-mint dark:bg-emerald-900' : 'bg-slate-100 dark:bg-slate-800'} ${i + 1 === day ? 'ring-2 ring-brand' : ''}`}>
              {i + 1}{[7, 14, 21, 30].includes(i + 1) && '★'}
            </div>
          })}
        </div>
      </section>

      <section className="card space-y-3">
        <h2>{t('Haftalık gelişim', 'This week')}</h2>
        <div className="flex h-32 items-end gap-2">
          {perDay.map((x) => <div key={x.d} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs">{Math.round(x.m)}</span>
            <div className="w-full rounded-t-lg bg-brand" style={{ height: `${(x.m / max) * 90}px` }} />
            <span className="muted text-[11px]">{x.d.slice(8)}/{x.d.slice(5, 7)}</span>
          </div>)}
        </div>
        <h3 className="font-semibold">{t('Four Strands: bu haftaki gerçek süre (hedef %25)', 'Four Strands: actual time this week (target 25%)')}</h3>
        {(Object.keys(strands) as Strand[]).map((s) => <div key={s}>
          <div className="flex justify-between text-sm"><span>{t(...STRAND_LABEL[s])}</span><span>{Math.round(strands[s])} dk · %{total ? Math.round((100 * strands[s]) / total) : 0}</span></div>
          <Bar value={strands[s]} max={total || 1} />
        </div>)}
        {weak && <p className="rounded-2xl bg-amber-50 p-3 text-sm dark:bg-amber-950">
          ⚖️ {t(`Denge: "${STRAND_LABEL[weak.strand][0]}" geride (%${Math.round(weak.share * 100)}). Bugün buna ek zaman ayırın.`, `Balance: "${STRAND_LABEL[weak.strand][1]}" is behind.`)} <Link className="underline" to={STRAND_LINK[weak.strand]}>{t('Şimdi çalış', 'Practise now')}</Link>
        </p>}
      </section>

      <section className="card space-y-2">
        <h2>{t('Beceri profili', 'Skill profile')}</h2>
        {Object.entries(profile.skills).map(([k, v]) => <div key={k}>
          <div className="flex justify-between text-sm"><span>{t(SKILL_LABEL[k as keyof typeof SKILL_LABEL][0], SKILL_LABEL[k as keyof typeof SKILL_LABEL][1])}</span><span>{levelOf(v)} · {Math.round(v)}</span></div>
          <Bar value={v} />
        </div>)}
        <p className="muted text-xs">{t('Uygulama içi tahmindir; resmî CEFR sınavı değildir.', 'In-app estimate, not an official CEFR result.')}</p>
      </section>
      <p className="muted text-center text-xs">{t('Programda binlerce kelime var; hepsinin bir ayda kalıcı öğrenilmesi beklenmez. Tekrarlar 30. günden sonra da sürer.', 'Not every word will be mastered within one month; reviews continue after day 30.')}</p>
    </Page>
  )
}

export const SKILL_LABEL = {
  vocab: ['Kelime bilgisi', 'Vocabulary'], listening: ['Dinleme', 'Listening'], reading: ['Okuma', 'Reading'],
  grammar: ['Dil bilgisi', 'Grammar'], sentence: ['Cümle kurma', 'Sentence building'], speaking: ['Konuşma', 'Speaking'],
} as const satisfies Record<string, readonly [string, string]>
export const levelOf = (v: number) => (v < 30 ? 'A1' : v < 50 ? 'A2' : v < 70 ? 'B1' : v < 85 ? 'B2' : 'C1')
