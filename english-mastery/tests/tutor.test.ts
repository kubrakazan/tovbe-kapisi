import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyzeLocal, toPatterns, TOPICS, type AiAnalysis } from '../src/lib/tutor.ts'
import { CONFUSIONS } from '../src/lib/confusions.ts'
import type { Pattern } from '../src/lib/types.ts'

const all: Pattern[] = JSON.parse(readFileSync(new URL('../public/content/patterns.json', import.meta.url), 'utf8'))

test('örnek cümle: talk him → talk to him, kalıp ve 15 örnek', () => {
  const r = analyzeLocal('I want to talk him in English.', all)
  assert.equal(r.corrected, 'I want to talk to him in English.')
  const p = all.find((x) => x.id === r.patternIds[0])!
  assert.equal(p.frame, 'I want to talk to + kişi')
  assert.ok(p.ex.length >= 15)
  assert.ok(!r.strengths.some((x) => /already|lost|never|been to/.test(x)), r.strengths.join())
})
test('anahtarsız analiz doğal/basit sürüm uydurmaz', () => {
  const r = analyzeLocal('I am happy.', all)
  assert.equal(r.natural, undefined)
  assert.equal(r.fixes.length, 0)
})
test('15 örnekten az yapay zekâ kalıbı kütüphaneye eklenmez', () => {
  const ex = (n: number) => Array.from({ length: n }, (_, i) => ({ fixed: 'I tend to', variable: `verb${i}`, tr: 'x' }))
  const make = (n: number) => ({ patterns: [{ frame: 'I tend to + fiil', tr: '', use: '', logic: '', category: 'x', mistakeWrong: '', mistakeWhy: '', question: 'q', questionTr: 's', examples: ex(n) }] }) as unknown as AiAnalysis
  assert.equal(toPatterns(make(9), all, 1).length, 0)
  assert.equal(toPatterns(make(15), all, 1)[0].ex.length, 15)
})
test('karıştırılan kelimeler: 11 grup, her soru kendi grubundan', () => {
  assert.equal(CONFUSIONS.length, 11)
  for (const c of CONFUSIONS) for (const [s, a] of c.quiz) assert.ok(s.includes('___') && c.words.some((w) => w.w === a), `${c.id}: ${s}`)
  assert.equal(TOPICS.length, 13)
})
