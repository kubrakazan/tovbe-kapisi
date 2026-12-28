import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../lib/store.tsx'
import { Mic, Say, Form } from '../../components/ui.tsx'
import { api } from '../../lib/api.ts'
import { checkGrammar, type Issue } from '../../lib/check.ts'
import { checkable, join, pick, slots, sentence, usesPattern } from '../../lib/lab.ts'
import { canonical } from '../../lib/util.ts'
import { speak } from '../../lib/speech.ts'
import type { Pattern } from '../../lib/types.ts'

export const ROLE_COLOR: Record<string, string> = {
  S: 'bg-sky-200 text-sky-950', V: 'bg-rose-200 text-rose-950', C: 'bg-violet-200 text-violet-950',
  X: 'bg-amber-200 text-amber-950', T: 'bg-emerald-200 text-emerald-950',
}
const FIXED = 'bg-ink text-white dark:bg-slate-200 dark:text-slate-900'

export function Colored({ p, i }: { p: Pattern; i: number }) {
  const s = useMemo(() => slots(p), [p])
  return <span className="flex flex-wrap gap-1">{p.ex[i].parts.map((x, k) => x && <span key={k} className={`rounded-lg px-2 py-0.5 ${s[k].fixed ? FIXED : ROLE_COLOR[p.roles[k]]}`}>{x}</span>)}</span>
}

export const Voices = ({ text }: { text: string }) => <span className="flex flex-wrap gap-2">
  <Say text={text} label="US" opts={{ accent: 'US' }} /><Say text={text} label="UK" opts={{ accent: 'UK' }} />
</span>

/** Sabit/değişken bölümlü cümle kurucu: yalnızca yazılmış (dil bilgisi denetlenmiş) örnekler arasında dolaşır. */
export function Builder({ p, onSeen }: { p: Pattern; onSeen?: (i: number) => void }) {
  const { t } = useApp()
  const s = useMemo(() => slots(p), [p])
  const [i, setI] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    onSeen?.(i)
    if (first.current) { first.current = false; return }
    void speak(sentence(p, i))
  }, [i])
  return <div className="space-y-3">
    <div className="rounded-2xl bg-sky-soft p-4 dark:bg-slate-800" data-testid="built">
      <div className="text-xl"><Colored p={p} i={i} /></div>
      <p className="mt-2">{p.ex[i].tr}</p>
    </div>
    <Voices text={sentence(p, i)} />
    {s.map((slot, k) => !slot.fixed && <div key={k} className="space-y-1">
      <p className="muted text-sm">{t('Değişken bölüm', 'Variable part')}</p>
      <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">{slot.values.filter(Boolean).map((v) =>
        <button key={v} type="button" aria-pressed={p.ex[i].parts[k] === v} onClick={() => setI(pick(p, i, k, v))}
          className={`cursor-pointer rounded-xl px-3 py-1.5 ${p.ex[i].parts[k] === v ? ROLE_COLOR[p.roles[k]] + ' font-semibold ring-2 ring-brand' : 'bg-slate-100 dark:bg-slate-800'}`}>{v}</button>)}</div>
    </div>)}
    <p className="muted text-xs">{t('Koyu renk sabit, açık renk değişken bölümdür. Yanlış cümle oluşmasın diye seçimler hazır örneklerden birini tamamlar.', 'Dark = fixed, light = variable. Choices always form an authored sentence.')}</p>
  </div>
}

export interface Verdict { ok: boolean; corrected: string; why: string; fixes: Issue[]; notes: string[]; unverified?: boolean }

/** Serbest cevap denetimi: kural tabanlı; yapay zekâ ayarlıysa o da bakar. */
export function useEvaluate() {
  const { settings, content } = useApp()
  return async (p: Pattern, text: string, model: string): Promise<Verdict> => {
    const fixes = checkGrammar(text)
    const notes = fixes.map((f) => `“${f.found}” → “${f.fix}” — ${f.why}`)
    let corrected = fixes.reduce((s, f) => (f.fix.startsWith('will +') ? s : s.replace(f.found, f.fix)), text.trim())
    let why = fixes.map((f) => f.why).join(' ')
    const words = canonical(text).split(' ').filter(Boolean).length
    if (!usesPattern(text, p) || words < 3) {
      const msg = `Bu durumda “${p.frame}” kalıbını kullanarak tam bir cümle kur.`
      notes.push(msg); why = `${why} ${msg}`.trim(); corrected = model
    }
    if (settings.chat !== 'none') {
      try {
        const ai = await api<{ correct: boolean; corrected: string; explanation: string }>('feedback', { provider: settings.chat, text, context: `Pattern to practise: ${p.frame}` })
        if (!ai.correct) { corrected = ai.corrected; why = ai.explanation; notes.push(`${ai.corrected} — ${ai.explanation}`) }
      } catch (e: any) { notes.push(`(Yapay zekâ denetimi yapılamadı: ${e.message})`) }
    }
    const ok = !notes.some((n) => !n.startsWith('(Yapay'))
    // hatanın asıl ait olduğu kalıp laboratuvarda varsa eksik listesine aday
    for (const f of fixes) if (f.pattern && !content.patterns.some((x) => x.frame === f.pattern)) delete f.pattern
    return { ok, corrected, why, fixes, notes, unverified: !checkable(p) && settings.chat === 'none' }
  }
}

/** Sonucu kalıcı kaydeder: tekrar planı, beceri, cevap süresi, hata defteri, kişisel liste. */
export function useRecord() {
  const app = useApp()
  return async (p: Pattern, v: Verdict, o: { answer: string; prompt: string; ms?: number; spoken?: boolean; review?: boolean }) => {
    await app.reviewPattern(p.id, v.ok, v.ok ? o.answer.trim() : undefined, v.ok ? (o.spoken ? 'speaking' : 'use') : 'recall')
    await app.result(o.spoken ? 'speaking' : 'sentence', v.ok, o.review, { ref: p.id, ms: o.ms, free: true })
    if (v.ok) return
    const linked = v.fixes.map((f) => app.content.patterns.find((x) => x.frame === f.pattern)).filter((x): x is Pattern => !!x)
    await app.addPersonal(linked.map((x) => x.id))
    await app.addError({ module: 'lab', kind: 'pattern', prompt: o.prompt, answer: o.answer, correct: v.corrected, note: v.why, ref: linked[0]?.id ?? p.id })
  }
}

/** Yazarak veya konuşarak cevap; süre, soru göründükten ilk harekete kadar ölçülür. */
export function AnswerBox({ onSubmit, label = 'your answer' }: { onSubmit: (text: string, ms: number, spoken: boolean) => Promise<void> | void; label?: string }) {
  const { t } = useApp()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const shown = useRef(Date.now())
  const began = useRef(0)
  const spoken = useRef(false)
  const touch = () => { began.current ||= Date.now() }
  return <Form className="space-y-2" onSubmit={async (e) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    await onSubmit(text.trim(), (began.current || Date.now()) - shown.current, spoken.current)
    setBusy(false)
  }}>
    <div onPointerDownCapture={touch}><Mic onResult={(x) => { spoken.current = true; setText(x) }} /></div>
    <textarea className="input" rows={2} value={text} onKeyDown={touch} onChange={(e) => { touch(); setText(e.target.value) }} aria-label={label} placeholder={t('İngilizce cevabın (konuş veya yaz)', 'Your answer')} />
    <button type="submit" className="btn" disabled={!text.trim() || busy}>{busy ? '…' : t('Kontrol et', 'Check')}</button>
  </Form>
}

export function Feedback({ v, model }: { v: Verdict; model: string }) {
  const { t } = useApp()
  return <div className="space-y-1" data-testid="feedback">
    {v.ok ? <p className="text-emerald-700 dark:text-emerald-400">✓ {t('Kalıbı kullandın; bilinen bir hata bulunmadı.', 'Pattern used; no known mistake found.')}</p>
      : v.notes.map((n) => <p key={n} className="text-amber-700 dark:text-amber-400">✏️ {n}</p>)}
    {v.unverified && <p className="muted text-sm">{t('Bu kalıbın kullanımı otomatik doğrulanamıyor; örnek cevapla kendin karşılaştır.', 'This pattern cannot be auto-checked; compare with the model.')}</p>}
    <p className="flex flex-wrap items-center gap-2"><Say text={model} /><span>{t('Örnek cevap', 'Model answer')}: <b>{model}</b></span></p>
  </div>
}

export interface Question { p: Pattern; q: string; tr: string; model: string }
export const askOf = (p: Pattern): Question => ({ p, q: p.ask[0], tr: p.ask[1], model: join(p.ex[p.ans].parts) })
/** "Bunu İngilizce söyle" sorusu. */
export const sayOf = (p: Pattern, i: number): Question => ({ p, q: `How do you say this in English?`, tr: p.ex[i].tr, model: sentence(p, i) })
