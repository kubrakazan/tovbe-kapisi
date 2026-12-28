import express from 'express'
import * as webpush from 'web-push'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as P from './providers.mjs'
import { dueNotifications, localNow } from './schedule.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'))
const env = process.env
const DATA = env.DATA_DIR || join(ROOT, 'data')
mkdirSync(join(DATA, 'cache'), { recursive: true })

const db = new DatabaseSync(join(DATA, 'app.db'))
db.exec(`
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sync(user_id INTEGER PRIMARY KEY, json TEXT NOT NULL, updated INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL, time TEXT NOT NULL, timezone TEXT NOT NULL, progress TEXT NOT NULL DEFAULT '{}', sent TEXT NOT NULL DEFAULT '{}');
`)

const vapidFile = join(DATA, 'vapid.json')
let vapid = env.VAPID_PUBLIC_KEY ? { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY } : null
if (!vapid) {
  if (!existsSync(vapidFile)) writeFileSync(vapidFile, JSON.stringify(webpush.generateVAPIDKeys()), { mode: 0o600 })
  vapid = JSON.parse(readFileSync(vapidFile, 'utf8'))
}
webpush.setVapidDetails(env.VAPID_SUBJECT || 'mailto:admin@example.com', vapid.publicKey, vapid.privateKey)

const app = express()
app.disable('x-powered-by')

const fail = (status, message) => Object.assign(new Error(message), { status })
const str = (v, max) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw fail(400, 'Geçersiz istek.'); return v }
const cookie = (req) => /(?:^|;\s*)em=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1]
const sha = (s) => createHash('sha256').update(s).digest('hex')
const userOf = (req) => {
  const t = cookie(req)
  return t ? db.prepare('SELECT u.id, u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?').get(sha(t), Date.now()) : undefined
}
const auth = (req, _res, next) => { req.user = userOf(req); next(req.user ? undefined : fail(401, 'Bu özellik için Ayarlar’dan giriş yapın.')) }

// basit hız sınırı (bellek içi)
const hits = new Map()
const limit = (max, windowMs) => (req, _res, next) => {
  const key = `${req.path}:${req.ip}`, now = Date.now()
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  list.push(now); hits.set(key, list)
  next(list.length > max ? fail(429, 'Çok fazla istek; biraz bekleyin.') : undefined)
}

// başka sitelerden gelen yazma isteklerini reddet
app.use('/api', (req, _res, next) => {
  const origin = req.headers.origin
  if (req.method !== 'GET' && origin) {
    let host = ''
    try { host = new URL(origin).hostname } catch { /* geçersiz */ }
    if (host !== req.hostname && !['localhost', '127.0.0.1'].includes(host)) return next(fail(403, 'İzin verilmeyen kaynak.'))
  }
  next()
})
app.use('/api/sync', express.json({ limit: '25mb' }))
app.use('/api', express.json({ limit: '100kb' }))
const audio = express.raw({ type: 'audio/*', limit: '8mb' })

app.get('/api/status', (_req, res) => res.json({ ...P.configured(), vapidPublicKey: vapid.publicKey }))
app.get('/api/me', (req, res) => res.json({ email: userOf(req)?.email ?? null }))

function startSession(req, res, userId, email) {
  const token = randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(token), userId, Date.now() + 90 * 86_400_000)
  res.cookie('em', token, { httpOnly: true, sameSite: 'strict', secure: req.secure || req.headers['x-forwarded-proto'] === 'https', maxAge: 90 * 86_400_000 })
  res.json({ email })
}
app.post('/api/auth/register', limit(5, 600_000), (req, res) => {
  const email = str(req.body?.email, 200).trim().toLowerCase(), password = str(req.body?.password, 200)
  if (password.length < 8) throw fail(400, 'Şifre en az 8 karakter olmalı.')
  const first = db.prepare('SELECT COUNT(*) n FROM users').get().n === 0
  if (!first && !(env.INVITE_CODE && req.body.invite === env.INVITE_CODE)) throw fail(403, 'Kayıt kapalı; davet kodu gerekli.')
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) throw fail(409, 'Bu e-posta kayıtlı.')
  const salt = randomBytes(16).toString('hex')
  const r = db.prepare('INSERT INTO users(email,salt,hash) VALUES(?,?,?)').run(email, salt, scryptSync(password, salt, 64).toString('hex'))
  startSession(req, res, r.lastInsertRowid, email)
})
app.post('/api/auth/login', limit(10, 600_000), (req, res) => {
  const email = str(req.body?.email, 200).trim().toLowerCase(), password = str(req.body?.password, 200)
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(email)
  const hash = scryptSync(password, u?.salt ?? 'x', 64)
  if (!u || !timingSafeEqual(hash, Buffer.from(u.hash, 'hex'))) throw fail(401, 'E-posta veya şifre hatalı.')
  startSession(req, res, u.id, email)
})
app.post('/api/auth/logout', (req, res) => {
  if (cookie(req)) db.prepare('DELETE FROM sessions WHERE token=?').run(sha(cookie(req)))
  res.clearCookie('em').json({})
})

app.get('/api/sync', auth, (req, res) => {
  const row = db.prepare('SELECT json, updated FROM sync WHERE user_id=?').get(req.user.id)
  res.json({ data: row ? JSON.parse(row.json) : null, updated: row?.updated ?? null })
})
app.put('/api/sync', auth, (req, res) => {
  if (!req.body?.data?.kv) throw fail(400, 'Geçersiz veri.')
  db.prepare('INSERT INTO sync VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET json=excluded.json, updated=excluded.updated')
    .run(req.user.id, JSON.stringify(req.body.data), Date.now())
  res.json({})
})

// --- yapay zekâ ve ses (ücretli): giriş + hız sınırı ---
const paid = [auth, limit(60, 60_000)]
const fixes = { type: 'array', items: { type: 'object', additionalProperties: false, required: ['found', 'fix', 'why'], properties: { found: { type: 'string' }, fix: { type: 'string' }, why: { type: 'string' } } } }
const obj = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties })
const provider = (v) => { if (v !== 'anthropic' && v !== 'openai') throw fail(400, 'Geçersiz sağlayıcı.'); return v }

app.post('/api/chat', paid, async (req, res) => {
  const { history, role, level } = req.body ?? {}
  if (!Array.isArray(history) || !history.length || history.length > 30) throw fail(400, 'Geçersiz istek.')
  const messages = history.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: str(m.content, 2000) }))
  if (messages[0].role !== 'user') messages.unshift({ role: 'user', content: "Let's practise. Please begin." })
  const system = `You are an English speaking coach. Play this role: ${str(role, 200)}. The learner is a Turkish teacher and researcher; their speaking score is ${Number(level) || 30}/100, so match your vocabulary and sentence length to that level.
"reply" is what you say next: react briefly, then ask exactly one question, and stop. Never correct mistakes inside "reply".
"corrections" lists only the important errors in the learner's last message (ignore punctuation and capitalisation, which come from speech recognition); "why" is a short explanation in Turkish. "natural" is a more natural way to say their last message, or empty. "vocabulary" is one short comment in Turkish about their word choice.`
  res.json(await P.llmJson(provider(req.body.provider), `${system}\n"replyTr" is the Turkish translation of "reply" (shown only if the learner asks).`, messages, obj({ reply: { type: 'string' }, replyTr: { type: 'string' }, corrections: fixes, natural: { type: 'string' }, vocabulary: { type: 'string' } })))
})
app.post('/api/feedback', paid, async (req, res) => {
  const text = str(req.body?.text, 1000), context = str(req.body?.context, 300)
  res.json(await P.llmJson(provider(req.body.provider),
    'You check one sentence written by a Turkish learner of English. "correct" is true if it is grammatical and uses the target word or pattern properly. "corrected" is the corrected sentence. "explanation" is a short explanation in Turkish.',
    [{ role: 'user', content: `${context}\nSentence: ${text}` }],
    obj({ correct: { type: 'boolean' }, corrected: { type: 'string' }, explanation: { type: 'string' } })))
})

const str_ = { type: 'string' }, list = (items) => ({ type: 'array', items })
const analysis = obj({
  corrections: list(obj({ original: str_, corrected: str_, explanation: str_, important: { type: 'boolean' }, uncertain: { type: 'boolean' }, pattern: str_ })),
  unclear: list(obj({ text: str_, interpretation: str_ })),
  corrected: str_, natural: str_, simple: str_,
  vocabulary: list(obj({ word: str_, tr: str_, example: str_ })),
  confused: list(obj({ pair: str_, note: str_ })),
  strengths: list(str_), nextStep: str_,
  patterns: list(obj({ frame: str_, tr: str_, use: str_, logic: str_, category: str_, mistakeWrong: str_, mistakeWhy: str_, question: str_, questionTr: str_,
    examples: list(obj({ fixed: str_, variable: str_, tr: str_ })) })),
})
app.post('/api/analyze', paid, async (req, res) => {
  const text = str(req.body?.text, 6000), topic = str(req.body?.topic, 100)
  const known = Array.isArray(req.body?.patterns) ? req.body.patterns.slice(0, 400).map((p) => str(p, 80)) : []
  const system = `You are a personal English tutor for a Turkish teacher and textbook writer at about CEFR A2 (speaking score ${Number(req.body?.level) || 30}/100). The text is a transcript of free speech from speech recognition, so ignore punctuation and capitalisation. All explanations, "note", "interpretation", "strengths", "nextStep" and "tr" fields are in Turkish.
corrections: every real mistake; "original" must be an exact substring of the transcript. If the intended meaning is unclear, do not guess a correction: add it to "unclear" with your interpretation, or set uncertain=true. "pattern" is the frame it practises: reuse one from the known list when it fits, otherwise a new frame like "Talk to + person", or empty.
corrected: the whole speech, meaning preserved. natural: a more natural version. simple: an easier A2 version.
patterns: at most 3 frames that are NOT in the known list and are worth practising. Each has 15 to 20 natural everyday examples; in each example "fixed" is the fixed part and "variable" the rest, so that fixed + " " + variable is the sentence.`
  res.json(await P.llmJson(provider(req.body.provider), system,
    [{ role: 'user', content: `Topic: ${topic}\nKnown patterns: ${known.join('; ')}\n\nTranscript:\n${text}` }], analysis, 32000))
})

/** Aynı içerik için ikinci kez ücretli çağrı yapılmaz. */
async function cached(name, make) {
  const file = join(DATA, 'cache', name)
  if (!existsSync(file)) writeFileSync(file, await make())
  return readFileSync(file)
}
app.post('/api/tts', auth, limit(240, 60_000), async (req, res) => {
  const { provider: p, accent, voice } = req.body ?? {}
  if (p !== 'openai' && p !== 'elevenlabs') throw fail(400, 'Geçersiz sağlayıcı.')
  const text = str(req.body.text, 600)
  res.type('audio/mpeg').send(await cached(`${sha(JSON.stringify([p, accent, voice ? 1 : 0, text]))}.mp3`, () => P.tts(p, text, accent, voice)))
})
app.post('/api/stt', paid, audio, async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw fail(400, 'Ses yok.')
  res.json({ text: await P.stt(req.body, req.headers['content-type']) })
})
app.post('/api/pronunciation', paid, audio, async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw fail(400, 'Ses yok.')
  res.json(await P.pronunciation(req.body, str(req.query.text, 600), req.query.lang === 'en-UK' ? 'en-GB' : 'en-US'))
})
app.post('/api/image', paid, async (req, res) => {
  const word = str(req.body?.word, 60), meaning = str(req.body?.meaning, 200), example = String(req.body?.example ?? '').slice(0, 200)
  res.type('image/png').send(await cached(`${sha(`img:${word}:${meaning}`)}.png`, () => P.image(word, meaning, example)))
})

// --- Web Push ---
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/
const sub = (endpoint) => db.prepare('SELECT * FROM subs WHERE endpoint=?').get(str(endpoint, 1000))
app.post('/api/push/subscribe', limit(10, 60_000), (req, res) => {
  const s = req.body?.subscription, time = req.body?.time, timezone = str(req.body?.timezone, 60)
  const url = new URL(str(s?.endpoint, 1000))
  if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname) || !s.keys?.p256dh || !s.keys?.auth) throw fail(400, 'Geçersiz abonelik.')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw fail(400, 'Geçersiz saat.')
  try { localNow(timezone) } catch { throw fail(400, 'Geçersiz saat dilimi.') }
  db.prepare('INSERT INTO subs(endpoint,sub,time,timezone) VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET sub=excluded.sub, time=excluded.time, timezone=excluded.timezone')
    .run(s.endpoint, JSON.stringify(s), time, timezone)
  res.json({})
})
const send = (row, n) => webpush.sendNotification(JSON.parse(row.sub), JSON.stringify(n)).catch((e) => {
  if (e.statusCode === 404 || e.statusCode === 410) db.prepare('DELETE FROM subs WHERE endpoint=?').run(row.endpoint)
  else console.error('push', e.statusCode ?? e.message)
  throw fail(502, 'Bildirim gönderilemedi.')
})
app.post('/api/push/test', limit(5, 60_000), async (req, res) => {
  const row = sub(req.body?.endpoint)
  if (!row) throw fail(404, 'Önce bildirimleri açın.')
  await send(row, { title: 'English Mastery', body: 'Deneme bildirimi çalışıyor ✅', tag: 'test' })
  res.json({})
})
app.post('/api/push/progress', (req, res) => {
  const { endpoint, date, day, done, due, weekMinutes, openErrors } = req.body ?? {}
  if (sub(endpoint)) db.prepare('UPDATE subs SET progress=? WHERE endpoint=?')
    .run(JSON.stringify({ date: String(date).slice(0, 10), day: +day || 1, done: +done || 0, due: +due || 0, weekMinutes: +weekMinutes || 0, openErrors: +openErrors || 0 }), endpoint)
  res.json({})
})

async function tick() {
  for (const row of db.prepare('SELECT * FROM subs').all()) {
    const sent = JSON.parse(row.sent)
    for (const n of dueNotifications({ time: row.time, timezone: row.timezone, progress: JSON.parse(row.progress), sent })) {
      try {
        await send(row, n)
        sent[n.tag] = n.date
        db.prepare('UPDATE subs SET sent=? WHERE endpoint=?').run(JSON.stringify(sent), row.endpoint)
      } catch { /* sonraki turda yeniden denenir */ }
    }
  }
}

app.use('/api', (_req, _res, next) => next(fail(404, 'Bulunamadı.')))
app.use(express.static(join(ROOT, 'dist')))
app.use((err, _req, res, _next) => {
  const status = err.status || 500
  if (status === 500) console.error(err)
  res.status(status).json({ error: status === 500 ? 'Sunucu hatası.' : err.message })
})

const port = Number(env.PORT) || 8787
const host = env.HOST || '127.0.0.1'
app.listen(port, host, () => {
  console.log(`English Mastery: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`)
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) console.log('Not: arayüz derlenmemiş; önce "npm run build".')
  for (const [k, v] of Object.entries(P.configured())) console.log(`  ${k}: ${v ? 'hazır' : 'yapılandırılmamış'}`)
  setInterval(() => void tick(), 60_000)
})
