import { api } from './api.ts'
import { HOSTED } from './env.ts'
import { db } from './db.ts'

export interface SpeakOpts { accent?: 'US' | 'UK'; rate?: number; voice?: number; provider?: 'browser' | 'openai' | 'elevenlabs' }
let defaults: SpeakOpts = { accent: 'US', rate: 1, provider: 'browser' }
export const setSpeechDefaults = (d: SpeakOpts) => { defaults = d }

export const hasTTS = () => typeof speechSynthesis !== 'undefined'
export function voicesFor(accent: 'US' | 'UK') {
  if (!hasTTS()) return []
  const lang = accent === 'US' ? 'en-US' : 'en-GB'
  return speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-') === lang)
}
let current: HTMLAudioElement | null = null
let token = 0
export function stopSpeaking() {
  token++
  current?.pause()
  if (hasTTS()) speechSynthesis.cancel()
}

export async function speak(text: string, opts: SpeakOpts = {}): Promise<void> {
  const o = { ...defaults, ...opts }
  stopSpeaking()
  const mine = token
  if (o.provider && o.provider !== 'browser') {
    try {
      const key = `tts:${o.provider}:${o.accent}:${o.voice ?? 0}:${text}`
      let blob: Blob | undefined = await (await db()).get('media', key)
      if (!blob) {
        blob = await api<Blob>('tts', { provider: o.provider, text, accent: o.accent, voice: o.voice ?? 0 })
        await (await db()).put('media', blob, key)
      }
      if (mine !== token) return
      current = new Audio(URL.createObjectURL(blob))
      current.playbackRate = o.rate ?? 1
      await current.play()
      await new Promise<void>((res) => { current!.onended = current!.onpause = () => res() })
      return
    } catch { /* sunucu sesi yoksa tarayıcı sesine düş */ }
  }
  if (!hasTTS() || mine !== token) return
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    const list = voicesFor(o.accent ?? 'US')
    const preferred = list.filter((v) => /Samantha|Daniel|Google|Natural|Alex|Karen/i.test(v.name))
    const pool = preferred.length ? preferred : list
    if (pool.length) u.voice = pool[(o.voice ?? 0) % pool.length]
    u.lang = o.accent === 'UK' ? 'en-GB' : 'en-US'
    u.rate = o.rate ?? 1
    u.pitch = o.voice ? 0.85 : 1
    const done = () => { clearTimeout(timer); resolve() }
    // bazı tarayıcılar onend göndermiyor; güvenlik süresi
    const timer = setTimeout(done, 2500 + (text.split(/\s+/).length * 650) / u.rate)
    u.onend = u.onerror = done
    speechSynthesis.speak(u)
  })
}

const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined
export const hasSTT = () => !HOSTED && !!SR

/** Tarayıcı konuşma tanıma. Yalnızca metin döndürür; telaffuz puanı değildir. */
export function recognize(opts: { accent?: 'US' | 'UK'; continuous?: boolean; onText?: (t: string) => void } = {}) {
  const r = new SR()
  r.lang = (opts.accent ?? defaults.accent) === 'UK' ? 'en-GB' : 'en-US'
  r.continuous = !!opts.continuous
  r.interimResults = true
  let text = ''
  const done = new Promise<string>((resolve, reject) => {
    r.onresult = (e: any) => {
      text = Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join(' ')
      opts.onText?.(text)
    }
    r.onerror = (e: any) => (e.error === 'no-speech' || e.error === 'aborted' ? resolve(text) : reject(new Error(
      e.error === 'not-allowed' ? 'Mikrofon izni verilmedi.' : `Konuşma tanıma hatası: ${e.error}`)))
    r.onend = () => resolve(text)
  })
  r.start()
  return { stop: () => r.stop(), done }
}

export const canRecord = () => !HOSTED && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export async function record(): Promise<() => Promise<Blob>> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const rec = new MediaRecorder(stream)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => chunks.push(e.data)
  rec.start()
  return () => new Promise((resolve) => {
    rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); resolve(new Blob(chunks, { type: rec.mimeType })) }
    rec.stop()
  })
}

/** Azure telaffuz değerlendirmesi için 16 kHz mono WAV (Web Audio API). */
export async function toWav16k(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext()
  const src = await ctx.decodeAudioData(await blob.arrayBuffer())
  await ctx.close()
  const off = new OfflineAudioContext(1, Math.ceil(src.duration * 16000), 16000)
  const node = off.createBufferSource()
  node.buffer = src
  node.connect(off.destination)
  node.start()
  const data = (await off.startRendering()).getChannelData(0)
  const view = new DataView(new ArrayBuffer(44 + data.length * 2))
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF'); view.setUint32(4, 36 + data.length * 2, true); str(8, 'WAVEfmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 16000, true); view.setUint32(28, 32000, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, data.length * 2, true)
  data.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true))
  return new Blob([view], { type: 'audio/wav' })
}
