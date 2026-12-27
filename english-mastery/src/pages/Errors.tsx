import { useState } from 'react'
import { useApp, useStudyTimer } from '../lib/store.tsx'
import { Page, Say, Mic } from '../components/ui.tsx'
import { Activity, pickKind } from '../components/activities.tsx'
import { canonical, textMatch } from '../lib/util.ts'
import type { ErrorEntry } from '../lib/types.ts'

export default function Errors() {
  const app = useApp()
  const { t, errors, content, words } = app
  const [active, setActive] = useState<ErrorEntry | null>(null)
  useStudyTimer('language', 'errors', !!active)
  const open = errors.filter((e) => !e.resolved).reverse()
  const word = active?.kind === 'word' && active.ref ? content.byId.get(active.ref) : undefined
  return <Page title={t('Kişisel hata defteri', 'My mistake notebook')} sub={`${open.length} ${t('açık hata', 'open')} · ${errors.length - open.length} ${t('çözüldü', 'resolved')}`} back="/">
    {active && (word
      ? <Activity word={word} kind={pickKind(word, words.get(word.id))} onDone={(ok) => { if (ok) void app.resolveError(active); setActive(null) }} />
      : <Retry key={active.id} e={active} onClose={() => setActive(null)} />)}
    {!open.length && <p className="card">{t('Henüz açık hata yok.', 'No open mistakes.')}</p>}
    {!active && open.slice(0, 100).map((e) => <div key={e.id} className="card flex items-center gap-3 !p-3">
      <div className="flex-1"><span className="chip">{e.module}</span><p>{e.prompt}</p>{e.note && <p className="muted text-sm">{e.note}</p>}</div>
      <button type="button" className="btn" onClick={() => setActive(e)}>{t('Tekrar çalış', 'Retry')}</button>
    </div>)}
  </Page>
}

function Retry({ e, onClose }: { e: ErrorEntry; onClose: () => void }) {
  const app = useApp()
  const { t } = app
  const [text, setText] = useState('')
  const [res, setRes] = useState<boolean | null>(null)
  const target = e.correct.includes(' → ') ? e.correct.split(' → ')[1] : e.correct
  const check = () => {
    const ok = e.kind === 'speaking' ? canonical(text).includes(canonical(target)) : e.kind === 'dictation' ? textMatch(text, target) >= 0.85 : canonical(text) === canonical(target)
    setRes(ok)
    if (ok) void app.resolveError(e)
  }
  return <div className="card space-y-3">
    {e.kind === 'dictation' ? <Say text={e.correct} label={t('Dinle ve yaz', 'Listen and type')} className="btn" /> : <p className="text-lg">{e.prompt}</p>}
    <p className="muted text-sm">{t('Önceki cevabın', 'Your earlier answer')}: {e.answer || '—'}</p>
    {e.kind === 'speaking' && <p className="muted text-sm">{t('Doğru ifadeyi kullanarak cümleyi yeniden söyle/yaz.', 'Say it again using the correct form.')} {e.note}</p>}
    <textarea className="input" rows={2} value={text} onChange={(x) => { setText(x.target.value); setRes(null) }} aria-label="retry" />
    <Mic onResult={setText} />
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn" disabled={!text.trim()} onClick={check}>{t('Kontrol et', 'Check')}</button>
      <button type="button" className="btn-soft" onClick={() => { void app.resolveError(e); onClose() }}>{t('Anladım, kapat', 'Mark resolved')}</button>
      <button type="button" className="btn-soft" onClick={onClose}>✕</button>
    </div>
    {res !== null && <p className={res ? 'text-emerald-700' : 'text-rose-600'}>{res ? '✓ ' + t('Doğru', 'Correct') : `${t('Doğrusu', 'Correct answer')}: ${e.correct}`}</p>}
  </div>
}
