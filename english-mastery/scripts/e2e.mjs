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

await check('sade mod: yalnızca günlük ders (dinle, test, cümle kur, sonuç)', async () => {
  await go('/')
  await page.getByText('Bugünün dersi').waitFor()
  must(await page.getByTestId('section').count() === 5, '5 bölüm yok')
  must(await page.locator('nav a').count() === 4 && !await page.locator('nav a', { hasText: 'Paketler' }).count(), 'gereksiz menü var')
  await page.screenshot({ path: join(shots, 'today.png'), fullPage: true })
  await page.getByTestId('section').first().click()
  for (let i = 0; i < 4; i++) {
    await page.getByText(`Kalıp ${i + 1} / 4`).waitFor()
    if (!i) { await btn('▶ Hepsini dinle').click(); await page.screenshot({ path: join(shots, 'lesson.png') }) }
    await btn(i < 3 ? 'Sonraki kalıp ›' : 'Teste geç ›').click()
  }
  const data = JSON.parse(await page.evaluate(() => fetch('./content/speaking-patterns-tr-en.json').then((r) => r.text())))
  const patterns = data.days[0].sections[0].patterns
  // yarıda çıkınca kaldığı yer korunur
  await page.locator('.opt[data-correct="true"]').click(); await btn('Devam ›').click()
  await page.getByTestId('progress').getByText('Soru 2 / 12').waitFor(); await page.waitForTimeout(500)
  await go('/'); await page.getByText('▶ Devam: Soru 2/12').waitFor(); await page.reload()
  await page.getByTestId('section').first().click(); await page.getByTestId('progress').getByText('Soru 2 / 12').waitFor()
  for (let n = 1; n < 12; n++) {
    await page.getByTestId('progress').getByText(`Soru ${n + 1} / 12`).waitFor()
    if (n < 4) await page.locator('.opt[data-correct="true"]').click()
    else if (n < 8) { const e = patterns[n - 4].examples[1]; await page.getByLabel('recall').fill(n === 4 ? 'zzz' : e.english.length ? await page.getByTestId('cloze').innerText().then((t) => { const [a, b] = t.split('\u00a0').map((x) => x.trim()); return e.english.slice(a.length, e.english.length - b.length).trim() }) : ''); await btn('Kontrol et').click() }
    else {
      const e = patterns[n - 8].examples[2]
      for (const w of e.english.split(' ')) await page.getByTestId('tokens').getByRole('button', { name: w, exact: true }).first().click()
      await btn('Kontrol et').click()
      await page.getByText('✓ Doğru!').waitFor()
    }
    if (n === 1) await page.screenshot({ path: join(shots, 'test.png') })
    await btn('Devam ›').click()
  }
  for (let i = 0; i < 4; i++) {
    await page.getByText(`(${i + 1}/4)`).waitFor()
    await page.getByLabel('own sentence').fill(patterns[i].examples[0].english); await btn('Kontrol et').click(); await btn('Kaydet ve devam').click()
  }
  await page.getByTestId('score').getByText('11 / 12').waitFor()
  await go('/'); await page.getByText('1/5 bölüm tamamlandı').waitFor()
  await go('/settings'); await btn('Tüm bölümleri göster').click(); await page.locator('nav a', { hasText: 'Paketler' }).waitFor()
})
await check('form gönderimi engelli çerçevede (claude.ai gibi) sorular ilerler', async () => {
  const c = await browser.newContext()
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`frame ${e.message}`))
  await p.route(`${base}/_frame`, (r) => r.fulfill({ contentType: 'text/html', body: `<iframe sandbox="allow-scripts allow-same-origin" src="${base}/#/ders/1/1" style="width:400px;height:800px"></iframe>` }))
  await p.goto(`${base}/_frame`); const f = p.frameLocator('iframe')
  const click = (name) => f.getByRole('button', { name }).click()
  for (let i = 0; i < 4; i++) await click(i < 3 ? 'Sonraki kalıp ›' : 'Teste geç ›')
  for (let n = 0; n < 4; n++) { await f.locator('.opt[data-correct="true"]').click(); await click('Devam ›') }
  await f.getByLabel('recall').fill('abc'); await click('Kontrol et'); await f.getByTestId('verdict').waitFor(); await click('Devam ›')
  await f.getByLabel('recall').fill('abc'); await f.getByLabel('recall').press('Enter'); await f.getByTestId('verdict').waitFor(); await click('Devam ›')
  await f.getByTestId('progress').getByText('Soru 7 / 12').waitFor()
  await c.close()
})
await check('telefonda kayıt bozulsa da (hata) ders ilerler ve uyarı çıkar', async () => {
  const c = await browser.newContext(); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`save ${e.message}`))
  await p.goto(`${base}/#/ders/1/1`)
  for (let i = 0; i < 4; i++) await p.getByRole('button', { name: i < 3 ? 'Sonraki kalıp ›' : 'Teste geç ›' }).click()
  await p.waitForTimeout(500)
  await p.evaluate(() => { IDBDatabase.prototype.transaction = () => { throw new DOMException('Connection to Indexed Database server lost', 'UnknownError') } })
  await p.locator('.opt[data-correct="true"]').click(); await p.getByRole('button', { name: 'Devam ›' }).click()
  await p.getByText('Soru 2 / 12').waitFor(); await p.getByRole('alert').waitFor()
  await c.close()
})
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
await check('Kalıp Laboratuvarı: 20 başlık, öğren, hatırla (3 tür), dönüştür, konuş, kalıcılık', async () => {
  const before = JSON.stringify([await idb('words'), await idb('patterns')])
  await go('/lab'); await page.getByRole('link', { name: /Kalıp Laboratuvarı/ }).click()
  await page.getByText(/^[0-4]\/20 başlık öğrenildi/).waitFor()
  must(await page.locator('a[href^="#/kalip/p/"]').count() >= 20, '20 başlık yok')
  await go('/kalip/p/P0001')
  await page.getByText('I want to improve my English.').first().waitFor()
  must(await page.getByTestId('english').count() === 5, '5 örnek yok')
  must(await page.getByTestId('english').first().innerText() === 'I want to improve my English.', 'cümle değiştirilmiş')
  await btn('Türkçeyi gizle').click(); must(!await page.getByText('İngilizcemi geliştirmek istiyorum.').count(), 'Türkçe gizlenmedi')
  await page.getByRole('button', { name: /^Dinle: I want to improve/ }).first().click()
  await btn('Favori').click()
  await btn('Hatırla').click()
  await page.getByLabel('recall').fill('wrong answer'); await btn('Kontrol et').click(); await page.getByTestId('answer').waitFor(); await btn('Cevabım anlamca doğru').click()
  await btn('Boşluk doldur').click(); await page.getByLabel('recall').fill('improve'); await btn('Kontrol et').click(); await page.getByText('✓ Doğru.').waitFor()
  await btn('Sırala').click()
  for (const w of 'I want to improve my English.'.split(' ')) await page.getByTestId('tokens').getByRole('button', { name: w, exact: true }).click()
  await btn('Kontrol et').click(); await page.getByText('✓ Doğru.').waitFor(); await btn('İyi').click()
  await btn('Dönüştür').click()
  const all = Number((await page.getByTestId('change-count').innerText()).split(' ')[0])
  await page.getByLabel('Biçim').selectOption('question')
  const q = Number((await page.getByTestId('change-count').innerText()).split(' ')[0])
  must(all > 5 && q > 0 && q < all, `filtre: ${all}/${q}`)
  await btn('Konuş').last().waitFor(); await page.locator('button', { hasText: /^Konuş$/ }).first().click()
  await page.getByLabel('own sentence').fill('I want to teach AI literacy to teachers.'); await btn('Kontrol et').click(); await page.getByTestId('talk-check').waitFor()
  await btn('Cümlem doğru, kaydet').click(); await page.getByText('Kaydedildi ✓').waitFor()
  await page.reload(); await page.getByText('✓ Öğrenildi').waitFor()
  await go('/kalip'); await page.getByText(/\d+\/20 başlık öğrenildi/).waitFor()
  must(before === JSON.stringify([await idb('words'), await idb('patterns')]), 'eski ilerleme kayıtları değişti')
  await page.screenshot({ path: join(shots, 'kalip.png'), fullPage: true })
})
await check('Kalıp Laboratuvarı: tekrar kuyruğu, gün sonu, arama ve filtre', async () => {
  await go('/kalip/p/P0002'); await btn('Hatırla').click(); await page.getByLabel('recall').fill('no'); await btn('Kontrol et').click(); await page.getByTestId('answer').waitFor(); await page.waitForTimeout(800) // kayıt yazılsın
  // 10 dakikalık bekleme: vadeyi geri alıp kuyruğu kontrol ediyoruz
  await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('english-mastery')
    r.onsuccess = () => { const s = r.result.transaction('kv', 'readwrite').objectStore('kv'); const g = s.get('kalip'); g.onsuccess = () => { g.result.items.P0002.due = 1; s.put(g.result, 'kalip').onsuccess = res } }
  }))
  await go('/kalip/review'); await page.reload(); await btn('İngilizcesini göster').click(); await btn('İyi').click(); await page.getByText('Şu an tekrar bekleyen kalıp yok.').waitFor()
  await go('/kalip/day/1/end')
  for (let i = 0; i < 6; i++) { await page.getByText(`Karışık hatırlama ${i + 1}/6`).waitFor(); await btn('İngilizcesini göster').click(); await btn('İyi').click() }
  await btn('4').click(); await btn('Günü kaydet').click(); await page.getByText('Kaydedildi ✓').waitFor()
  await go('/kalip/search'); await page.getByTestId('result-count').getByText('1000').waitFor()
  await page.getByLabel('search').fill('İngilizcemi geliştirmek'); await page.getByRole('link', { name: /I want to \+ verb/ }).first().waitFor()
  await page.getByLabel('search').fill(''); await page.getByLabel('Durum').selectOption('fav'); await page.getByTestId('result-count').getByText('1 başlık', { exact: true }).waitFor()
  await page.getByLabel('Durum').selectOption(''); await page.getByLabel('Gün').selectOption('50'); await page.getByTestId('result-count').getByText('20 başlık').waitFor()
})
await check('Kalıp Laboratuvarı: ses ve mikrofon yoksa yazılı çalışma', async () => {
  const c = await browser.newContext()
  await c.addInitScript(() => { delete window.speechSynthesis; delete Window.prototype.speechSynthesis; window.SpeechRecognition = window.webkitSpeechRecognition = undefined })
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(`nomic ${e.message}`))
  await p.goto(`${base}/#/kalip/p/P0001`); await p.getByText('Bu tarayıcıda seslendirme yok').waitFor()
  await p.getByRole('button', { name: 'Hatırla' }).click(); await p.getByText('mikrofon/konuşma tanıma kullanılamıyor').waitFor()
  await p.getByLabel('recall').fill('I want to improve my English'); await p.getByRole('button', { name: 'Kontrol et' }).click(); await p.getByText('✓ Doğru.').waitFor()
  await c.close()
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
  for (const r of ['/', '/levels', '/levels/B1-1', '/words', '/patterns/p1', '/cinema/1', '/podcast/1', '/coach', '/grammar/present-simple', '/dictionary', '/settings', '/lab', '/lab/p/p1', '/lab/day/1', '/lab/progress', '/lab/scene/1', '/tutor', '/tutor/speak?topic=me', '/tutor/talk', '/tutor/reflex', '/tutor/today', '/kalip', '/kalip/p/P0001', '/kalip/p/P0583', '/kalip/review', '/kalip/day/1/end', '/kalip/search', '/ders/1/1']) {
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
