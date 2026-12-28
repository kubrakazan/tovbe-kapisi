import { useEffect, useMemo, useState } from 'react'
import { Rating, type Grade } from 'ts-fsrs'
import type { Entry } from '../lib/content.ts'
import { useApp } from '../lib/store.tsx'
import { speak, hasSTT } from '../lib/speech.ts'
import { checkSentence } from '../lib/check.ts'
import type { Evidence, ItemProgress, Skill } from '../lib/types.ts'
import { canonical, shuffle, textMatch } from '../lib/util.ts'
import { api } from '../lib/api.ts'
import { Mic, Picture, Recorder, Say, Form } from './ui.tsx'
import { STATUS_LABEL, status } from '../lib/srs.ts'

export type Kind = 'img' | 'listen' | 'recall' | 'type' | 'cloze' | 'usage' | 'pronounce' | 'own'
export const KIND_LABEL: Record<Kind, [string, string]> = {
  img: ['Görselden kelimeyi bul', 'Picture → word'], listen: ['Dinle ve seç', 'Listen and choose'], recall: ['Türkçeden hatırla', 'Recall from Turkish'],
  type: ['Yazarak cevapla', 'Type the word'], cloze: ['Boşluğu doldur', 'Fill the gap'], usage: ['Doğru cümleyi seç', 'Choose the correct use'],
  pronounce: ['Sesli söyle', 'Say it aloud'], own: ['Kendi cümleni kur', 'Make your own sentence'],
}
const META: Record<Kind, { ev: Evidence | null; skill: Skill }> = {
  img: { ev: 'recall', skill: 'vocab' }, listen: { ev: 'listening', skill: 'listening' }, recall: { ev: 'recall', skill: 'vocab' },
  type: { ev: 'recall', skill: 'vocab' }, cloze: { ev: 'use', skill: 'sentence' }, usage: { ev: 'use', skill: 'sentence' },
  pronounce: { ev: 'speaking', skill: 'speaking' }, own: { ev: 'use', skill: 'sentence' },
}

const stemRe = (w: string) => {
  const h = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b(${h}(s|es|d|ed|ing)?|${h.length > 3 ? h.slice(0, -1) + '(ies|ied|ing)' : h})\\b`, 'i')
}

export function kindsFor(w: Entry): Kind[] {
  const k: Kind[] = ['listen', 'recall', 'type', 'own', 'pronounce']
  if (w.img) k.push('img')
  if (w.ex.some((e) => stemRe(w.w).test(e[0]))) k.push('cloze', 'usage')
  return k
}

/** Eksik öğrenme kanıtına göre etkinlik seçer; türleri karıştırır (interleaving). */
export function pickKind(w: Entry, p: ItemProgress | undefined): Kind {
  const can = kindsFor(w)
  const e = p?.evidence
  let pool: Kind[] = !e ? ['listen', 'img', 'recall'] : !e.listening.length ? ['listen'] : !e.use.length ? ['cloze', 'usage', 'own']
    : e.recall.length < 2 ? ['type', 'recall', 'img'] : ['recall', 'type', 'listen', 'cloze', 'pronounce', 'usage', 'img']
  pool = pool.filter((k) => can.includes(k))
  return pool.length ? shuffle(pool)[0] : 'recall'
}

function distractors(all: Entry[], w: Entry, n: number, filter: (x: Entry) => boolean = () => true): Entry[] {
  const near = all.filter((x) => x.id !== w.id && x.lv === w.lv && x.pos === w.pos && x.tr !== w.tr && filter(x))
  const pool = near.length >= n ? near : all.filter((x) => x.id !== w.id && x.tr !== w.tr && filter(x))
  return shuffle(pool).slice(0, n)
}

export function Activity({ word, kind, onDone }: { word: Entry; kind: Kind; onDone: (ok: boolean) => void }) {
  const { content, settings, reviewWord, result, addError, words, t } = useApp()
  const [answer, setAnswer] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [reveal, setReveal] = useState(false)
  const [feedback, setFeedback] = useState<string[]>([])
  const [hint, setHint] = useState(false)
  const [graded, setGraded] = useState<boolean | null>(null)
  const started = useMemo(() => Date.now(), [])

  const q = useMemo(() => {
    const re = stemRe(word.w)
    if (kind === 'img') return { options: shuffle([word, ...distractors(content.words, word, 3)]) }
    if (kind === 'listen') {
      const pics = word.img ? distractors(content.core, word, 3, (x) => !!x.img) : []
      return { options: shuffle([word, ...(pics.length === 3 ? pics : distractors(content.words, word, 3))]), pictures: pics.length === 3 }
    }
    if (kind === 'cloze') {
      const ex = shuffle(word.ex.filter((e) => re.test(e[0])))[0]
      const form = ex[0].match(re)![0]
      return { sentence: ex[0].replace(re, '_____'), tr: ex[1], form }
    }
    if (kind === 'usage') {
      const good = shuffle(word.ex.filter((e) => re.test(e[0])))[0][0]
      const others = shuffle(content.core.filter((x) => x.pos !== word.pos && x.id !== word.id && stemRe(x.w).test(x.ex[0][0])))
      const bad = others.slice(0, 2).map((x) => x.ex[0][0].replace(stemRe(x.w), word.w))
      return { sentences: shuffle([good, ...bad]), good }
    }
    return {}
  }, [word.id, kind])

  useEffect(() => { if (kind === 'listen') void speak(word.w) }, [word.id, kind])

  const finish = async (ok: boolean, grade?: Grade, given = '', correct = word.w) => {
    if (graded !== null) return
    setGraded(ok)
    const fast = Date.now() - started < 4000
    const g = grade ?? (!ok ? Rating.Again : hint ? Rating.Hard : fast && (kind === 'type' || kind === 'recall') ? Rating.Easy : Rating.Good)
    await reviewWord(word.id, g, ok ? META[kind].ev : null)
    await result(META[kind].skill, ok, true)
    if (!ok) await addError({ module: 'words', kind: 'word', prompt: `${KIND_LABEL[kind][0]}: ${word.tr}`, answer: given, correct, ref: word.id })
    if (ok && kind !== 'listen') void speak(word.w)
  }

  const typed = () => {
    if (!text.trim()) return
    const target = kind === 'cloze' ? q.form! : word.w
    const ok = canonical(text) === canonical(target) || (kind === 'type' && canonical(text) === canonical(word.w.replace(/^(a|an|the|to) /i, '')))
    void finish(ok, undefined, text, target)
  }

  const option = (key: string, label: React.ReactNode, isRight: boolean, correct: string) => (
    <button key={key} type="button" disabled={graded !== null}
      className={`opt ${graded !== null && isRight ? 'opt-ok' : ''} ${answer === key && !isRight ? 'opt-no' : ''}`}
      onClick={() => { setAnswer(key); void finish(isRight, undefined, key, correct) }}>{label}</button>
  )

  return (
    <div className="card space-y-4">
      <p className="chip">{t(...KIND_LABEL[kind])}</p>

      {kind === 'img' && <>
        <Picture word={word} className="mx-auto max-w-sm" />
        <div className="grid gap-2 sm:grid-cols-2">{q.options!.map((o) => option(o.w, o.w, o.id === word.id, word.w))}</div>
      </>}

      {kind === 'listen' && <>
        <div className="flex gap-2"><Say text={word.w} label={t('Tekrar dinle', 'Replay')} /><Say text={word.w} label={t('Yavaş', 'Slow')} opts={{ rate: 0.6 }} /></div>
        <div className={`grid gap-2 ${q.pictures ? 'grid-cols-2' : ''}`}>
          {q.options!.map((o) => option(o.w, q.pictures ? <img src={o.img!.file} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" /> : o.tr, o.id === word.id, word.w))}
        </div>
      </>}

      {kind === 'recall' && <>
        <p className="text-2xl font-semibold">{word.tr}</p>
        <p className="muted">{t('İngilizcesini önce aklından veya yüksek sesle söyle, sonra cevabı aç.', 'Say the English word first, then reveal.')}</p>
        {!reveal ? <button type="button" className="btn" onClick={() => { setReveal(true); void speak(word.w) }}>{t('Cevabı göster', 'Reveal')}</button> : <>
          <p className="text-3xl font-bold">{word.w} <span className="muted text-lg">/{settings.accent === 'UK' ? word.ipaUK : word.ipaUS}/</span></p>
          {graded === null && <div className="flex flex-wrap gap-2">
            <button type="button" className="btn !bg-rose-600" onClick={() => finish(false, Rating.Again)}>{t('Bilemedim', 'Missed')}</button>
            <button type="button" className="btn !bg-amber-600" onClick={() => finish(true, Rating.Hard)}>{t('Zorlandım', 'Hard')}</button>
            <button type="button" className="btn-green" onClick={() => finish(true, Rating.Good)}>{t('Bildim', 'Good')}</button>
            <button type="button" className="btn" onClick={() => finish(true, Rating.Easy)}>{t('Çok kolay', 'Easy')}</button>
          </div>}
        </>}
      </>}

      {(kind === 'type' || kind === 'cloze') && <Form onSubmit={(e) => { e.preventDefault(); typed() }} className="space-y-3">
        {kind === 'type' ? <p className="text-2xl font-semibold">{word.tr}</p> : <>
          <p className="text-2xl">{q.sentence}</p>
          <p className="muted">{q.tr || word.tr}</p>
        </>}
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="answer" disabled={graded !== null} />
        {hint && <p className="muted">İpucu: {(kind === 'cloze' ? q.form! : word.w).replace(/(?<=^.)[a-z]/gi, '·')}</p>}
        {graded === null && <div className="flex gap-2">
          <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button>
          <button type="button" className="btn-soft" onClick={() => setHint(true)}>{t('İpucu', 'Hint')}</button>
          <button type="button" className="btn-soft" onClick={() => finish(false, Rating.Again, '', kind === 'cloze' ? q.form : word.w)}>{t('Bilmiyorum', "I don't know")}</button>
        </div>}
      </Form>}

      {kind === 'usage' && <>
        <p><b>{word.w}</b> {t('hangi cümlede doğru kullanılmış?', '— which sentence uses it correctly?')}</p>
        <div className="space-y-2">{q.sentences!.map((s) => option(s, s, s === q.good, q.good!))}</div>
      </>}

      {kind === 'pronounce' && <>
        <p className="text-3xl font-bold">{word.w}</p>
        <p className="muted">/{word.ipaUS}/ (US) · /{word.ipaUK}/ (UK)</p>
        <div className="flex flex-wrap gap-2"><Say text={word.w} label="US" opts={{ accent: 'US' }} /><Say text={word.w} label="UK" opts={{ accent: 'UK' }} /><Say text={word.w} label={t('Yavaş', 'Slow')} opts={{ rate: 0.6 }} /></div>
        <Recorder />
        {hasSTT() && <>
          <Mic onResult={(said) => {
            const ok = textMatch(said, word.w) >= 0.99 || canonical(said).split(' ').includes(canonical(word.w))
            setFeedback([`${t('Tanınan', 'Recognised')}: “${said}”`, t('Bu yalnızca kelimenin tanınıp tanınmadığını gösterir; telaffuz puanı değildir.', 'This only shows whether the word was recognised — not a pronunciation score.')])
            if (ok) void finish(true)
            else setAnswer(said)
          }} />
          {answer && graded === null && <p className="text-amber-700">{t('Tanınmadı — tekrar dene.', 'Not recognised — try again.')}</p>}
        </>}
        {graded === null && <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-green" onClick={() => finish(true, Rating.Good)}>{t('Söyledim, benziyor', 'I said it well')}</button>
          <button type="button" className="btn-soft" onClick={() => finish(false, Rating.Again, answer ?? '')}>{t('Zorlandım', 'I struggled')}</button>
        </div>}
      </>}

      {kind === 'own' && <Form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        const r = checkSentence(text, [word.w])
        const notes = [...r.messages, ...r.issues.map((i) => `“${i.found}” → “${i.fix}” — ${i.why}`)]
        let ok = r.ok
        if (ok && settings.chat !== 'none') {
          try {
            const ai = await api<{ correct: boolean; corrected: string; explanation: string }>('feedback', { provider: settings.chat, text, context: `Target word: ${word.w}` })
            ok = ai.correct
            if (!ai.correct) notes.push(`${ai.corrected} — ${ai.explanation}`)
          } catch (err: any) { notes.push(`AI: ${err.message}`) }
        }
        setFeedback(notes.length ? notes : [t('Temel kontrolden geçti. (Kural tabanlı kontrol her hatayı yakalamaz.)', 'Passed the basic check (it cannot catch every error).')])
        if (ok) void finish(true)
      }}>
        <p className="text-xl"><b>{word.w}</b> — {word.tr}</p>
        <textarea className="input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your own sentence…" aria-label="own sentence" disabled={graded !== null} />
        {graded === null && <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn">{t('Kontrol et', 'Check')}</button>
          <button type="button" className="btn-soft" onClick={() => finish(false, Rating.Hard, text)}>{t('Şimdilik geç', 'Skip')}</button>
        </div>}
      </Form>}

      {feedback.map((f) => <p key={f} className="text-sm">{f}</p>)}

      {graded !== null && <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
        <p className={graded ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-600'}>
          {graded ? t('Doğru!', 'Correct!') : t('Henüz değil.', 'Not yet.')} <span className="text-ink dark:text-slate-100">{word.w} = {word.tr}</span>
        </p>
        <p className="muted text-sm">{t('Durum', 'Status')}: {t(...STATUS_LABEL[status(words.get(word.id))])}</p>
        <button type="button" className="btn" autoFocus onClick={() => onDone(graded)}>{t('Devam', 'Next')} →</button>
      </div>}
    </div>
  )
}

export function WordCard({ word, onChoose }: { word: Entry; onChoose?: (knows: boolean) => void }) {
  const { t, words, settings } = useApp()
  return (
    <article className="card space-y-4">
      <Picture word={word} />
      <div>
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="!text-3xl">{word.w}</h2>
          <span className="muted">{word.pos}</span>
          <span className="chip">{word.lv}</span>
          <span className="muted text-sm">{t(...STATUS_LABEL[status(words.get(word.id))])}</span>
        </div>
        <p className="muted">US /{word.ipaUS}/ · UK /{word.ipaUK}/</p>
        <p className="mt-1 text-2xl">{word.tr}</p>
        {word.auto && <p className="text-xs text-amber-700 dark:text-amber-400">⚠ {t('Türkçe anlam açık kaynak sözlükten otomatik alındı; elle doğrulanmadı.', 'Turkish meaning comes automatically from an open dictionary; not verified.')}</p>}
        {word.def && <p className="muted text-sm">EN: {word.def}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Say text={word.w} label="Amerikan" opts={{ accent: 'US' }} />
        <Say text={word.w} label="İngiliz" opts={{ accent: 'UK' }} />
        <Say text={word.w} label={t('Yavaş', 'Slow')} opts={{ rate: 0.6, accent: settings.accent }} />
      </div>
      {!!word.ex.length && <ul className="space-y-2">
        {word.ex.map(([en, tr]) => <li key={en} className="flex gap-2">
          <Say text={en} className="cursor-pointer" />
          <span>{en}{tr && <span className="muted block">{tr}</span>}</span>
        </li>)}
      </ul>}
      {!!word.col.length && <p><b>{t('Birliktelikler / yaygın kullanım', 'Collocations')}:</b> {word.col.join(' · ')}</p>}
      {(word.syn || word.ant) && <p>{word.syn && <><b>{t('Eş', 'Synonym')}:</b> {word.syn} </>}{word.ant && <><b>{t('Zıt', 'Antonym')}:</b> {word.ant}</>}</p>}
      <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
        <p className="mb-2 text-sm font-semibold">{t('Sesli tekrar et', 'Repeat aloud')}</p>
        <Recorder />
      </div>
      {onChoose && <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-soft" onClick={() => onChoose(true)}>{t('Bu kelimeyi biliyorum', 'I know this word')}</button>
        <button type="button" className="btn" onClick={() => onChoose(false)}>{t('Öğrenmek istiyorum', 'I want to learn it')}</button>
      </div>}
    </article>
  )
}
