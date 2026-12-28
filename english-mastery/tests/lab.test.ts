import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PATTERN_LADDER, join, patternStatus, pick, thinkSeconds, usesPattern, checkable } from '../src/lib/lab.ts'
import { newProgress, review, Rating } from '../src/lib/srs.ts'
import { checkGrammar } from '../src/lib/check.ts'
import type { Pattern, ResultEvent } from '../src/lib/types.ts'

const all: Pattern[] = JSON.parse(readFileSync(new URL('../public/content/patterns.json', import.meta.url), 'utf8'))
const by = (frame: string) => all.find((p) => p.frame === frame)!

test('içerik: ≥300 kalıp, her birinde ≥15 örnek, toplam ≥4500', () => {
  assert.ok(all.length >= 300)
  assert.ok(all.every((p) => p.ex.length >= 15 && p.mistake && p.ask && p.ex[p.ans]))
  assert.ok(all.reduce((s, p) => s + p.ex.length, 0) >= 4500)
})

test('kalıp denetimi: çoğu kalıp doğrulanabilir; ilgisiz cümle reddedilir, özne farkı kabul edilir', () => {
  const n = all.filter(checkable).length
  assert.ok(n >= all.length * 0.75, `doğrulanabilen: ${n}/${all.length}`)
  assert.equal(usesPattern('Bananas are yellow.', by('I want to + fiil')), false)
  assert.equal(usesPattern('She wants to learn French.', by('I want to + fiil')), true)
})

test('kurucu yalnızca yazılmış örnekleri seçer', () => {
  const p = by("Let me + fiil")
  const v = p.ex[5].parts[1]
  assert.equal(p.ex[pick(p, 0, 1, v)].parts[1], v)
})

test('örnek hata: Do you think', () => {
  const [a] = checkGrammar('You think any foreign people understand me?')
  assert.equal(a.fix, 'Do you think')
  assert.equal(a.pattern, 'Do you think + özne + fiil?')
  assert.ok(by(a.pattern!))
  assert.equal(checkGrammar('Do you think people can understand my English?').length, 0)
})

test('ustalık yalnızca okumayla oluşmaz; farklı günlerde bağımsız kullanım ister', () => {
  assert.equal(patternStatus(undefined, true), 'seen')
  let x = newProgress('p1', new Date(2027, 0, 1))
  for (const [day, ev] of [[1, 'use'], [2, 'recall'], [5, 'use'], [12, 'speaking']] as const)
    x = review(x, Rating.Good, ev, new Date(2027, 0, day, 20), PATTERN_LADDER)
  assert.equal(patternStatus(x), 'mastered')
})

test('düşünme süresi 15 sn başlar, doğru cevaplarla kısalır', () => {
  const r = (ok: boolean): ResultEvent => ({ ts: 0, date: '', skill: 'speaking', ok, ms: 5000 })
  assert.equal(thinkSeconds([]), 15)
  assert.equal(thinkSeconds(Array(12).fill(r(true))), 12)
  assert.equal(thinkSeconds(Array(12).fill(r(false))), 15)
})
