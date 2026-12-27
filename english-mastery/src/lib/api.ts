import { HOSTED } from './env.ts'

export interface ServerStatus { anthropic: boolean; openai: boolean; elevenlabs: boolean; azure: boolean; vapidPublicKey: string | null }

export async function api<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const r = await fetch('/api/' + path, {
    method: method ?? (body === undefined ? 'GET' : 'POST'), credentials: 'same-origin',
    headers: body instanceof Blob ? { 'Content-Type': body.type } : body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body),
  })
  if (!r.headers.get('content-type')?.match(/json|audio|image/)) throw new Error('Sunucu bağlı değil')
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Hata ${r.status}`)
  return (r.headers.get('content-type')!.includes('json') ? r.json() : r.blob()) as Promise<T>
}

let status: Promise<ServerStatus | null> | null = null
export const serverStatus = (fresh = false) => {
  if (HOSTED) return Promise.resolve(null)
  if (fresh || !status) status = api<ServerStatus>('status').catch(() => null)
  return status
}
