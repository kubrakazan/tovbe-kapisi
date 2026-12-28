/** Saf zamanlama mantığı (test edilebilir). */
export function localNow(timezone, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
    .formatToParts(now).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday }
}

export function dueNotifications({ time, timezone, progress = {}, sent = {} }, now = new Date()) {
  const { date, minutes, weekday } = localNow(timezone, now)
  const [h, m] = time.split(':').map(Number)
  const at = h * 60 + m
  // hatırlatma saatinden sonraki bir saat içinde (sunucu kısa süre kapalı kalsa da kaçmasın)
  const inWindow = (t) => minutes >= t && minutes < t + 60
  const done = progress.date === date ? progress.done : 0
  const out = []
  const add = (tag, title, body, url) => { if (sent[tag] !== date) out.push({ tag, date, title, body, url }) }
  if (inWindow(at)) {
    add('lesson', 'Günlük dersin hazır 📚', `Bugünün İngilizce dersi seni bekliyor${progress.day ? ` (gün ${progress.day})` : ''}.`, './#/')
    if (progress.due) add('review', 'Kelime tekrarı 🔁', `${progress.due} kelime tekrar bekliyor.`, './#/review')
    if (weekday === 'Sun' && progress.weekMinutes !== undefined) add('weekly', 'Haftalık rapor 📈', `Bu hafta ${progress.weekMinutes} dk çalıştın; ${progress.openErrors} açık hata var.`, './#/')
  }
  if (inWindow(Math.min(at + 120, 23 * 60 + 30)) && at + 30 < 24 * 60 && done < 8)
    add('incomplete', 'Yarım kalan görevler', done ? `Bugün ${done} bölüm tamamlandı; kalanlar için kısa bir tur yap.` : 'Bugün henüz çalışmadın. Kısa tekrar modu 30 dakika.', './#/')
  return out
}
