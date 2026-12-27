import { openDB, type IDBPDatabase } from 'idb'

export type Store = 'kv' | 'words' | 'patterns' | 'events' | 'errors' | 'results' | 'media'
let dbp: Promise<IDBPDatabase> | null = null

export function db() {
  dbp ??= openDB('english-mastery', 1, {
    upgrade(d) {
      d.createObjectStore('kv')
      d.createObjectStore('words', { keyPath: 'id' })
      d.createObjectStore('patterns', { keyPath: 'id' })
      for (const s of ['events', 'errors', 'results']) d.createObjectStore(s, { keyPath: 'id', autoIncrement: true })
      d.createObjectStore('media')
    },
  })
  return dbp
}

const SYNCED = ['words', 'patterns', 'events', 'errors', 'results'] as const

export async function exportAll() {
  const d = await db()
  const out: Record<string, unknown> = {}
  for (const s of SYNCED) out[s] = await d.getAll(s)
  const kv: Record<string, unknown> = {}
  for (const k of await d.getAllKeys('kv')) kv[String(k)] = await d.get('kv', k)
  out.kv = kv
  return out
}

export async function importAll(data: Record<string, any>) {
  if (!data || !data.kv || !SYNCED.every((s) => Array.isArray(data[s]))) throw new Error('Geçersiz yedek dosyası')
  const d = await db()
  const tx = d.transaction(['kv', ...SYNCED], 'readwrite')
  for (const s of SYNCED) {
    await tx.objectStore(s).clear()
    for (const row of data[s]) await tx.objectStore(s).put(row)
  }
  await tx.objectStore('kv').clear()
  for (const [k, v] of Object.entries(data.kv)) await tx.objectStore('kv').put(v, k)
  await tx.done
}
