import { useEffect, useState } from 'react'
import { useApp } from '../../lib/store.tsx'
import { Page, Say } from '../../components/ui.tsx'
import { hasTTS } from '../../lib/speech.ts'
import { gradeItem, loadKalip, readyKalip, type Grade, type KExample, type KIndex, type Role } from '../../lib/kalip.ts'

export function useKalip() {
  const [ix, setIx] = useState<KIndex | null>(readyKalip)
  const [error, setError] = useState('')
  useEffect(() => { loadKalip().then(setIx).catch((e) => setError(e.message)) }, [])
  return { ix, error }
}

export function Loading({ error }: { error: string }) {
  const { t } = useApp()
  return <Page title={t('Kalıp Laboratuvarı', 'Pattern Lab 1000')} back="/"><p className="card">{error || t('1000 kalıp yükleniyor…', 'Loading…')}</p></Page>
}

// renk + alt çizgi: renk ayırt edilemese de roller okunur
const ROLE: Record<Role, string> = {
  plain: '',
  pattern: 'font-semibold text-blue-700 dark:text-blue-300',
  vocabulary: 'font-semibold text-orange-700 underline decoration-dotted underline-offset-4 dark:text-orange-300',
  both: 'font-semibold text-blue-700 underline decoration-2 underline-offset-4 dark:text-blue-300',
}
const ROLE_NAME: Record<Role, string> = { plain: '', pattern: 'kalıp', vocabulary: 'hedef kelime', both: 'kalıp ve hedef kelime' }

export const Segments = ({ e }: { e: KExample }) => <span lang="en" data-testid="english">
  {e.segments.map((s, i) => <span key={i} className={ROLE[s.role]} title={ROLE_NAME[s.role] || undefined}>{s.text}</span>)}
</span>

export const Legend = () => <p className="flex flex-wrap items-center gap-3 text-xs">
  <span className={ROLE.pattern}>kalıp</span><span className={ROLE.vocabulary}>hedef kelime</span><span className={ROLE.both}>ikisi birden</span><span className="chip">zaman / kullanım</span>
</p>

export function Voice({ text, slow = true }: { text: string; slow?: boolean }) {
  if (!hasTTS()) return null
  return <span className="flex gap-1"><Say text={text} />{slow && <Say text={text} label="🐢" opts={{ rate: 0.6 }} />}</span>
}
export function NoVoice() {
  const { t } = useApp()
  return hasTTS() ? null : <p className="muted text-sm">{t('Bu tarayıcıda seslendirme yok; yazılı çalışma aynen kullanılabilir.', 'No speech synthesis here; written practice works.')}</p>
}

export const GRADES: [Grade, string, string, string][] = [['again', 'Tekrar et', 'Again', '10 dk'], ['hard', 'Zor', 'Hard', 'aynı aralık'], ['good', 'İyi', 'Good', 'ileri'], ['easy', 'Kolay', 'Easy', 'iki adım ileri']]

export function Rate({ id, onDone }: { id: string; onDone?: (g: Grade) => void }) {
  const { t, updateKalipItem, result } = useApp()
  return <div className="space-y-1">
    <p className="muted text-sm">{t('Hatırlaman nasıldı? Cevabına göre tekrar günü belirlenir (1, 3, 7, 14, 30 gün).', 'How well did you recall? This sets the next review.')}</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{GRADES.map(([g, tr, en, hint]) =>
      <button key={g} type="button" className={g === 'again' ? 'btn-soft !bg-rose-100 dark:!bg-rose-950' : g === 'good' ? 'btn-green' : 'btn-soft'} title={hint}
        onClick={async () => { await updateKalipItem(id, (i) => gradeItem(i, g)); await result('sentence', g !== 'again', true); onDone?.(g) }}>{t(tr, en)}</button>)}</div>
  </div>
}
