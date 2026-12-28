import { api, serverStatus } from './api.ts'

const toBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export async function subscribePush(time: string, timezone: string) {
  if (!pushSupported()) throw new Error('Bu tarayıcı Web Push desteklemiyor. (iPhone/iPad: önce ana ekrana ekleyin.)')
  const status = await serverStatus(true)
  if (!status?.vapidPublicKey) throw new Error('Sunucu çalışmıyor; bildirim için sunucu gerekir.')
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Bildirim izni verilmedi.')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(status.vapidPublicKey) }))
  await api('push/subscribe', { subscription: sub.toJSON(), time, timezone })
}

export async function pushEndpoint() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription())?.endpoint ?? null
}
