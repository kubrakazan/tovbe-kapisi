import { useState } from 'react'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Page, Say } from '../../components/ui.tsx'
import { CONFUSIONS, type Confusion } from '../../lib/confusions.ts'
import { shuffle } from '../../lib/util.ts'

export default function ConfusedWords() {
  const { t, errors } = useApp()
  const [c, setC] = useState<Confusion | null>(null)
  if (c) return <Lesson key={c.id} c={c} onBack={() => setC(null)} />
  const mine = (x: Confusion) => errors.filter((e) => e.module.startsWith('confused:' + x.id) && !e.resolved).length
  return <Page title={t('Karıştırılan kelimeler', 'Confused words')} back="/tutor">
    <ul className="space-y-2">{CONFUSIONS.map((x) => <li key={x.id}><button type="button" className="card flex w-full cursor-pointer items-center gap-3 !p-3 text-left" onClick={() => setC(x)}>
      <span className="text-2xl">{x.words.map((w) => w.icon).join('')}</span><b className="flex-1">{x.title}</b>{mine(x) > 0 && <span className="chip">{mine(x)} {t('hata', 'errors')}</span>}
    </button></li>)}</ul>
  </Page>
}

function Lesson({ c, onBack }: { c: Confusion; onBack: () => void }) {
  const app = useApp()
  const { t } = app
  const [items] = useState(() => shuffle(c.quiz))
  const [n, setN] = useState(0)
  const [chosen, setChosen] = useState('')
  const [score, setScore] = useState(0)
  useStudyTimer('language', 'grammar')
  const item = items[n]
  return <Page title={c.title}>
    <button type="button" className="muted cursor-pointer text-sm" onClick={onBack}>‹ Geri / Back</button>
    {c.words.map((w) => <section key={w.w} className="card space-y-2">
      <div className="flex items-center gap-3"><span className="text-5xl" aria-hidden>{w.icon}</span><div><h2>{w.w}</h2><p>{w.tr}</p><p className="muted text-sm">{w.use}</p></div></div>
      {w.ex.map(([en, tr]) => <p key={en} className="flex gap-2"><Say text={en} /><span>{en}<span className="muted block text-sm">{tr}</span></span></p>)}
    </section>)}
    <section className="card space-y-2"><h2>{t('Hangisi?', 'Which one?')}</h2>
      {item ? <>
        <p className="text-xl" data-testid="confusion-q">{item[0]}</p>
        {c.words.map((w) => <button key={w.w} type="button" disabled={!!chosen} className={`opt ${chosen && w.w === item[1] ? 'opt-ok' : chosen === w.w ? 'opt-no' : ''}`} onClick={() => {
          setChosen(w.w)
          const ok = w.w === item[1]
          if (ok) setScore(score + 1)
          void app.result('grammar', ok)
          if (!ok) void app.addError({ module: `confused:${c.id}`, kind: 'quiz', prompt: item[0], answer: w.w, correct: item[1], note: c.title })
        }}>{w.w}</button>)}
        {chosen && <><Say text={item[0].replace('___', item[1])} label={item[0].replace('___', item[1])} /><button type="button" className="btn w-full" onClick={() => { setN(n + 1); setChosen('') }}>{t('Sıradaki', 'Next')} →</button></>}
      </> : <p data-testid="confusion-done">{score} / {items.length} {t('doğru', 'correct')}</p>}
    </section>
  </Page>
}
