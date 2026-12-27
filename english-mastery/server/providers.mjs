// Sağlayıcı katmanı. Anahtarlar yalnızca sunucu ortam değişkenlerinden okunur.
import Anthropic from '@anthropic-ai/sdk'

const env = process.env
export const configured = () => ({
  anthropic: !!env.ANTHROPIC_API_KEY, openai: !!env.OPENAI_API_KEY, elevenlabs: !!env.ELEVENLABS_API_KEY,
  azure: !!(env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION),
})
export class ProviderError extends Error {
  constructor(message, status = 502) { super(message); this.status = status }
}
const need = (name) => { if (!configured()[name]) throw new ProviderError(`${name} anahtarı sunucuda yapılandırılmamış.`, 501) }
const call = async (url, init) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(180_000) })
  if (!r.ok) { console.error('provider', new URL(url).host, r.status, (await r.text()).slice(0, 500)); throw new ProviderError(`Servis hatası (${r.status}).`) }
  return r
}

let claude
export async function llmJson(provider, system, messages, schema, maxTokens = 8000) {
  need(provider)
  if (provider === 'anthropic') {
    claude ??= new Anthropic()
    let res
    try {
      // uzun çıktılarda HTTP zaman aşımını önlemek için akışla alınır
      res = await claude.beta.messages.stream({
        model: env.ANTHROPIC_MODEL || 'claude-opus-5-6', max_tokens: maxTokens, system, messages,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      }).finalMessage()
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new ProviderError('Anthropic anahtarı geçersiz.')
      if (e instanceof Anthropic.RateLimitError) throw new ProviderError('Anthropic hız sınırı; biraz sonra deneyin.', 429)
      if (e instanceof Anthropic.APIError) { console.error('anthropic', e.status, e.message); throw new ProviderError(`Anthropic hatası (${e.status}).`) }
      throw e
    }
    if (res.stop_reason !== 'end_turn') throw new ProviderError(`Yanıt alınamadı (${res.stop_reason}).`)
    return JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => b.text).join(''))
  }
  const r = await call('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || 'gpt-4o-mini', messages: [{ role: 'system', content: system }, ...messages],
      response_format: { type: 'json_schema', json_schema: { name: 'out', strict: true, schema } },
    }),
  })
  return JSON.parse((await r.json()).choices[0].message.content)
}

export async function tts(provider, text, accent, voice) {
  need(provider)
  if (provider === 'openai') {
    const r = await call('https://api.openai.com/v1/audio/speech', {
      method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts', input: text, voice: voice ? 'onyx' : 'nova', instructions: `Speak ${accent === 'UK' ? 'British' : 'American'} English clearly.` }),
    })
    return Buffer.from(await r.arrayBuffer())
  }
  const id = accent === 'UK' ? env.ELEVENLABS_VOICE_UK || 'XB0fDUnXU5powFXDhCwa' : voice ? env.ELEVENLABS_VOICE_US2 || 'pNInz6obpgDQGcFmaJgB' : env.ELEVENLABS_VOICE_US || '21m00Tcm4TlvDq8ikWAM'
  const r = await call(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(id)}`, {
    method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL || 'eleven_multilingual_v2' }),
  })
  return Buffer.from(await r.arrayBuffer())
}

export async function stt(buffer, type) {
  need('openai')
  const form = new FormData()
  form.set('file', new Blob([buffer], { type }), type.includes('mp4') ? 'a.mp4' : 'a.webm')
  form.set('model', env.OPENAI_STT_MODEL || 'whisper-1')
  form.set('language', 'en')
  const r = await call('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: form })
  return (await r.json()).text
}

export async function pronunciation(wav, referenceText, lang) {
  need('azure')
  const header = Buffer.from(JSON.stringify({ ReferenceText: referenceText, GradingSystem: 'HundredMark', Granularity: 'Phoneme', Dimension: 'Comprehensive', EnableMiscue: true })).toString('base64')
  const r = await call(`https://${env.AZURE_SPEECH_REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${lang}&format=detailed`, {
    method: 'POST',
    headers: { 'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', 'Pronunciation-Assessment': header, Accept: 'application/json' },
    body: wav,
  })
  const best = (await r.json()).NBest?.[0]
  if (!best) throw new ProviderError('Ses anlaşılamadı; tekrar deneyin.', 422)
  const n = (x) => Math.round(x ?? 0)
  return {
    pron: n(best.PronScore), accuracy: n(best.AccuracyScore), fluency: n(best.FluencyScore), completeness: n(best.CompletenessScore),
    words: (best.Words ?? []).map((w) => ({ word: w.Word, accuracy: n(w.AccuracyScore), error: w.ErrorType ?? 'None' })),
  }
}

export async function image(word, meaning, example) {
  need('openai')
  const r = await call('https://api.openai.com/v1/images/generations', {
    method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.OPENAI_IMAGE_MODEL || 'gpt-image-1', size: '1024x1024', quality: 'low',
      prompt: `Realistic photograph of an everyday scene that clearly shows the meaning of the English word "${word}" (Turkish: ${meaning}). ${example} No text or letters in the image.`,
    }),
  })
  return Buffer.from((await r.json()).data[0].b64_json, 'base64')
}
