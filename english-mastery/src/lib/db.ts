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
    terminated() { dbp = null },
  }).catch((e) => { dbp = null; throw e })
  return dbp
}

/** iPhone'da IndexedDB bağlantısı kopabilir: yazma hata verir veya hiç bitmez. Arayüz buna takılmasın diye
 *  süre sınırı konur ve yeni bağlantıyla bir kez daha denenir; çağırana asla hata fırlatılmaz. */
export async function write<T>(job: (d: IDBPDatabase) => Promise<T>, ms = 1500): Promise<T | undefined> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([db().then(job), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('kayıt zaman aşımı')), ms) })])
    } catch (e) {
      console.warn('Kayıt yapılamadı', e)
      dbp = null
    } finally { clearTimeout(timer) }
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('save-failed'))
  return undefined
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
