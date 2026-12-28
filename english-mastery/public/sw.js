// Uygulama kabuğu ve içerik önbelleği + Web Push
const CACHE = 'em-v2'
const PRECACHE = ['./', './content/words.json', './content/lex.json', './content/patterns.json', './content/podcasts.json', './content/scenes.json', './content/grammar.json', './content/themes.json', './content/speaking-patterns-tr-en.json']
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(async (c) => {
  await c.addAll(PRECACHE)
  const html = await (await c.match('./')).text()
  await c.addAll([...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]))
}).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return
  const put = (res) => { if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) } return res }
  // görsel ve derleme dosyaları: önce önbellek; diğerleri: önce ağ
  if (/\/(images|assets)\//.test(url.pathname)) e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(put)))
  else e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./'))))
})
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(d.title || 'English Mastery', { body: d.body, icon: 'icon-192.png', tag: d.tag, data: { url: d.url || './' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.openWindow(new URL(e.notification.data.url, self.registration.scope).href))
})
