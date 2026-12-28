import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Bar, Page } from '../../components/ui.tsx'
import { accuracy, avgMs, errorPatterns, patternStatus, PATTERN_STATUS, thinkSeconds } from '../../lib/lab.ts'
import { isDue, status } from '../../lib/srs.ts'
import { dateKey } from '../../lib/util.ts'
import { lastDays, levelOf } from '../Home.tsx'

export default function LabHub() {
  const { t, content, day, personal, patterns, errors } = useApp()
  const d = Math.min(30, Math.max(1, day))
  const due = [...patterns.values()].filter((x) => isDue(x)).length
  const mine = [...new Set([...errorPatterns(errors).map((x) => x.id), ...personal])].map((id) => content.patterns.find((p) => p.id === id)!).filter(Boolean)
  const card = (to: string, icon: string, title: string, sub: string) => <Link to={to} className="card flex items-center gap-3"><span className="text-3xl">{icon}</span><span><b>{title}</b><span className="muted block text-sm">{sub}</span></span></Link>
  return <Page title="Speaking Pattern Lab" sub={t('Cümle kalıpları ve konuşma laboratuvarı', 'Sentence patterns and speaking')} back="/">
    {card('/kalip', '🧪', t('Kalıp Laboratuvarı · 50 gün', 'Pattern Lab 1000'), t('1000 kalıp çalışması · 5000 çift dilli örnek cümle', '1000 pattern studies · 5000 bilingual sentences'))}
    {card(`/lab/day/${d}`, '🗓', `${t('Bugünün programı', "Today's plan")} · ${t('Gün', 'Day')} ${d}`, t('10 kalıp · 35 kelime · 150 örnek · konuşma', '10 patterns · 35 words · 150 examples'))}
    {card('/lab/library', '📚', t('Kalıp kütüphanesi', 'Pattern library'), `${content.patterns.length} ${t('kalıp', 'patterns')} · ${content.patterns.reduce((s, p) => s + p.ex.length, 0)} ${t('örnek', 'examples')}`)}
    {card('/lab/progress', '📈', t('İlerleme', 'Progress'), `${due} ${t('kalıp tekrar bekliyor', 'patterns due')}`)}
    {card('/errors', '📓', t('Kişisel hata defteri', 'Mistake notebook'), `${errors.filter((e) => !e.resolved).length} ${t('açık hata', 'open')}`)}
    {!!mine.length && <section className="card space-y-2"><h2>{t('Kişisel öğrenme listem', 'My list')}</h2>
      {mine.slice(0, 15).map((p) => <Link key={p.id} to={`/lab/p/${p.id}`} className="block"><b>{p.frame}</b> <span className="muted text-sm">{p.tr}</span></Link>)}
    </section>}
    <section className="card"><h2>{t('30 günlük program', '30-day programme')}</h2>
      <div className="mt-2 grid grid-cols-6 gap-2">{Array.from({ length: 30 }, (_, i) => i + 1).map((n) => <Link key={n} to={`/lab/day/${n}`} className={n === d ? 'btn !px-0' : 'btn-soft !px-0'}>{n}</Link>)}</div>
    </section>
  </Page>
}

export function LabLibrary() {
  const { t, content, patterns, seenEx } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [level, setLevel] = useState('')
  const cats = [...new Set(content.patterns.map((p) => p.cat))].sort((a, b) => a.localeCompare(b, 'tr'))
  const s = q.toLocaleLowerCase('tr')
  const list = content.patterns.filter((p) => (!cat || p.cat === cat) && (!level || p.level === level) && (!s || `${p.frame} ${p.tr} ${p.use}`.toLocaleLowerCase('tr').includes(s)))
  return <Page title={t('Kalıp kütüphanesi', 'Pattern library')} sub={`${list.length} ${t('kalıp', 'patterns')}`} back="/lab">
    <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Kalıp veya anlam ara…', 'Search…')} aria-label="search" />
    <div className="flex gap-2">
      <select className="input" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="category"><option value="">{t('Tüm kategoriler', 'All categories')}</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      <select className="input !w-28" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="level"><option value="">CEFR</option><option>A2</option><option>B1</option><option>B2</option></select>
    </div>
    <ul className="space-y-2">{list.map((p) => <li key={p.id}><Link to={`/lab/p/${p.id}`} className="card flex items-center gap-3 !p-3">
      <span className="chip">{p.level}</span><span className="flex-1"><b>{p.frame}</b><span className="muted block text-sm">{p.tr} · {p.cat}</span></span>
      <span className="muted text-xs">{t(...PATTERN_STATUS[patternStatus(patterns.get(p.id), seenEx.has(`${p.id}:${p.ans}`))])}</span>
    </Link></li>)}</ul>
  </Page>
}

function Bars({ title, rows, unit }: { title: string; rows: [string, number][]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return <section className="card space-y-2"><h2>{title}</h2>
    {rows.map(([label, v]) => <div key={label} className="flex items-center gap-2 text-sm"><span className="w-12">{label}</span><div className="flex-1"><Bar value={v} max={max} /></div><span className="w-16 text-right">{v} {unit}</span></div>)}
  </section>
}

export function LabProgress() {
  const { t, content, patterns, words, seenEx, results, events, errors, profile } = useApp()
  const list = [...patterns.values()]
  const statuses = list.map((x) => patternStatus(x))
  const speakingMin = (date: string) => Math.round(events.filter((e) => e.date === date && e.strand === 'output').reduce((s, e) => s + e.seconds, 0) / 60)
  const lab = results.filter((r) => r.ref)
  const ms = avgMs(results), acc = accuracy(results)
  const repeated = errors.filter((e) => (e.count ?? 1) > 1).sort((a, b) => b.count! - a.count!)
  const skill = (profile.skills.speaking + profile.skills.sentence) / 2
  const week = lastDays(7)
  const stats: [string | number, string][] = [
    [statuses.filter((s) => s === 'mastered').length, t('öğrenilen kalıp', 'mastered patterns')],
    [list.filter((x) => x.evidence.use.length + x.evidence.speaking.length > 0).length, t('aktif kullanılan kalıp', 'used actively')],
    [content.patterns.filter((p) => p.ex.some((_, i) => seenEx.has(`${p.id}:${i}`))).length, t('tanışılan kalıp', 'patterns met')],
    [seenEx.size, t('karşılaşılan örnek', 'examples met')],
    [[...words.values()].filter((w) => ['mastered', 'remembering'].includes(status(w))).length, t('öğrenilen kelime', 'words learned')],
    [list.filter((x) => isDue(x)).length, t('tekrar bekleyen kalıp', 'patterns due')],
    [ms === null ? '—' : `${(ms / 1000).toFixed(1)} sn`, t('ort. cevaba başlama süresi', 'avg. time to start')],
    [`${thinkSeconds(results)} sn`, t('hızlı cevap süresi', 'think time')],
    [acc === null ? '—' : `%${acc}`, t('dil bilgisi doğruluğu*', 'accuracy*')],
    [repeated.length, t('tekrarlanan hata', 'repeated mistakes')],
    [`${speakingMin(dateKey())} dk`, t('bugünkü konuşma çalışması', 'speaking today')],
    [lab.length < 30 ? '—' : levelOf(skill), t('tahmini CEFR**', 'estimated CEFR**')],
  ]
  return <Page title={t('Laboratuvar ilerlemesi', 'Lab progress')} back="/lab">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{stats.map(([v, l]) => <div key={l} className="card !p-3 text-center"><b className="text-2xl">{v}</b><p className="muted text-sm">{l}</p></div>)}</div>
    <p className="muted text-xs">{t('* Kendi kurduğun son 100 cümlede denetimin hata bulmama oranı; her hatayı yakalamaz.', '* Share of your last 100 sentences with no detected mistake.')} {t('** En az 30 kalıp cevabından sonra gösterilir; resmî sınav sonucu değildir.', '** Shown after 30 answers; not an exam result.')}</p>
    <Bars title={t('Haftalık: doğru kalıp cevabı', 'Week: correct answers')} unit="" rows={week.map((d) => [d.slice(5), lab.filter((r) => r.date === d && r.ok).length])} />
    <Bars title={t('Haftalık: konuşma çalışması', 'Week: speaking practice')} unit="dk" rows={week.map((d) => [d.slice(5), speakingMin(d)])} />
    {!!repeated.length && <section className="card space-y-2"><h2>{t('En çok tekrarlanan hatalar', 'Most repeated')}</h2>
      {repeated.slice(0, 5).map((e) => <p key={e.id} className="text-sm">{e.count}× “{e.answer}” → <b>{e.correct}</b></p>)}
      <Link to="/errors" className="btn-soft">{t('Hata defteri', 'Notebook')}</Link>
    </section>}
  </Page>
}
