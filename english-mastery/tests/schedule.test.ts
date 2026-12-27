import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore
import { dueNotifications, localNow } from '../server/schedule.mjs'

const base = { time: '21:00', timezone: 'Europe/Istanbul', progress: {}, sent: {} }
const at = (utc: string) => new Date(utc)

test('yerel saat Europe/Istanbul (UTC+3)', () => assert.equal(localNow('Europe/Istanbul', at('2027-01-05T18:00:00Z')).minutes, 21 * 60))
test('saat gelmeden bildirim yok', () => assert.equal(dueNotifications(base, at('2027-01-05T17:59:00Z')).length, 0))
test('saatinde ders bildirimi, bir kez', () => {
  const n = dueNotifications({ ...base, progress: { due: 12 } }, at('2027-01-05T18:00:00Z'))
  assert.deepEqual(n.map((x: any) => x.tag), ['lesson', 'review'])
  assert.equal(dueNotifications({ ...base, sent: { lesson: '2027-01-05' } }, at('2027-01-05T18:01:00Z')).length, 0)
})
test('iki saat sonra eksik görev', () => assert.equal(dueNotifications(base, at('2027-01-05T20:00:00Z'))[0].tag, 'incomplete'))
test('pazar günü haftalık rapor', () => assert.ok(dueNotifications({ ...base, progress: { weekMinutes: 300, openErrors: 2 } }, at('2027-01-10T18:00:00Z')).some((x: any) => x.tag === 'weekly')))
