import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/store.tsx'
import { Page, WordPopup } from '../components/ui.tsx'
import { Session } from '../components/session.tsx'
import { LEVELS } from '../lib/content.ts'
import { STATUS_LABEL, status } from '../lib/srs.ts'
import { shuffle } from '../lib/util.ts'

export function NewWords() {
  const app = useApp()
  const { t, content, words, today, target } = app
  const [batch, setBatch] = useState<string[] | null>(null)
  const learnedToday = [...words.values()].filter((p) => p.introduced === today).length
  const left = Math.max(0, target.n - learnedToday)
  const queue = content.core.filter((w) => !words.has(w.id))
  return (
    <Page title={t('Yeni kelimeler', 'New words')} sub={`${t('Bugün', 'Today')}: ${learnedToday} / ${target.n} · ${target.reason}`} back="/">
      {batch ? <Session mode="learn" strand="language" words={batch.map((id) => content.byId.get(id)!)} done={
        <button type="button" className="btn" onClick={() => { if (left === 0) void app.markDone(today, 'words'); setBatch(null) }}>{t('Devam', 'Continue')}</button>} />
        : <div className="card space-y-3 text-center">
          {left > 0 && queue.length ? <>
            <p>{t(`Bugün ${left} yeni kelime kaldı. Kartlar 10'arlı setler hâlinde gelir.`, `${left} new words left today, in sets of 10.`)}</p>
            <button type="button" className="btn" onClick={() => setBatch(queue.slice(0, Math.min(10, left)).map((w) => w.id))}>{t('Başla', 'Start')}</button>
          </> : <>
            <p>✓ {t('Bugünkü yeni kelime hedefi tamam.', "Today's new-word goal is done.")}</p>
            {queue.length > 0 && <button type="button" className="btn-soft" onClick={() => setBatch(queue.slice(0, 10).map((w) => w.id))}>{t('10 kelime daha', '10 more')}</button>}
          </>}
          <Link to="/dictionary" className="btn-soft">{t('Tüm kelimelere göz at', 'Browse all words')}</Link>
        </div>}
    </Page>
  )
}

export function Review() {
  const app = useApp()
  const { t, content, due, today } = app
  const [batch, setBatch] = useState<string[] | null>(null)
  const ids = due.map((p) => p.id).filter((id) => content.byId.has(id))
  return (
    <Page title={t('Aktif tekrar', 'Active review')} sub={t(`${ids.length} kelime tekrar bekliyor. Yanlış yaptıkların önce gelir.`, `${ids.length} words due; missed ones first.`)} back="/">
      {batch ? <Session mode="review" strand="fluency" words={batch.map((id) => content.byId.get(id)!)} done={
        <button type="button" className="btn" onClick={() => { void app.markDone(today, 'review'); setBatch(null) }}>{t('Devam', 'Continue')}</button>} />
        : <div className="card space-y-3 text-center">
          {ids.length ? <button type="button" className="btn" onClick={() => setBatch(ids.slice(0, 40))}>{t('Tekrara başla', 'Start review')} ({Math.min(40, ids.length)})</button>
            : <>
              <p>{t('Şu an vadesi gelen kelime yok.', 'Nothing is due right now.')}</p>
              {app.words.size > 0 && <button type="button" className="btn-soft" onClick={() => setBatch(shuffle([...app.words.keys()].filter((id) => content.byId.has(id))).slice(0, 20))}>{t('Hız turu (akıcılık)', 'Fluency round')}</button>}
              <button type="button" className="btn-soft" onClick={() => app.markDone(today, 'review')}>{t('Tamamlandı say', 'Mark as done')}</button>
              <Link to="/words" className="btn">{t('Yeni kelimelere geç', 'Learn new words')}</Link>
            </>}
        </div>}
    </Page>
  )
}

export function Dictionary() {
  const { t, content, words } = useApp()
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('')
  const [st, setSt] = useState('')
  const [open, setOpen] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return content.words.filter((w) => (!level || w.lv === level) && (!s || w.w.toLowerCase().includes(s) || w.tr.toLocaleLowerCase('tr').includes(s)))
  }, [q, level, content])
  const filtered = st ? list.filter((w) => status(words.get(w.id)) === st) : list
  return (
    <Page title={t('Kelime kütüphanesi', 'Word library')} sub={`${filtered.length} / ${content.words.length}`} back="/levels">
      <input className="input" placeholder={t('İngilizce veya Türkçe ara…', 'Search…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label="search" />
      <div className="flex gap-2">
        <select className="input" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="level">
          <option value="">{t('Tüm seviyeler', 'All levels')}</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select className="input" value={st} onChange={(e) => setSt(e.target.value)} aria-label="status">
          <option value="">{t('Tüm durumlar', 'All states')}</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{t(...v)}</option>)}
        </select>
      </div>
      <ul className="card divide-y divide-slate-100 !p-2 dark:divide-slate-800">
        {filtered.slice(0, 100).map((w) => <li key={w.id}>
          <button type="button" className="flex w-full cursor-pointer items-center gap-3 p-2 text-left" onClick={() => setOpen(w.w)}>
            {w.img ? <img src={w.img.file} alt="" loading="lazy" className="h-10 w-14 rounded-lg object-cover" /> : <span className="h-10 w-14" />}
            <span className="flex-1"><b>{w.w}</b> <span className="muted">— {w.tr}{w.auto ? ' *' : ''}</span></span>
            <span className="chip">{w.lv}</span>
          </button>
        </li>)}
      </ul>
      {filtered.length > 100 && <p className="muted text-center text-sm">{t('İlk 100 sonuç gösteriliyor; aramayı daraltın.', 'Showing the first 100 results.')}</p>}
      <p className="muted text-xs">* {t('otomatik sözlük çevirisi (doğrulanmadı)', 'automatic dictionary translation (unverified)')}</p>
      {open && <WordPopup token={open} onClose={() => setOpen('')} />}
    </Page>
  )
}
