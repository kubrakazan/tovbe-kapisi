import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/store.tsx'
import { Bar, Mic, Page, Recorder, Say } from '../components/ui.tsx'
import { LEVELS, type Content } from '../lib/content.ts'
import type { Skill } from '../lib/types.ts'
import { canonical, shuffle, textMatch } from '../lib/util.ts'
import { SKILL_LABEL, levelOf } from './Home.tsx'

type Item =
  | { skill: Skill; type: 'choice'; q: string; say?: string; opts: string[]; weight: number }
  | { skill: Skill; type: 'order'; q: string; answer: string; weight: number }
  | { skill: Skill; type: 'speak'; say: string; q: string; weight: number }

const choice = (skill: Skill, q: string, opts: string[], weight = 1, say?: string): Item => ({ skill, type: 'choice', q, opts, weight, say })

/** Kolaydan zora sorular; zor soru daha ağır puanlanır. */
function build(content: Content, days: [number, number], full: boolean): Item[] {
  const items: Item[] = []
  const inRange = <T extends { day: number }>(x: T[]) => x.filter((i) => i.day >= days[0] && i.day <= days[1])
  const words = full ? LEVELS.flatMap((l, i) => shuffle(content.words.filter((w) => w.lv === l && !w.auto)).slice(0, i < 3 ? 2 : 1).map((w) => ({ w, weight: i + 1 })))
    : shuffle(inRange(content.core)).slice(0, 10).map((w) => ({ w, weight: 1 }))
  for (const { w, weight } of words) items.push(choice('vocab', `“${w.w}” ne demek?`, [w.tr, ...shuffle(content.core.filter((x) => x.tr !== w.tr && x.pos === w.pos)).slice(0, 3).map((x) => x.tr)], weight))
  const lineSource = full ? [1, 6, 12, 18, 25].map((d, i) => ({ l: shuffle(content.podcasts.find((p) => p.day === d)!.lines)[0], weight: i + 1 }))
    : shuffle(inRange(content.scenes).flatMap((s) => s.lines.map((l) => ({ l: [l[1], l[2]] as [string, string], weight: 1 })))).slice(0, 6)
  const allTr = content.podcasts.flatMap((p) => p.lines.map((l) => l[1]))
  for (const { l, weight } of lineSource) items.push(choice('listening', 'Duyduğun cümle ne anlatıyor?', [l[1], ...shuffle(allTr.filter((x) => x !== l[1])).slice(0, 3)], weight, l[0]))
  for (const [i, d] of (full ? [2, 10, 18, 27] : [days[1]]).entries()) {
    const p = content.podcasts.find((x) => x.day === d)!
    const q = p.qs[0]
    items.push(choice('reading', `${p.lines.slice(0, 7).map((l) => l[0]).join(' ')}\n\n${q.q}`, q.opts, i + 1))
  }
  const topics = full ? shuffle(content.grammar).slice(0, 8).sort((a, b) => a.day - b.day) : shuffle(content.grammar.filter((g) => g.day <= days[1])).slice(0, 5)
  for (const [i, g] of topics.entries()) { const q = shuffle(g.quiz)[0]; items.push(choice('grammar', q.q, q.opts, full ? 1 + Math.floor(i / 2) : 1)) }
  const pats = full ? [1, 8, 16, 26].map((d) => shuffle(content.patterns.filter((p) => p.day === d))[0]) : shuffle(inRange(content.patterns)).slice(0, 5)
  for (const [i, p] of pats.entries()) { const e = shuffle(p.ex)[0]; items.push({ skill: 'sentence', type: 'order', q: e.tr, answer: e.parts.join(' ').replace(/\s+([,.?!])/g, '$1'), weight: full ? i + 1 : 1 }) }
  items.push({ skill: 'speaking', type: 'speak', q: 'Cümleyi sesli oku', say: 'I would like to improve my English.', weight: 1 })
  items.push({ skill: 'speaking', type: 'speak', q: 'Cümleyi sesli oku', say: 'Our findings suggest that teachers need more training on artificial intelligence.', weight: 2 })
  return items
}

function Runner({ items, onDone }: { items: Item[]; onDone: (scores: Partial<Record<Skill, number>>) => void }) {
  const [i, setI] = useState(0)
  const [points, setPoints] = useState<Partial<Record<Skill, [number, number]>>>({})
  const item = items[i]
  const answer = (value: number) => {
    const p = { ...points }
    const [a, b] = p[item.skill] ?? [0, 0]
    p[item.skill] = [a + value * item.weight, b + item.weight]
    setPoints(p)
    if (i + 1 < items.length) setI(i + 1)
    else onDone(Object.fromEntries(Object.entries(p).map(([k, [x, y]]) => [k, Math.round(10 + (x / y) * 80)])))
  }
  return <div className="space-y-3">
    <Bar value={i} max={items.length} />
    <Question key={i} item={item} onAnswer={answer} />
  </div>
}

function Question({ item, onAnswer }: { item: Item; onAnswer: (v: number) => void }) {
  const { t } = useApp()
  const opts = useMemo(() => (item.type === 'choice' ? shuffle(item.opts) : []), [item])
  const tokens = useMemo(() => (item.type === 'order' ? shuffle(item.answer.split(' ').map((w, k) => ({ w, k }))) : []), [item])
  const [picked, setPicked] = useState<number[]>([])
  return <div className="card space-y-3">
    <p className="chip">{t(SKILL_LABEL[item.skill][0], SKILL_LABEL[item.skill][1])}</p>
    {item.type !== 'order' && item.type === 'choice' && item.say && <Say text={item.say} label={t('Dinle', 'Play')} className="btn" />}
    <p className="text-lg whitespace-pre-line">{item.q}</p>
    {item.type === 'choice' && <>
      {opts.map((o) => <button key={o} type="button" className="opt" data-correct={import.meta.env.DEV ? o === item.opts[0] : undefined} onClick={() => onAnswer(o === item.opts[0] ? 1 : 0)}>{o}</button>)}
      <button type="button" className="btn-soft" onClick={() => onAnswer(0)}>{t('Bilmiyorum', "I don't know")}</button>
    </>}
    {item.type === 'order' && <>
      <div className="min-h-12 rounded-2xl border-2 border-dashed border-slate-300 p-2">{picked.map((k) => <button key={k} type="button" className="btn-soft m-1" onClick={() => setPicked(picked.filter((x) => x !== k))}>{tokens.find((x) => x.k === k)!.w}</button>)}</div>
      <div>{tokens.filter((x) => !picked.includes(x.k)).map((x) => <button key={x.k} type="button" className="btn-soft m-1" onClick={() => setPicked([...picked, x.k])}>{x.w}</button>)}</div>
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={picked.length !== tokens.length} onClick={() => onAnswer(canonical(picked.map((k) => tokens.find((x) => x.k === k)!.w).join(' ')) === canonical(item.answer) ? 1 : 0)}>{t('Gönder', 'Submit')}</button>
        <button type="button" className="btn-soft" onClick={() => onAnswer(0)}>{t('Bilmiyorum', "I don't know")}</button>
      </div>
    </>}
    {item.type === 'speak' && <>
      <p className="text-2xl font-semibold">{item.say}</p>
      <Say text={item.say} label={t('Örnek', 'Model')} />
      <Mic onResult={(x) => onAnswer(textMatch(x, item.say))} />
      <Recorder />
      <p className="muted text-sm">{t('Mikrofon tanıma yoksa kendini değerlendir (telaffuz puanı değildir):', 'Or rate yourself:')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-soft" onClick={() => onAnswer(0.9)}>{t('Rahat okudum', 'Easily')}</button>
        <button type="button" className="btn-soft" onClick={() => onAnswer(0.5)}>{t('Zorlandım', 'With difficulty')}</button>
        <button type="button" className="btn-soft" onClick={() => onAnswer(0.1)}>{t('Okuyamadım', 'Could not')}</button>
      </div>
    </>}
  </div>
}

const Scores = ({ s }: { s: Partial<Record<Skill, number>> }) => {
  const { t } = useApp()
  return <div className="card space-y-2">{(Object.keys(s) as Skill[]).map((k) => <div key={k}>
    <div className="flex justify-between"><span>{t(SKILL_LABEL[k][0], SKILL_LABEL[k][1])}</span><b>{levelOf(s[k]!)} · {s[k]}</b></div><Bar value={s[k]!} />
  </div>)}</div>
}

export function Placement() {
  const app = useApp()
  const { t } = app
  const nav = useNavigate()
  const [stage, setStage] = useState<'intro' | 'test' | 'result'>('intro')
  const [items, setItems] = useState<Item[]>([])
  const [scores, setScores] = useState<Partial<Record<Skill, number>>>({})
  const [time, setTime] = useState(app.settings.reminderTime)
  return <Page title={t('Seviye belirleme', 'Placement test')} back="/">
    {stage === 'intro' && <div className="card space-y-3">
      <p>{t('6 beceri ayrı ayrı ölçülür: kelime, dinleme, okuma, dil bilgisi, cümle kurma, konuşma. Bilmiyorsan “Bilmiyorum” de.', 'Six skills are measured separately.')}</p>
      <label className="block">{t('Günlük çalışma saatin', 'Daily study time')} (Europe/Istanbul)<input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      <button type="button" className="btn" onClick={async () => { await app.setSettings({ reminderTime: time, onboarded: true }); setItems(build(app.content, [1, 30], true)); setStage('test') }}>{t('Teste başla', 'Start')}</button>
    </div>}
    {stage === 'test' && <Runner items={items} onDone={async (s) => {
      setScores(s); setStage('result')
      await app.setProfile({ skills: { ...app.profile.skills, ...s }, placedAt: new Date().toISOString(), startDate: app.profile.placedAt ? app.profile.startDate : app.today })
    }} />}
    {stage === 'result' && <>
      <Scores s={scores} />
      <p className="muted text-sm">{t('Bu kısa test yaklaşık bir tahmin verir; uygulama kullandıkça güncellenir.', 'A rough estimate that updates as you study.')}</p>
      <button type="button" className="btn w-full" onClick={() => nav('/')}>{t('Programa başla', 'Start learning')}</button>
      <Link to="/levels" className="btn-soft w-full">{t('Seviye paketlerine bak', 'See level packs')}</Link>
    </>}
  </Page>
}

export function Assessment() {
  const app = useApp()
  const { t, day, profile } = app
  const [run, setRun] = useState<{ day: number; items: Item[] } | null>(null)
  const [scores, setScores] = useState<Partial<Record<Skill, number>> | null>(null)
  const next = [7, 14, 21, 30].find((d) => d >= day) ?? 30
  return <Page title={t('Değerlendirme', 'Assessment')} sub={t('7, 14, 21 ve 30. günlerde kapsamlı değerlendirme.', 'Full assessments on days 7, 14, 21 and 30.')} back="/">
    {!run && <>
      <div className="grid grid-cols-2 gap-2">{[7, 14, 21, 30].map((d) => <button key={d} type="button" className={d === next ? 'btn' : 'btn-soft'}
        onClick={() => setRun({ day: d, items: build(app.content, [d === 30 ? 1 : d - 6, d], false) })}>{d}. {t('gün', 'day')}</button>)}</div>
      <p className="muted text-sm">{t('Bugün', 'Today')}: {day}. {[7, 14, 21, 30].includes(day) ? t('Bugün değerlendirme günü!', 'Assessment day!') : t('Gün sonu kısa kontrol için aşağıyı kullan.', 'For a daily check use below.')}</p>
      <button type="button" className="btn-green w-full" onClick={() => app.markDone(app.today, 'assessment')}>✓ {t('Gün sonu: bugünü değerlendirdim', 'Close the day')}</button>
      {profile.assessments.map((a, i) => <div key={i}><h2>{a.day}. {t('gün', 'day')} · {a.date}</h2><Scores s={a.scores} /></div>)}
    </>}
    {run && !scores && <Runner items={run.items} onDone={async (s) => {
      setScores(s)
      const skills = { ...app.profile.skills }
      for (const k of Object.keys(s) as Skill[]) skills[k] = Math.round(skills[k] * 0.6 + s[k]! * 0.4)
      await app.setProfile({ skills, assessments: [...app.profile.assessments, { day: run.day, date: app.today, scores: s }] })
      await app.markDone(app.today, 'assessment')
    }} />}
    {scores && <><Scores s={scores} /><Link to="/" className="btn w-full">{t('Ana sayfa', 'Home')}</Link></>}
  </Page>
}
