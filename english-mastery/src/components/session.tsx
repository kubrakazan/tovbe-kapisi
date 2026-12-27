import { useMemo, useState, type ReactNode } from 'react'
import { Rating } from 'ts-fsrs'
import type { Entry } from '../lib/content.ts'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Activity, kindsFor, pickKind, WordCard, type Kind } from './activities.tsx'
import { Bar } from './ui.tsx'
import { shuffle } from '../lib/util.ts'

type Step = { type: 'card'; word: Entry } | { type: 'act'; word: Entry; kind?: Kind; retry?: boolean }

/** 5'li gruplar: önce kartlar, sonra karışık etkinlikler (aktif hatırlama + interleaving). */
function learnSteps(list: Entry[]): Step[] {
  const steps: Step[] = []
  for (let i = 0; i < list.length; i += 5) {
    const group = list.slice(i, i + 5)
    steps.push(...group.map((word): Step => ({ type: 'card', word })))
    for (const round of [['listen'], ['cloze', 'img', 'type'], ['recall', 'usage', 'own', 'pronounce']] as Kind[][])
      steps.push(...shuffle(group).map((word): Step => ({ type: 'act', word, kind: shuffle(round.filter((k) => kindsFor(word).includes(k)))[0] ?? 'recall' })))
  }
  return steps
}

export function Session({ words: list, mode, strand, done }: { words: Entry[]; mode: 'learn' | 'review'; strand: 'language' | 'fluency'; done: ReactNode }) {
  const app = useApp()
  const [steps, setSteps] = useState<Step[]>(() => (mode === 'learn' ? learnSteps(list) : list.map((word) => ({ type: 'act', word }))))
  const [i, setI] = useState(0)
  const [score, setScore] = useState([0, 0])
  useStudyTimer(strand, mode === 'learn' ? 'words' : 'review', i < steps.length)
  const step = steps[i]
  const kind = useMemo(() => (step?.type === 'act' ? step.kind ?? pickKind(step.word, app.words.get(step.word.id)) : null), [i, steps.length])
  if (!step) return <div className="card space-y-3 text-center">
    <h2>🎉 {app.t('Oturum tamamlandı', 'Session complete')}</h2>
    {score[1] > 0 && <p>{score[0]} / {score[1]} {app.t('doğru', 'correct')}</p>}
    {done}
  </div>
  return (
    <div className="space-y-3">
      <Bar value={i} max={steps.length} />
      {step.type === 'card'
        ? <WordCard key={i} word={step.word} onChoose={async (knows) => {
          // Görmek öğrenmek sayılmaz: "biliyorum" da etkinliklerle kanıtlanmalı
          await app.reviewWord(step.word.id, knows ? Rating.Easy : Rating.Good, null)
          setI(i + 1)
        }} />
        : <Activity key={i} word={step.word} kind={kind!} onDone={(ok) => {
          setScore(([a, b]) => [a + (ok ? 1 : 0), b + 1])
          // yanlış cevaplanan kelime oturumda bir kez daha gelir
          if (!ok && !step.retry) setSteps((s) => { const n = s.slice(); n.splice(Math.min(i + 4, n.length), 0, { type: 'act', word: step.word, retry: true }); return n })
          setI(i + 1)
        }} />}
    </div>
  )
}
