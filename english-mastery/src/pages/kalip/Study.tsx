import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Mic, Page, Recorder, Tabs, Form as FormBox } from '../../components/ui.tsx'
import { api } from '../../lib/api.ts'
import { checkGrammar } from '../../lib/check.ts'
import { shuffle } from '../../lib/util.ts'
import { cloze, emptyItem, gradeItem, isNegative, isQuestion, learned, personOf, sameAnswer, usesAnchor, type Entry, type Form, type KExample } from '../../lib/kalip.ts'
import { Legend, Loading, NoVoice, Rate, Segments, useKalip, Voice } from './shared.tsx'
import { mark } from './Home.tsx'

type Tab = 'learn' | 'recall' | 'change' | 'talk'

export default function KalipStudy() {
  const { ix, error } = useKalip()
  const { id = '' } = useParams()
  if (!ix) return <Loading error={error} />
  const x = ix.byId.get(id)
  if (!x) return <Loading error="Kalıp bulunamadı." />
  return <Study key={id} x={x} />
}

function Study({ x }: { x: Entry }) {
  const { ix } = useKalip()
  const app = useApp()
  const { t, kalip, updateKalipItem } = app
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('learn')
  const [showTr, setShowTr] = useState(true)
  useStudyTimer(tab === 'talk' ? 'output' : 'language', 'kalip')
  const item = kalip.items[x.p.id]
  // yalnız görüntülemek "karşılaştım" sayılır, "öğrendim" değil
  useEffect(() => { if (!item?.seen) void updateKalipItem(x.p.id, (i) => ({ ...i, seen: i.seen ?? app.today })) }, [])
  if (!ix) return null
  const at = ix.list.findIndex((e) => e.p.id === x.p.id)
  const section = ix.data.days[x.day - 1].sections[x.section - 1]
  const related = (ix.groups.get([...ix.groups].find(([, v]) => v.includes(x.p.id))![0]) ?? []).filter((i) => i !== x.p.id)
  return <Page title={<span lang="en">{x.p.pattern}</span>} sub={`${t('Gün', 'Day')} ${x.day} · ${t('Bölüm', 'Section')} ${x.section} · ${(at % 4) + 1}/4`} back={app.settings.focus ? `/?g=${x.day}` : `/kalip?g=${x.day}`}>
    <Tabs<Tab> value={tab} onChange={setTab} tabs={[['learn', t('Öğren', 'Learn')], ['recall', t('Hatırla', 'Recall')], ['change', t('Dönüştür', 'Forms')], ['talk', t('Konuş', 'Speak')]]} />
    {tab === 'learn' && <>
      <section className="card space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-2xl font-bold text-blue-700 dark:text-blue-300" lang="en">{x.p.pattern}</p>
          <button type="button" className="btn-soft" aria-pressed={!!item?.fav} aria-label={t('Favori', 'Favourite')} onClick={() => updateKalipItem(x.p.id, (i) => ({ ...i, fav: !i.fav }))}>{item?.fav ? '★' : '☆'}</button>
        </div>
        {showTr && <><p className="text-xl">{x.p.meaning}</p><p className="muted">{x.p.usage}</p></>}
        <button type="button" className="btn-soft" onClick={() => setShowTr(!showTr)}>{showTr ? t('Türkçeyi gizle', 'Hide Turkish') : t('Türkçeyi göster', 'Show Turkish')}</button>
      </section>
      <NoVoice />
      <Legend />
      <ol className="space-y-2">{x.p.examples.map((e) => <li key={e.id} className="card space-y-1 !p-4">
        <p className="text-lg"><Segments e={e} /></p>
        {showTr && <p className="muted">{e.turkish}</p>}
        <div className="flex items-center justify-between gap-2"><span className="chip">{e.usageLabel}</span><Voice text={e.english} /></div>
      </li>)}</ol>
      <details className="card"><summary className="cursor-pointer font-semibold">{t('Bu bölümün kelimeleri', 'Section words')} ({section.vocabulary.length})</summary>
        <ul className="grid gap-1 pt-2 text-sm sm:grid-cols-2">{section.vocabulary.map((v) => <li key={v.word}><b lang="en">{v.word}</b> <span className="chip">{v.level}</span> {v.meaning}</li>)}</ul></details>
      {!!related.length && <details className="card"><summary className="cursor-pointer font-semibold">{t('Benzer kalıplar', 'Related')} ({related.length})</summary>
        <ul className="space-y-1 pt-2">{related.map((i) => <li key={i}><Link to={`/kalip/p/${i}`} className="block"><b lang="en">{ix.byId.get(i)!.p.pattern}</b> <span className="muted text-sm">{ix.byId.get(i)!.p.meaning}</span></Link></li>)}</ul></details>}
    </>}
    {tab === 'recall' && <Recall x={x} />}
    {tab === 'change' && <Change x={x} />}
    {tab === 'talk' && <Talk x={x} />}
    <p className="text-center text-sm" data-testid="kalip-status">{mark(item)} {learned(item) ? t('Öğrenildi', 'Learned') : t(`Öğrenildi sayılması için: ${item?.recalls ? '✓' : '○'} aktif hatırlama · ${item?.made ? '✓' : '○'} kendi cümlen`, 'Needs recall and your own sentence')}</p>
    <div className="flex justify-between gap-2">
      <button type="button" className="btn-soft" disabled={at === 0} onClick={() => nav(`/kalip/p/${ix.list[at - 1].p.id}`)}>‹ {t('Önceki', 'Previous')}</button>
      <button type="button" className="btn" disabled={at === ix.list.length - 1} onClick={() => nav(`/kalip/p/${ix.list[at + 1].p.id}`)}>{t('Sonraki', 'Next')} ›</button>
    </div>
  </Page>
}

type Kind = 'say' | 'cloze' | 'order'
function Recall({ x }: { x: Entry }) {
  const { t } = useApp()
  const [kind, setKind] = useState<Kind>('say')
  const [i, setI] = useState(0)
  const e = x.p.examples[i]
  return <section className="card space-y-3">
    <Tabs<Kind> value={kind} onChange={setKind} tabs={[['say', t('Türkçeden söyle', 'From Turkish')], ['cloze', t('Boşluk doldur', 'Gap fill')], ['order', t('Sırala', 'Order')]]} />
    <div className="flex gap-1" role="group" aria-label={t('Örnek seç', 'Pick example')}>{x.p.examples.map((_, k) =>
      <button key={k} type="button" aria-pressed={k === i} className={k === i ? 'btn !px-4' : 'btn-soft !px-4'} onClick={() => setI(k)}>{k + 1}</button>)}</div>
    <Exercise key={`${e.id}:${kind}`} x={x} e={e} kind={kind} />
  </section>
}

function Exercise({ x, e, kind }: { x: Entry; e: KExample; kind: Kind }) {
  const app = useApp()
  const { t, updateKalipItem } = app
  const gap = useMemo(() => cloze(e), [e])
  const tokens = useMemo(() => {
    const words = e.english.split(' ').map((w, k) => ({ w, k }))
    let out = shuffle(words)
    if (words.length > 1 && out.every((o, k) => o.k === k)) out = [...out.slice(1), out[0]]
    return out
  }, [e])
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [res, setRes] = useState<boolean | null>(null)
  const [shown, setShown] = useState(false)
  const answer = kind === 'order' ? picked.map((k) => tokens.find((o) => o.k === k)!.w).join(' ') : text
  const check = async () => {
    const ok = kind === 'cloze' ? sameAnswer(text, gap.answer) || sameAnswer(gap.before + text + gap.after, e.english) : sameAnswer(answer, e.english)
    setRes(ok); setShown(true)
    await app.result('sentence', ok, false)
    // doğru cevap "İyi", yanlış cevap "Tekrar et" sayılır; aşağıdaki seçimle düzeltilebilir
    await updateKalipItem(x.p.id, (i) => gradeItem(i, ok ? 'good' : 'again'))
    if (!ok) await app.addError({ module: 'kalip', kind: 'pattern', prompt: e.turkish, answer, correct: e.english, note: x.p.usage, ref: x.p.id })
  }
  return <FormBox className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); if (answer.trim()) void check() }}>
    <p className="text-lg">{e.turkish} <span className="chip">{e.usageLabel}</span></p>
    {kind === 'cloze' && <p className="text-lg" lang="en" data-testid="cloze">{gap.before}<span className="mx-1 inline-block min-w-16 border-b-2 border-brand">&nbsp;</span>{gap.after}</p>}
    {kind === 'order' ? <>
      <div className="flex min-h-14 flex-wrap gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-2" aria-label="sentence" lang="en">{picked.map((k) =>
        <button key={k} type="button" className="btn" onClick={() => { setPicked(picked.filter((p) => p !== k)); setRes(null) }}>{tokens.find((o) => o.k === k)!.w}</button>)}</div>
      <div className="flex flex-wrap gap-2" data-testid="tokens" lang="en">{tokens.filter((o) => !picked.includes(o.k)).map((o) =>
        <button key={o.k} type="button" className="btn-soft" onClick={() => { setPicked([...picked, o.k]); setRes(null) }}>{o.w}</button>)}</div>
    </> : <input className="input" value={text} onChange={(v) => { setText(v.target.value); setRes(null) }} aria-label="recall" autoComplete="off" placeholder={kind === 'cloze' ? t('Eksik bölüm', 'Missing part') : t('İngilizcesini yaz veya söyle', 'Type or say it')} />}
    {kind === 'say' && <Mic onResult={setText} />}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="btn" disabled={!answer.trim()}>{t('Kontrol et', 'Check')}</button>
      <button type="button" className="btn-soft" onClick={() => setShown(true)}>{t('Cevabı göster', 'Show answer')}</button>
    </div>
    {res === true && <p className="text-emerald-700 dark:text-emerald-400">✓ {t('Doğru.', 'Correct.')}</p>}
    {res === false && <div className="space-y-1"><p className="text-amber-700 dark:text-amber-400">{t('Örnek cümleyle aynı değil. Başka doğru söyleyişler olabilir.', 'Differs from the model; other answers can be right.')}</p>
      <button type="button" className="btn-soft" onClick={async () => {
        setRes(true)
        await updateKalipItem(x.p.id, (i) => ({ ...gradeItem(i, 'hard'), lapses: Math.max(0, i.lapses - 1) }))
        const wrong = app.errors.find((r) => r.module === 'kalip' && r.prompt === e.turkish && !r.resolved)
        if (wrong) await app.resolveError(wrong)
      }}>{t('Cevabım anlamca doğru', 'My answer means the same')}</button></div>}
    {shown && <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sky-soft p-3 dark:bg-slate-800" data-testid="answer"><p className="text-lg"><Segments e={e} /></p><Voice text={e.english} /></div>
      <Rate id={x.p.id} />
    </>}
  </FormBox>
}

const FORMS: [Form, string][] = [['all', 'Hepsi'], ['statement', 'Olumlu'], ['negative', 'Olumsuz'], ['question', 'Soru']]
function Change({ x }: { x: Entry }) {
  const { ix } = useKalip()
  const { t } = useApp()
  const [label, setLabel] = useState('')
  const [form, setForm] = useState<Form>('all')
  const [person, setPerson] = useState('')
  if (!ix) return null
  const key = [...ix.groups].find(([, v]) => v.includes(x.p.id))![0]
  const family = ix.groups.get(key)!.flatMap((i) => ix.byId.get(i)!.p.examples)
  const fits = (e: KExample) => (!label || e.usageLabel === label) && (!person || personOf(e.english) === person) &&
    (form === 'all' || (form === 'question' ? isQuestion(e.english) : form === 'negative' ? isNegative(e.english) : !isQuestion(e.english) && !isNegative(e.english)))
  const labels = [...new Set(family.map((e) => e.usageLabel))], people = [...new Set(family.map((e) => personOf(e.english)).filter(Boolean))]
  const list = family.filter(fits)
  return <section className="card space-y-3">
    <p className="muted text-sm">{t('Aynı temel yapının hazır örnekleri arasında zaman, biçim ve özneyi değiştir. Uygulama kendiliğinden yeni cümle uydurmaz; her kalıpta her zaman bulunmaz.', 'Filter authored sentences of the same structure; nothing is auto-generated.')}</p>
    <div className="flex flex-wrap gap-2">
      <select className="input !w-auto" aria-label={t('Zaman / kullanım', 'Tense')} value={label} onChange={(e) => setLabel(e.target.value)}><option value="">{t('Tüm zamanlar', 'All tenses')}</option>{labels.map((l) => <option key={l}>{l}</option>)}</select>
      <select className="input !w-auto" aria-label={t('Biçim', 'Form')} value={form} onChange={(e) => setForm(e.target.value as Form)}>{FORMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <select className="input !w-auto" aria-label={t('Özne', 'Subject')} value={person} onChange={(e) => setPerson(e.target.value)}><option value="">{t('Tüm özneler', 'All subjects')}</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
    </div>
    <p className="muted text-sm" data-testid="change-count">{list.length} {t('cümle', 'sentences')}</p>
    <ul className="space-y-2">{list.map((e) => <li key={e.id} className="flex items-start justify-between gap-2"><span><Segments e={e} /><span className="muted block text-sm">{e.turkish} · {e.usageLabel}</span></span><Voice text={e.english} slow={false} /></li>)}</ul>
  </section>
}

const THEMES: [string, string][] = [['Öğretmenlik', 'your teaching'], ['MEB', 'your work with the Ministry of Education'], ['Aile', 'your family'], ['Eğitim teknolojisi', 'educational technology'],
  ['Yapay zekâ', 'artificial intelligence'], ['Akademik sunum', 'your conference presentation'], ['Gündelik hayat', 'your daily life']]

function Talk({ x }: { x: Entry }) {
  const app = useApp()
  const { t, settings, kalip, updateKalipItem } = app
  const [theme, setTheme] = useState(0)
  const [text, setText] = useState('')
  const [notes, setNotes] = useState<string[] | null>(null)
  const [saved, setSaved] = useState(false)
  const spoke = useState(() => ({ current: false }))[0]
  const own = (kalip.items[x.p.id] ?? emptyItem()).own
  const check = async () => {
    const out = checkGrammar(text).map((f) => `“${f.found}” → “${f.fix}” — ${f.why}`)
    if (!usesAnchor(text, x.p.pattern)) out.push(`Kalıbın sabit kelimeleri cümlede görünmüyor: ${x.p.pattern}`)
    if (text.trim().split(/\s+/).length < 3) out.push('En az 3 kelimelik tam bir cümle kur.')
    if (/[çğışöü]/i.test(text)) out.push('Cümlede Türkçe harf var.')
    if (settings.chat !== 'none') {
      try {
        const ai = await api<{ correct: boolean; corrected: string; explanation: string }>('feedback', { provider: settings.chat, text, context: `Pattern to practise: ${x.p.pattern}` })
        if (!ai.correct) out.push(`${ai.corrected} — ${ai.explanation}`)
      } catch (e: any) { out.push(`(Yapay zekâ denetimi yapılamadı: ${e.message})`) }
    }
    setNotes(out); setSaved(false)
  }
  const save = async () => {
    await updateKalipItem(x.p.id, (i) => ({ ...i, made: true, own: [...i.own.slice(-9), text.trim()] }))
    await app.result(spoke.current ? 'speaking' : 'sentence', true, false)
    setSaved(true)
  }
  return <section className="card space-y-3">
    <h2>{t('Kendi hayatınla bir cümle kur', 'Make a sentence about your life')}</h2>
    <select className="input" value={theme} onChange={(e) => setTheme(Number(e.target.value))} aria-label={t('Konu', 'Theme')}>{THEMES.map(([tr], i) => <option key={tr} value={i}>{tr}</option>)}</select>
    <p lang="en">Say something about <b>{THEMES[theme][1]}</b> with <b>{x.p.pattern}</b></p>
    <Mic onResult={(v) => { spoke.current = true; setText(v); setNotes(null) }} />
    <textarea className="input" rows={2} value={text} onChange={(e) => { setText(e.target.value); setNotes(null); setSaved(false) }} aria-label="own sentence" placeholder={t('İngilizce cümlen (konuş veya yaz)', 'Your sentence')} />
    <Recorder />
    <button type="button" className="btn" disabled={!text.trim()} onClick={check}>{t('Kontrol et', 'Check')}</button>
    {notes && <div className="space-y-1" data-testid="talk-check">
      {notes.length ? notes.map((n) => <p key={n} className="text-amber-700 dark:text-amber-400">✏️ {n}</p>) : <p className="text-emerald-700 dark:text-emerald-400">✓ {t('Bilinen bir hata bulunmadı.', 'No known mistake found.')}</p>}
      <p className="muted text-sm">{t('Bu denetim her hatayı yakalamaz ve telaffuzu ölçmez. Örneklerle karşılaştır, sonra karar ver.', 'This check misses mistakes and does not measure pronunciation.')}</p>
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="btn-green" disabled={saved} onClick={save}>{saved ? t('Kaydedildi ✓', 'Saved ✓') : t('Cümlem doğru, kaydet', 'Looks right, save')}</button><Voice text={text} slow={false} /></div>
    </div>}
    {!!own.length && <div><p className="muted text-sm">{t('Kendi cümlelerin', 'Your sentences')}</p>{own.map((s, i) => <p key={i} lang="en">• {s}</p>)}</div>}
  </section>
}
