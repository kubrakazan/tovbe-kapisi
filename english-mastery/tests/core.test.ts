import test from 'node:test'
import assert from 'node:assert/strict'
import { newProgress, review, status, Rating, dueQueue } from '../src/lib/srs.ts'
import { plan, strandMinutes, newWordTarget, currentDay } from '../src/lib/planner.ts'
import { textMatch, diffWords, dateKey } from '../src/lib/util.ts'
import { checkGrammar, checkSentence, frameAnchor } from '../src/lib/check.ts'

const DAY = 86_400_000
const t0 = new Date('2026-01-01T09:00:00')

test('merdiven: aynı gün, sonra ~1, 3, 7, 14, 28 gün', () => {
  let p = newProgress('a', t0), now = t0
  const gaps: number[] = []
  for (let i = 0; i < 6; i++) {
    p = review(p, Rating.Good, 'recall', now)
    gaps.push(p.card.scheduled_days)
    now = new Date(p.card.due + 1000)
  }
  assert.equal(gaps[0], 0)
  ;[1, 3, 7, 14, 28].forEach((base, i) => assert.ok(gaps[i + 1] >= Math.floor(base * 0.5) && gaps[i + 1] <= Math.ceil(base * 1.5), `${base}: ${gaps}`))
})

test('yanlış cevap kelimeyi kısa sürede geri getirir ve öne alır', () => {
  let p = review(newProgress('a', t0), Rating.Good, 'recall', t0)
  p = review(p, Rating.Again, null, new Date(+t0 + DAY))
  assert.equal(status(p), 'review_needed')
  assert.ok(p.card.due - (+t0 + DAY) <= 10 * 60_000)
  const other = review(newProgress('b', t0), Rating.Good, 'recall', t0)
  assert.equal(dueQueue([other, p], +t0 + 3 * DAY)[0].id, 'a')
})

test('yalnızca görmek veya aynı gün tekrar kalıcı öğrenme sayılmaz', () => {
  let p = newProgress('a', t0)
  assert.equal(status(p), 'new')
  for (let i = 0; i < 10; i++) p = review(p, Rating.Easy, 'recall', new Date(+t0 + i * 1000))
  assert.notEqual(status(p), 'mastered')
})

test('kalıcı öğrenme hatırlama + dinleme + kullanım ister', () => {
  const run = (ev: ('recall' | 'listening' | 'use')[]) => {
    let p = newProgress('a', t0), now = t0
    for (let i = 0; i < 9; i++) { p = review(p, Rating.Good, ev[i % ev.length], now); now = new Date(p.card.due + 1000) }
    return status(p)
  }
  assert.equal(run(['recall']), 'remembering')
  assert.equal(run(['recall', 'listening', 'use']), 'mastered')
})

test('yoğun planda 120 dk ve dört alan eşit; standart 90 dk', () => {
  for (const [mode, total] of [['intense', 120], ['standard', 90], ['quick', 32]] as const) {
    const blocks = plan(mode, 1)
    assert.equal(blocks.reduce((s, x) => s + x.minutes, 0), total, mode)
  }
  const m = strandMinutes(plan('intense', 1).flatMap((x) => Object.entries(x.split).map(([strand, min]) => ({ ts: 0, date: '', module: '', strand: strand as never, seconds: min! * 60 }))))
  assert.deepEqual(Object.values(m), [30, 30, 30, 30])
})

test('yeni kelime sayısı başarıya ve birikime göre ayarlanır', () => {
  const mk = (ok: number) => Array.from({ length: 50 }, (_, i) => ({ ts: i, date: '', skill: 'vocab' as const, ok: i < ok, review: true }))
  assert.equal(newWordTarget('intense', [], 0).n, 40)
  assert.equal(newWordTarget('intense', mk(20), 0).n, 20)
  assert.equal(newWordTarget('intense', mk(48), 300).n, 10)
})

test('gün hesabı 1..30', () => {
  assert.equal(currentDay('2026-01-01', '2026-01-01'), 1)
  assert.equal(currentDay('2026-01-01', '2026-01-08'), 8)
  assert.equal(currentDay('2026-01-01', '2026-06-01'), 30)
  assert.match(dateKey(t0), /^2026-01-01$/)
})

test('metin eşleşmesi kısaltmaları tanır', () => {
  assert.equal(textMatch("I'm here", 'I am here'), 1)
  assert.ok(textMatch('I want a coffee', 'I want to learn English') < 0.5)
  assert.deepEqual(diffWords('I want coffee', 'I want a coffee').map((x) => x.ok), [true, true, false, true])
})

test('kural tabanlı kontrol tipik hataları bulur, doğruları rahat bırakır', () => {
  assert.equal(checkGrammar('I am agree with you').length, 1)
  assert.equal(checkGrammar('She go to school').length, 1)
  assert.equal(checkGrammar('Does she go to school?').length, 0)
  assert.equal(checkGrammar('I want go home').length, 1)
  assert.equal(checkGrammar('I am a teacher and I agree.').length, 0)
  assert.ok(checkSentence('I want to visit Toronto.', frameAnchor('I want to + verb')).ok)
  assert.ok(!checkSentence('Hello there', ['apple']).ok)
})
