import { useState } from 'react'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Page } from '../components/ui.tsx'
import { ShadowList } from './Podcast.tsx'

export default function Shadowing() {
  const app = useApp()
  const { content, t, day, today } = app
  useStudyTimer('fluency', 'shadowing')
  const [lines] = useState(() => [
    ...content.scenes.find((s) => s.day === day)!.lines.map((l): [string, string] => [l[1], l[2]]),
    ...content.podcasts.find((p) => p.day === day)!.lines.slice(0, 6),
  ])
  return <Page title={t('Shadowing ve telaffuz', 'Shadowing')} sub={t('Bugünün sahnesi ve podcastinden cümleler', 'Lines from today')} back="/">
    <ShadowList lines={lines} />
    <button type="button" className="btn-green w-full" onClick={() => app.markDone(today, 'shadowing')}>✓ {t('Tamamladım', 'Done')}</button>
  </Page>
}
