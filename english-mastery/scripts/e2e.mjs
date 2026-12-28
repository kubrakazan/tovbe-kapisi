// Gerçek kullanıcı akışı: npm run build && npm run e2e
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const port = 8899, base = `http://localhost:${port}`
const shots = process.env.SHOTS || join(tmpdir(), 'em-shots')
mkdirSync(shots, { recursive: true })
const server = spawn(process.execPath, ['--no-warnings', 'server/index.mjs'], { env: { ...process.env, PORT: String(port), DATA_DIR: mkdtempSync(join(tmpdir(), 'em-')) }, stdio: 'ignore' })
// sunucu hazır olana kadar bekle (en çok 30 sn)
for (let i = 0; i < 150 && !(await fetch(`${base}/api/status`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200))

const browser = await chromium.launch()
const errors = [], results = []
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
// Sessiz tarayıcıda gerçek ses çıkmaz: konuşma çağrılarını kaydedip hemen bitiriyoruz.
await context.addInitScript(() => {
  window.__spoken = []
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 20) }
})
const page = await context.newPage()
page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`))
page.on('console', (m) => m.type() === 'error' && !/401|favicon/.test(m.text()) && errors.push(`${page.url()} ${m.text()}`))
page.on('dialog', (d) => d.accept())

const go = async (hash) => { await page.goto(`${base}/#${hash}`); await page.locator('h1').first().waitFor() }
const btn = (name) => page.getByRole('button', { name })
const check = async (name, fn) => {
  try { await fn(); results.push(['✓', name]) } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); console.log(e.message.slice(0, 900)); await page.screenshot({ path: join(shots, `fail-${results.length}.png`) }) }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg) }
const idb = (store) => page.evaluate((s) => new Promise((res) => {
  const r = indexedDB.open('english-mastery')
  r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result) }
}), store)

await check('ana ekran', async () => {
  await go('/')
  await page.getByText('Bugünün dersi').waitFor()
  await page.screenshot({ path: join(shots, 'home.png') })
})
await check('seviye testi (tam akış)', async () => {
  await go('/placement')
  await btn('Teste başla').click()
  for (let i = 0; i < 60; i++) {
    if (await page.getByRole('button', { name: 'Programa başla' }).count()) break
    if (await btn('Rahat okudum').count()) await btn('Rahat okudum').click()
    else if (await btn("Bilmiyorum").count()) {
      if (i % 2 && await page.locator('.opt').count()) await page.locator('.opt').first().click()
      else await btn('Bilmiyorum').click()
    }
  }
  await btn('Programa başla').waitFor()
  const p = await idb('kv')
  must(JSON.stringify(p).includes('placedAt'), 'profil kaydedilmedi')
})
await check('seviye paketleri: A1–C2 kutuları', async () => {
  await go('/levels')
  for (const lv of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
    await btn(new RegExp(`^${lv}`)).first().click()
    must((await page.locator('a[href^="#/levels/"]').count()) >= 3, `${lv} paket yok`)
  }
  await btn(/^A1/).first().click()
  await page.screenshot({ path: join(shots, 'levels.png') })
})
await check('paket: dinleme, okuma, konuşma, yazma (her seviye)', async () => {
  for (const u of ['A1-1', 'A2-1', 'B1-1', 'B2-1', 'C1-1', 'C2-1']) {
    await go(`/levels/${u}`)
    await btn(/Dinleme/).click(); await page.getByLabel('dictation').waitFor()
    await btn(/Okuma/).click(); await page.locator('article').waitFor()
    await btn(/Konuşma/).click(); await page.getByLabel('answer').first().waitFor()
    await btn(/Yazma/).click(); await page.getByLabel('writing').waitFor()
  }
  await go('/levels/C2-3')
  await page.screenshot({ path: join(shots, 'unit.png') })
})
await check('kelime öğrenme: kart + etkinlikler + kayıt', async () => {
  await go('/words')
  await btn('Başla').click()
  for (let i = 0; i < 5; i++) await btn('Öğrenmek istiyorum').click()
  for (let i = 0; i < 6; i++) {
    await page.locator('.opt').or(btn('Bilmiyorum')).or(btn('Cevabı göster')).or(btn('Zorlandım')).or(btn('Şimdilik geç')).first().waitFor()
    const skip = [btn('Bilmiyorum'), btn('Cevabı göster'), btn('Zorlandım'), btn('Şimdilik geç')]
    if (await page.locator('.opt').count()) await page.locator('.opt').first().click()
    else for (const s of skip) if (await s.count()) { await s.first().click(); break }
    if (await btn('Bilemedim').count()) await btn('Bilemedim').click()
    await btn(/Devam/).click()
  }
  must((await idb('words')).length >= 5, 'kelime kaydedilmedi')
})
await check('seslendirme US/UK', async () => {
  await go('/dictionary')
  await page.getByLabel('search').fill('teacher')
  await page.locator('li button').first().click()
  await btn(/Dinle: teacher/).first().click()
  must((await page.evaluate(() => window.__spoken)).includes('teacher'), 'seslendirme çağrılmadı')
})
await check('cümle kalıbı: sürükle-bırak, tamamlama, kendi cümlen', async () => {
  await go('/patterns/p1')
  await page.getByTestId('bank').locator('button').first().dragTo(page.getByTestId('drop'))
  must((await page.getByTestId('drop').locator('button').count()) === 1, 'sürükleme çalışmadı')
  while (await page.getByTestId('bank').locator('button').count()) await page.getByTestId('bank').locator('button').first().click()
  await btn('Kontrol et').first().click()
  await page.getByLabel('own sentence').fill('I am a happy researcher from Turkey.')
  await btn('Kontrol et').last().click()
  await page.getByText('Kaydedildi').waitFor()
})
await check('film sahnesi: altyazı, tıklanabilir kelime, rol', async () => {
  await go('/cinema/1')
  await btn('Çift dil').click()
  await btn(/Oynat/).click()
  await page.getByTestId('subtitle').locator('button').first().waitFor()
  await page.screenshot({ path: join(shots, 'cinema.png') })
  await btn(/Durdur/).click().catch(() => {})
  await btn('Rol canlandır').click()
  await btn(/Canlandırmayı başlat/).click()
  await page.getByText(/Sıra sende/).waitFor()
})
await check('podcast: metin, anlama, dikte', async () => {
  await go('/podcast/1')
  await btn(/Oynat/).click()
  await page.waitForFunction(() => window.__spoken.length > 1)
  await btn('Anlama').click(); await page.locator('.opt').first().click()
  await btn('Dikte').click(); await page.getByLabel('dictation').fill('hello'); await btn('Kontrol et').click()
  await btn('Shadowing').click(); await page.getByText('Telaffuz puanlaması kapalı').waitFor()
})
await check('koç: tek soru, bekle, rapor', async () => {
  await go('/coach')
  await btn(/AERA poster/).click()
  const q1 = await page.getByTestId('question').textContent()
  await page.getByLabel('your answer').fill('This study examine how teacher use AI. I am agree it is important.')
  await btn('Gönder').click()
  must((await page.getByTestId('question').textContent()) !== q1, 'sonraki soru gelmedi')
  await btn('Bitir ve rapor').click()
  await page.getByText('I agree').first().waitFor()
})
await check('gramer: tüm konular açılıyor + quiz', async () => {
  await go('/grammar')
  const links = await page.locator('a[href^="#/grammar/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href').slice(1)))
  must(links.length === 14, `${links.length} konu`)
  for (const l of links) await go(l)
  await page.locator('.opt').first().click()
})
await check('hata defteri', async () => {
  await go('/errors')
  await btn('Tekrar çalış').first().click()
})
await check('tekrar sistemi: yanlış kelime yeniden vadede', async () => {
  const words = await idb('words')
  must(words.some((w) => w.card.due < Date.now() + 15 * 60_000), 'vadesi yakın kelime yok')
})
await check('değerlendirme ve kalan sayfalar', async () => {
  for (const r of ['/review', '/patterns', '/patterns/today', '/cinema', '/cinema/upload', '/podcast', '/shadowing', '/assessment', '/more']) await go(r)
  await go('/assessment'); await btn('7. gün').click(); await page.getByRole('progressbar').waitFor()
  await page.screenshot({ path: join(shots, 'assessment.png') })
})
await check('Speaking Pattern Lab: merkez, kütüphane, 8 aşama', async () => {
  await go('/lab'); await page.getByText('Kalıp kütüphanesi').waitFor()
  await go('/lab/library'); await page.getByLabel('search').fill('Do you think'); await page.getByRole('link', { name: /Do you think \+/ }).click()
  await page.getByText('Mini diyalog').waitFor()
  await btn(/2\. Dinle/).click(); await page.locator('button', { hasText: 'US' }).first().click()
  await btn(/3\. Shadowing/).click(); await page.getByText('Shadowing ·').waitFor()
  await btn(/4\. Değiştir/).click()
  const before = await page.getByTestId('built').innerText()
  await page.locator('[aria-pressed="false"]').first().click()
  must(before !== await page.getByTestId('built').innerText(), 'kurucu değişmedi')
  await btn(/5\. Hatırla/).click(); await page.getByLabel('your answer').fill('You think any foreign people understand me?'); await btn('Kontrol et').click()
  must((await page.getByTestId('feedback').innerText()).includes('Do you think'), 'düzeltme yok')
  await btn(/6\. Hızlı/).click(); await btn('Başla').click(); await page.getByTestId('countdown').waitFor()
  await btn(/7\. Konuş/).click(); await page.getByTestId('question').waitFor()
  await btn(/8\. Kalıcılık/).click(); await page.getByTestId('due').waitFor()
  const errs = await idb('errors'); must(errs.some((e) => e.correct.includes('people can understand my English')), 'hata kaydı yok')
})
await check('Lab günlük program, örnek aşamaları, sahne/podcast, ilerleme', async () => {
  await go('/lab/day/1'); await page.getByText('yeni kalıp').waitFor()
  await go('/lab/day/1/drill')
  for (let i = 0; i < 50; i++) await btn(/Sıradaki/).click()
  await page.getByTestId('drill-done').waitFor()
  await btn(/Anla 50/).click(); await page.locator('.opt').first().click()
  await go('/lab/scene/1'); await btn('▶ Oynat').click(); await page.getByTestId('subtitle').waitFor()
  await go('/lab/scene/1?kind=podcast'); await btn(/Alternatif/).click(); await page.getByTestId('built').waitFor()
  await go('/lab/day/1/talk'); await page.getByLabel('your answer').fill('I am a teacher.'); await btn('Kontrol et').click(); await btn('Bitir ve rapor').click(); await page.getByTestId('talk-report').waitFor()
  await go('/lab/day/1/talk?kind=free'); await page.getByLabel('your answer').fill('I am a teacher. I live in Ankara. I have two children.'); await btn('Kontrol et').click(); await page.getByTestId('free-report').waitFor()
  await go('/lab/progress'); await page.getByText('karşılaşılan örnek').waitFor()
  await page.screenshot({ path: join(shots, 'lab-progress.png'), fullPage: true })
})
await check('Öğretmen: konuşma analizi, kitap, yazdırma, hata → ders', async () => {
  await go('/tutor'); await page.getByText('Ücretsiz mod').waitFor()
  await go('/tutor/speak?topic=job'); await page.getByLabel('speech').fill('I want to talk him in English. I have difficulty to speak with people.'); await btn('Bitirdim, analiz et').click()
  const r = await page.getByTestId('report').innerText()
  must(r.includes('I want to talk to him in English.'), 'düzeltme yok'); must(r.includes('I want to talk to + kişi'), 'kalıp yok')
  await page.screenshot({ path: join(shots, 'tutor-report.png'), fullPage: true })
  await go('/tutor/book'); await page.getByRole('link', { name: /Mesleğim/ }).waitFor()
  await go('/tutor/book/print'); await page.getByTestId('report').waitFor()
  const pdf = await page.pdf(); must(pdf.length > 5000, 'pdf boş')
  await go('/tutor/today'); await page.getByRole('link', { name: /I want to talk to/ }).first().waitFor()
  await page.getByRole('link', { name: /Kişisel sahne/ }).click(); await page.getByTestId('subtitle').waitFor()
  await go('/tutor/today/eval'); await page.getByTestId('question').waitFor()
})
await check('Öğretmen: sohbet (anında düzeltme), kelime laboratuvarı, refleks, geçmişi silme', async () => {
  await go('/tutor/talk'); await btn(/Anında düzelt/).click(); await btn(/Ailem/).click()
  await page.getByLabel('your answer').fill('I want to talk him.'); await btn('Gönder').click()
  must((await page.getByTestId('instant').innerText()).includes('talk to him'), 'anında düzeltme yok')
  await btn('Bitir ve analiz et').click(); await page.getByTestId('report').waitFor()
  await go('/tutor/words'); await btn(/Do \/ Make/).click(); await page.locator('.opt').first().click(); await btn(/Sıradaki/).click()
  await go('/tutor/reflex'); await page.getByLabel('your answer').fill('This is a nice picture.'); await btn('Kontrol et').click(); await page.getByTestId('reflex-result').waitFor()
  must((await idb('kv')).some((v) => Array.isArray(v) && v[0]?.topic), 'konuşma kaydı yok')
  await go('/tutor'); await btn(/Konuşma geçmişimi/).click(); await btn(/Emin misin/).click()
  await go('/tutor/book'); await page.getByText('Henüz bölüm yok').waitFor()
  must(!(await idb('errors')).some((e) => e.module.startsWith('tutor')), 'hata kayıtları silinmedi')
})
await check('Öğretmen: yapay zekâ yolu (sunucu yanıtı taklit edilir): doğal sürüm + 15 örnekli yeni kişisel kalıp', async () => {
  const p2 = await context.newPage()
  await p2.route('**/api/status', (r) => r.fulfill({ json: { anthropic: true, openai: false, elevenlabs: false, azure: false } }))
  await p2.route('**/api/analyze', (r) => r.fulfill({ json: { corrections: [], unclear: [], corrected: 'I tend to wake up early.', natural: 'I usually wake up early.', simple: 'I wake up early.', vocabulary: [], confused: [], strengths: [], nextStep: 'devam',
    patterns: [{ frame: 'I tend to + fiil', tr: 'Genelde …-rim', use: 'u', logic: 'l', category: 'Günlük rutinler', mistakeWrong: 'I tend wake.', mistakeWhy: 'to', question: 'What do you tend to do?', questionTr: 'Ne yaparsın?',
      examples: Array.from({ length: 15 }, (_, i) => ({ fixed: 'I tend to', variable: `do task ${i}.`, tr: 'örnek' })) }] } }))
  await p2.goto(`${base}/#/settings`); await p2.locator('h1').first().waitFor()
  await p2.locator('select').filter({ hasText: 'Anthropic' }).first().selectOption('anthropic')
  await p2.goto(`${base}/#/tutor/speak?topic=today`)
  await p2.getByText('Yapay zekâ açık').waitFor()
  await p2.getByLabel('speech').fill('I tend to wake up early.'); await p2.getByRole('button', { name: 'Bitirdim, analiz et' }).click()
  must((await p2.getByTestId('report').innerText()).includes('I usually wake up early.'), 'doğal sürüm yok')
  await p2.goto(`${base}/#/lab/library`); await p2.getByLabel('search').fill('I tend to'); await p2.getByRole('link', { name: /I tend to/ }).click()
  await p2.getByText('Mini diyalog').waitFor()
  await p2.goto(`${base}/#/settings`); await p2.locator('select').filter({ hasText: 'Anthropic' }).first().selectOption('none')
  await p2.close()
})
await check('veri kalıcılığı (yenileme)', async () => {
  const before = (await idb('words')).length
  await page.reload(); await page.locator('h1').first().waitFor()
  must((await idb('words')).length === before, 'veri kayboldu')
})
await check('kayıt + sunucuya yedek', async () => {
  await go('/settings')
  await page.getByLabel('email').fill('test@example.com'); await page.getByLabel('password').fill('parola-1234')
  await btn('Kayıt ol').click()
  await btn(/Sunucuya yedekle/).click()
  await page.getByText('Sunucuya yedeklendi').waitFor()
})
await check('güvenlik: anahtarsız/girişsiz ücretli uçlar kapalı', async () => {
  const anon = await fetch(`${base}/api/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"provider":"openai","text":"hi"}' })
  must(anon.status === 401, `tts ${anon.status}`)
  const ssrf = await fetch(`${base}/api/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: { endpoint: 'https://127.0.0.1/x', keys: { p256dh: 'a', auth: 'b' } }, time: '21:00', timezone: 'Europe/Istanbul' }) })
  must(ssrf.status === 400, `push ${ssrf.status}`)
  const second = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":"x@example.com","password":"parola-1234"}' })
  must(second.status === 403, `register ${second.status}`)
})
await check('mobil görünüm + karanlık mod: taşma yok', async () => {
  await go('/settings'); await page.getByLabel('Tema').selectOption('dark')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const r of ['/', '/levels', '/levels/B1-1', '/words', '/patterns/p1', '/cinema/1', '/podcast/1', '/coach', '/grammar/present-simple', '/dictionary', '/settings', '/lab', '/lab/p/p1', '/lab/day/1', '/lab/progress', '/lab/scene/1', '/tutor', '/tutor/speak?topic=me', '/tutor/talk', '/tutor/reflex', '/tutor/today']) {
    await go(r)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    must(over <= 1, `${r} yatay taşma ${over}px`)
  }
  await go('/levels'); await page.screenshot({ path: join(shots, 'mobile-dark.png') })
})
await check('PWA: service worker ve çevrimdışı', async () => {
  await go('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload(); await page.locator('h1').first().waitFor()
  await context.setOffline(true)
  await page.reload(); await page.locator('h1').first().waitFor({ timeout: 8000 })
  await context.setOffline(false)
})

await browser.close()
server.kill()
for (const r of results) console.log(...r)
console.log(errors.length ? `Konsol hataları:\n${[...new Set(errors)].slice(0, 15).join('\n')}` : 'Konsol hatası yok.')
console.log('Ekran görüntüleri:', shots)
process.exit(results.some((r) => r[0] === '✗') || errors.length ? 1 : 0)
