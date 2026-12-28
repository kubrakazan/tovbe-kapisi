import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, useStudyTimer } from '../../lib/store.tsx'
import { Page } from '../../components/ui.tsx'
import { accuracy, errorPatterns, join, patternStatus } from '../../lib/lab.ts'
import { shuffle } from '../../lib/util.ts'
import type { Pattern } from '../../lib/types.ts'
import Conversation from '../lab/Conversation.tsx'
import { sayOf } from '../lab/shared.tsx'

/** Bugünün kişisel kalıpları: tekrarlanan hatalar → konuşmalardan çıkanlar → programdaki sıradakiler. Yeni kalıp sayısı başarıya göre. */
function useLesson() {
  const app = useApp()
  const { content, errors, personal, patterns, results } = app
  const acc = accuracy(results)
  const n = acc === null || acc < 50 ? 3 : acc < 75 ? 5 : 7
  const get = (id: string) => content.patterns.find((p) => p.id === id)!
  const fromMe = [...new Set([...errorPatterns(errors).map((x) => x.id), ...[...personal].reverse()])].map(get)
    .filter((p): p is Pattern => !!p && patternStatus(patterns.get(p.id)) !== 'mastered').slice(0, 5)
  const fresh = content.patterns.filter((p) => p.day > 0 && !patterns.has(p.id) && !fromMe.includes(p)).slice(0, n)
  return { app, acc, n, fromMe, fresh, ids: [...fromMe, ...fresh].slice(0, 10) }
}

const GRAMMAR: [RegExp, string][] = [[/geçmiş/i, 'past-simple'], [/\bdo\b|does|Soru/i, 'questions'], [/edat|to\b|for\b|at\b/i, 'prepositions'], [/will|gelecek/i, 'future'], [/-ing/i, 'present-continuous']]

export default function TutorToday() {
  const { app, acc, n, fromMe, fresh, ids } = useLesson()
  const { t, content, errors, days, today, sessions, target } = app
  const done = days[`tutor-${today}`] ?? {}
  const open = errors.filter((e) => !e.resolved)
  const worst = [...open].sort((a, b) => (b.count ?? 1) - (a.count ?? 1))
  const hint = worst.map((e) => e.note ?? '').join(' ')
  const grammar = content.grammar.find((g) => GRAMMAR.some(([re, k]) => re.test(hint) && g.id.includes(k))) ?? content.grammar[0]
  const vocab = [...new Map(sessions.slice(-5).flatMap((s) => s.vocabulary).map((v) => [v.word, v])).values()].slice(0, 8)
  const q = ids.map((p) => p.id).join(',')
  const step = (part: string, to: string, title: string, sub: string) => <Link to={to} className="card flex items-center gap-3 !p-3"><span className="text-xl">{done[part] ? '✅' : '○'}</span><span><b>{title}</b><span className="muted block text-sm">{sub}</span></span></Link>
  return <Page title={t('Bugünkü kişisel dersim', "Today's personal lesson")} sub={`${acc === null ? t('Henüz yeterli ölçüm yok', 'No data yet') : `${t('Son doğruluk', 'Accuracy')} %${acc}`} · ${n} ${t('yeni kalıp', 'new patterns')} · ${target.n} ${t('yeni kelime hedefi', 'new words')}`} back="/tutor">
    <section className="card space-y-1"><h2>{t('Yeni kelimeler', 'New words')}</h2>
      {vocab.map((v) => <p key={v.word} className="text-sm"><b>{v.word}</b> — {v.tr}</p>)}<Link to="/words" className="btn-soft">{t('Kelime çalış', 'Study words')}</Link></section>
    <section className="card space-y-1"><h2>{t('Senin konuşmalarından ve hatalarından', 'From your speech')}</h2>
      {fromMe.length ? fromMe.map((p) => <Link key={p.id} to={`/lab/p/${p.id}`} className="block"><b>{p.frame}</b> <span className="muted text-sm">{p.tr}</span></Link>) : <p className="muted">{t('Henüz yok: stüdyoda bir konuşma yap.', 'Nothing yet: record a speech.')}</p>}</section>
    <section className="card space-y-1"><h2>{t('Yeni konuşma kalıpları', 'New patterns')}</h2>{fresh.map((p) => <Link key={p.id} to={`/lab/p/${p.id}`} className="block"><b>{p.frame}</b> <span className="muted text-sm">{p.tr}</span></Link>)}</section>
    <section className="card space-y-1"><h2>{t('Önceki hataların', 'Past mistakes')}</h2>
      {worst.slice(0, 5).map((e) => <p key={e.id} className="text-sm">{(e.count ?? 1) > 1 && `${e.count}× `}<span className="text-rose-600">{e.answer}</span> → {e.correct}</p>)}
      <Link to="/errors" className="btn-soft">{open.length} {t('açık hata', 'open mistakes')}</Link></section>
    {grammar && step('grammar', `/grammar/${grammar.id}`, t('Kişisel dil bilgisi', 'Grammar'), grammar.titleTr)}
    {step('podcast', `/lab/scene/1?kind=podcast&ids=${q}`, t('Kişisel podcast', 'Podcast'), t('Bugünkü kalıplarınla', 'With today’s patterns'))}
    {step('scene', `/lab/scene/1?ids=${q}`, t('Kişisel sahne', 'Scene'), t('Altyazılı, rol yapmalı', 'With role-play'))}
    {step('shadow', `/lab/scene/1?kind=podcast&mode=repeat&ids=${q}`, 'Shadowing', t('Aynı cümleler', 'Same sentences'))}
    {step('talk', '/tutor/talk', t('Karşılıklı sesli konuşma', 'Conversation'), t('Kalıpların sohbete katılır', 'Your patterns come back'))}
    {step('speech', '/tutor/speak?secs=60', t('Doğaçlama anlatım', 'Free talk'), '1 dk')}
    {step('eval', '/tutor/today/eval', t('Gün sonu değerlendirmesi', 'End-of-day check'), t('Bugünkü kalıplardan sorular', 'Questions'))}
  </Page>
}

export function TutorEval() {
  const { app, ids } = useLesson()
  const [questions] = useState(() => shuffle(ids).slice(0, 8).map((p) => sayOf(p, Math.floor(Math.random() * p.ex.length))).map((x) => ({ ...x, model: join(x.p.ex.find((e) => e.tr === x.tr)!.parts) })))
  useStudyTimer('fluency', 'patterns')
  return <Page title={app.t('Gün sonu değerlendirmesi', 'End-of-day check')} back="/tutor/today">
    <Conversation questions={questions} onDone={() => void app.markDone(`tutor-${app.today}`, 'eval')} />
  </Page>
}
