import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Page, Picture, Say, Tabs } from '../../components/ui.tsx'
import { checkGrammar } from '../../lib/check.ts'
import { join, usesPattern } from '../../lib/lab.ts'
import { canonical, shuffle } from '../../lib/util.ts'
import { AnswerBox } from '../lab/shared.tsx'

const TENSES: [string, string][][] = [
  [['I work at a school.', 'Bir okulda çalışırım. (geniş zaman)'], ['I worked at a school.', 'Bir okulda çalıştım. (geçmiş)'], ['I will work at a school.', 'Bir okulda çalışacağım. (gelecek)']],
  [['She teaches English.', 'İngilizce öğretir.'], ['She taught English.', 'İngilizce öğretti.'], ['She will teach English.', 'İngilizce öğretecek.']],
  [['We go to Toronto.', 'Toronto\'ya gideriz.'], ['We went to Toronto.', 'Toronto\'ya gittik.'], ['We will go to Toronto.', 'Toronto\'ya gideceğiz.']],
  [['I write a textbook.', 'Ders kitabı yazarım.'], ['I wrote a textbook.', 'Ders kitabı yazdım.'], ['I will write a textbook.', 'Ders kitabı yazacağım.']],
  [['He makes a mistake.', 'Hata yapar.'], ['He made a mistake.', 'Hata yaptı.'], ['He will make a mistake.', 'Hata yapacak.']],
  [['They speak with the researcher.', 'Araştırmacıyla konuşurlar.'], ['They spoke with the researcher.', 'Araştırmacıyla konuştular.'], ['They will speak with the researcher.', 'Araştırmacıyla konuşacaklar.']],
]
const PARAPHRASE: [string, string[]][] = [
  ['I think this is important.', ['In my opinion, this matters.', 'I believe this is significant.']], ['I am very tired.', ['I am exhausted.', 'I have no energy left.']],
  ['Can you help me?', ['Could you give me a hand?', 'Would you mind helping me?']], ['I like teaching.', ['I enjoy being a teacher.', 'Teaching makes me happy.']],
  ['It is difficult for me to speak.', ['I have difficulty speaking.', 'Speaking is hard for me.']], ['We should use AI carefully.', ['We need to be careful with AI.', 'AI must be used with care.']],
  ['I will present my poster.', ['I am going to share my poster.', 'I am presenting my research on a poster.']], ['I don\'t understand.', ['I am not sure what you mean.', 'Could you explain that again?']],
]

type Tab = 'picture' | 'describe' | 'complete' | 'vary' | 'answer' | 'tense' | 'para' | 'timed'

export default function Reflex() {
  const { t } = useApp()
  const [tab, setTab] = useState<Tab>('picture')
  const [n, setN] = useState(0)
  useStudyTimer('fluency', 'patterns')
  return <Page title={t('İngilizce düşünme refleksi', 'Think in English')} sub={t('Önce doğru ve anlaşılır ol, sonra hızlan.', 'Accuracy first, then speed.')} back="/tutor">
    <Tabs<Tab> value={tab} onChange={(v) => { setTab(v); setN(0) }} tabs={[['picture', t('Görsel', 'Picture')], ['describe', t('Tarif et', 'Describe')], ['complete', t('Tamamla', 'Complete')], ['vary', t('Çoğalt', 'Vary')], ['answer', t('Cevapla', 'Answer')], ['tense', t('Zamanlar', 'Tenses')], ['para', t('Başka söyle', 'Paraphrase')], ['timed', t('Doğaçlama', 'Timed')]]} />
    {tab === 'timed' ? <div className="card space-y-2">{[30, 60, 120].map((s) => <Link key={s} to={`/tutor/speak?topic=free&secs=${s}`} className="btn w-full">{s < 60 ? `${s} saniye` : `${s / 60} dakika`}</Link>)}</div>
      : <Exercise key={`${tab}${n}`} tab={tab} onNext={() => setN(n + 1)} n={n} />}
  </Page>
}

function Exercise({ tab, onNext, n }: { tab: Exclude<Tab, 'timed'>; onNext: () => void; n: number }) {
  const app = useApp()
  const { t, content } = app
  const [out, setOut] = useState<{ ok: boolean; lines: string[]; ms: number } | null>(null)
  const item = useMemo(() => {
    const photo = shuffle(content.core.filter((w) => w.img))[0]
    const pattern = shuffle(content.patterns.filter((p) => p.ex[0].parts.filter(Boolean).length > 1 && p.day > 0))[0]
    return { photo, pattern, ex: shuffle(pattern.ex)[0], tense: TENSES[n % TENSES.length], from: n % 3, to: (n + 1 + (n % 2)) % 3, para: PARAPHRASE[n % PARAPHRASE.length] }
  }, [])
  const hole = join(item.ex.parts.slice(0, -1))
  const check = async (a: string, ms: number, spoken: boolean) => {
    const notes = checkGrammar(a).map((i) => `“${i.found}” → “${i.fix}” — ${i.why}`)
    const lines = a.split(/(?<=[.?!])\s+|\n/).map((s) => s.trim()).filter(Boolean)
    if (tab === 'picture' && !canonical(a).includes(item.photo.w.toLowerCase())) notes.push(`Cümlede "${item.photo.w}" kelimesini kullan.`)
    if ((tab === 'picture' || tab === 'answer') && canonical(a).split(' ').length < 4) notes.push('En az dört kelimelik tam bir cümle kur.')
    if (tab === 'describe' && lines.length < 3) notes.push('En az 3 cümle ile tarif et.')
    if (tab === 'complete' && !canonical(a).split(' ').length) notes.push('Cümleyi tamamla.')
    if (tab === 'vary' && new Set(lines.map(canonical).filter((l) => usesPattern(l, item.pattern))).size < 3) notes.push('Bu kalıpla 3 farklı cümle yaz (her biri nokta ile bitsin).')
    if (tab === 'tense' && canonical(a) !== canonical(item.tense[item.to][0])) notes.push(`Beklenen: ${item.tense[item.to][0]}`)
    if (tab === 'para' && canonical(a) === canonical(item.para[0])) notes.push('Aynı cümle değil, farklı sözlerle söyle.')
    const ok = !notes.length
    await app.result(spoken ? 'speaking' : 'sentence', ok, false, { ms, free: true })
    setOut({ ok, lines: notes, ms })
  }
  return <div className="card space-y-3">
    {tab === 'picture' && <><Picture word={item.photo} /><p>{t('Türkçeye çevirmeden, resme bakıp bir cümle kur. Kelime', 'Make a sentence about the picture. Word')}: <b>{item.photo.w}</b></p></>}
    {tab === 'describe' && <><Picture word={item.photo} /><p>{t('Bu resimdeki şeyi tarif et: rengi, ne işe yaradığı, nerede olduğu (3 cümle).', 'Describe it in 3 sentences.')}</p></>}
    {tab === 'complete' && <><p className="text-xl">{hole} …</p><p className="muted">{t('Aklına ilk gelen doğal bitişle tüm cümleyi yaz.', 'Write the whole sentence with your own ending.')}</p></>}
    {tab === 'vary' && <><p className="text-xl">{item.pattern.frame}</p><p className="muted">{item.pattern.tr} — {join(item.ex.parts)}</p></>}
    {tab === 'answer' && <><p className="text-xl">{item.pattern.ask[0]}</p><Say text={item.pattern.ask[0]} /></>}
    {tab === 'tense' && <><p className="text-xl">{item.tense[item.from][0]}</p><p>{t('Şu zamana çevir', 'Change to')}: <b>{item.tense[item.to][1]}</b></p></>}
    {tab === 'para' && <><p className="text-xl">{item.para[0]}</p><p className="muted">{t('Aynı düşünceyi başka bir cümleyle söyle.', 'Say it differently.')}</p></>}
    <AnswerBox onSubmit={check} />
    {out && <div data-testid="reflex-result">
      {out.ok ? <p className="text-emerald-700">✓ {t('Bilinen bir hata bulunmadı.', 'No known mistake.')}</p> : out.lines.map((l) => <p key={l} className="text-amber-700">✏️ {l}</p>)}
      <p className="muted text-sm">{t('Başlama süresi', 'Time to start')}: {(out.ms / 1000).toFixed(1)} sn. {t('Serbest cevaplarda denetim sınırlıdır.', 'Free answers are only partly checked.')}</p>
      {tab === 'para' && item.para[1].map((x) => <p key={x} className="flex gap-2"><Say text={x} />{x}</p>)}
      {tab === 'answer' && <p className="flex gap-2"><Say text={join(item.pattern.ex[item.pattern.ans].parts)} />{join(item.pattern.ex[item.pattern.ans].parts)}</p>}
    </div>}
    <button type="button" className="btn-soft" onClick={onNext}>{t('Yenisi', 'Next')} →</button>
  </div>
}
