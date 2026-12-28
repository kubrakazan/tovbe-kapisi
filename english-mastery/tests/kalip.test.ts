import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AGAIN_MS, buildIndex, cloze, counts, emptyItem, emptyState, gradeItem, kDue, kalipDay, learned, lemma, sameAnswer, usesAnchor, type KData } from '../src/lib/kalip.ts'

const data: KData = JSON.parse(readFileSync(new URL('../public/content/speaking-patterns-tr-en.json', import.meta.url), 'utf8'))
const ix = buildIndex(data)
const examples = ix.list.flatMap((x) => x.p.examples)

test('kalıp verisi: tam sayımlar ve benzersizlik', () => {
  assert.equal(data.days.length, 50)
  assert.equal(data.days.flatMap((d) => d.sections).length, 250)
  for (const d of data.days) {
    assert.equal(d.sections.flatMap((s) => s.patterns).length, 20)
    for (const s of d.sections) assert.equal(s.patterns.length, 4)
  }
  assert.equal(new Set(ix.list.map((x) => x.p.id)).size, 1000)
  for (const x of ix.list) assert.equal(x.p.examples.length, 5)
  assert.equal(new Set(examples.map((e) => e.id)).size, 5000)
  assert.equal(new Set(examples.map((e) => e.english)).size, 5000)
  assert.equal(new Set(data.vocabulary.map((v) => v.word.toLowerCase())).size, 339)
})

test('segments birleşince english ile aynı; anlam ve etiket dolu', () => {
  for (const e of examples) {
    assert.equal(e.segments.map((s) => s.text).join(''), e.english, e.id)
    assert.ok(e.turkish && e.usageLabel, e.id)
    const c = cloze(e)
    assert.equal(c.before + c.answer + c.after, e.english, e.id)
    assert.ok(c.answer, e.id)
  }
})

test('kelime sayımı çekimli hâlleri sözlüğe bağlar', () => {
  assert.equal(lemma('students', ix.vocab), 'student')
  assert.equal(lemma('children', ix.vocab), 'child')
  const all = new Set(ix.list.flatMap((x) => x.words))
  assert.ok(all.size >= 320 && all.size <= 339, `bağlanan eşsiz kelime: ${all.size}`)
})

test('tekrar aralıkları 1,3,7,14,30; yanlış erken gelir', () => {
  const day = 86_400_000
  let t = new Date('2027-01-01T10:00:00')
  let i = emptyItem()
  for (const days of [1, 3, 7, 14, 30, 30]) {
    i = gradeItem(i, 'good', t)
    assert.equal(Math.round((i.due - +t) / day), days)
    t = new Date(i.due + 1000)
  }
  const bad = gradeItem(i, 'again', t)
  assert.equal(bad.due - +t, AGAIN_MS)
  assert.equal(bad.step, 0)
  // aynı gün tekrar "iyi" demek aralığı şişirmez
  const a = gradeItem(emptyItem(), 'good', t)
  assert.equal(gradeItem(a, 'good', t).due, a.due)
  const s = { ...emptyState(), items: { P0001: bad } }
  assert.deepEqual(kDue(s, +t), [])
  assert.deepEqual(kDue(s, +t + AGAIN_MS), ['P0001'])
})

test('öğrenildi: görmek yetmez, hatırlama + kendi cümlen', () => {
  const s = emptyState()
  s.items.P0001 = { ...emptyItem(), seen: '2027-01-01' }
  assert.equal(counts(ix, s).met.patterns, 1)
  assert.equal(counts(ix, s).learned.patterns, 0)
  s.items.P0001 = { ...gradeItem(s.items.P0001, 'good'), own: ['I want to teach.'] }
  assert.ok(learned(s.items.P0001))
  assert.ok(learned({ ...s.items.P0001, made: true, own: [] }), 'metin silinince ilerleme kalmalı')
  assert.equal(counts(ix, s).learned.patterns, 1)
  assert.equal(kalipDay({ ...s, start: '2027-01-01' }, '2027-01-03'), 3)
})

test('cevap denetimi: kısaltma ve noktalama', () => {
  assert.ok(sameAnswer("i'd like to go home", 'I would like to go home.'))
  assert.ok(sameAnswer('He will not want to go home', "He won't want to go home."))
  assert.ok(!sameAnswer('He wants to go', 'She wants to go.'))
  assert.ok(!sameAnswer('', ''))
  assert.ok(usesAnchor('She is trying to learn French', 'I try to + verb'))
  assert.ok(!usesAnchor('I like tea', 'I want to + verb'))
})
