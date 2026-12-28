import { useEffect, useState } from 'react'
import { useApp } from '../lib/store.tsx'
import { Page, Say } from '../components/ui.tsx'
import { api, serverStatus, type ServerStatus } from '../lib/api.ts'
import { exportAll, importAll, db } from '../lib/db.ts'
import { hasSTT, voicesFor, canRecord } from '../lib/speech.ts'
import { pushEndpoint, pushSupported, subscribePush } from '../lib/push.ts'
import { HOSTED } from '../lib/env.ts'
import type { Settings as S } from '../lib/types.ts'

export default function Settings() {
  const app = useApp()
  const { settings: s, setSettings, t } = app
  const [server, setServer] = useState<ServerStatus | null | undefined>(undefined)
  const [msg, setMsg] = useState('')
  const [user, setUser] = useState<string | null>(null)
  const [form, setForm] = useState({ email: '', password: '', invite: '' })
  const [voices, setVoices] = useState({ US: 0, UK: 0 })
  useEffect(() => {
    void serverStatus(true).then(setServer)
    void api<{ email: string | null }>('me').then((r) => setUser(r.email)).catch(() => {})
    const load = () => setVoices({ US: voicesFor('US').length, UK: voicesFor('UK').length })
    load()
    speechSynthesis?.addEventListener('voiceschanged', load)
    return () => speechSynthesis?.removeEventListener('voiceschanged', load)
  }, [])
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); setMsg(ok) } catch (e: any) { setMsg(e.message) } }
  const select = <K extends keyof S>(key: K, label: string, options: [S[K] & string, string, boolean?][]) =>
    <label className="block">{label}<select className="input" value={String(s[key])} onChange={(e) => setSettings({ [key]: e.target.value } as Partial<S>)}>
      {options.map(([v, l, off]) => <option key={v} value={v} disabled={off}>{l}{off ? ' — ' + t('anahtar yok', 'no key') : ''}</option>)}
    </select></label>
  const auth = (kind: 'login' | 'register') => run(async () => setUser((await api<{ email: string }>(`auth/${kind}`, form)).email), '✓')
  const ok = (b: boolean) => (b ? '✅' : '❌')
  return (
    <Page title={t('Ayarlar', 'Settings')} back="/">
      {!s.focus && <button type="button" className="btn w-full" onClick={() => setSettings({ focus: true })}>📘 {t('Sade moda dön (yalnızca günlük kalıp dersi)', 'Back to lesson-only mode')}</button>}
      {msg && <p className="card !p-3" role="status">{msg}</p>}
      <section className="card space-y-3">
        {select('uiLang', t('Arayüz dili', 'Interface language'), [['tr', 'Türkçe'], ['en', 'English']])}
        {select('theme', t('Tema', 'Theme'), [['system', t('Sistem', 'System')], ['light', t('Açık', 'Light')], ['dark', t('Karanlık', 'Dark')]])}
        {select('mode', t('Çalışma modu', 'Study mode'), [['intense', '120 dk'], ['standard', '90 dk'], ['quick', t('Kısa tekrar', 'Quick')]])}
        {select('accent', t('Aksan', 'Accent'), [['US', 'American'], ['UK', 'British']])}
        <label className="block">{t('Konuşma hızı', 'Speech rate')}: {s.rate}×<input type="range" min="0.6" max="1.2" step="0.05" value={s.rate} onChange={(e) => setSettings({ rate: Number(e.target.value) })} className="w-full" /></label>
        <label className="block">{t('30 günlük program başlangıcı', 'Programme start date')}<input type="date" className="input" value={app.profile.startDate} onChange={(e) => e.target.value && app.setProfile({ startDate: e.target.value })} /></label>
      </section>

      {HOSTED && <p className="card !p-3 text-amber-700 dark:text-amber-400">{t('Bu çevrimiçi önizlemede mikrofon, bildirim, yapay zekâ servisleri, hesap ve yedek indirme yoktur; bunlar için uygulamayı kendi bilgisayarınızda çalıştırın (README).', 'This online preview has no microphone, notifications, AI services, accounts or export; run the app yourself for those.')}</p>}

      {!HOSTED && <><section className="card space-y-3">
        <h2>{t('Hatırlatma', 'Reminders')}</h2>
        <label className="block">{t('Saat (Europe/Istanbul)', 'Time (Europe/Istanbul)')}<input type="time" className="input" value={s.reminderTime} onChange={(e) => setSettings({ reminderTime: e.target.value })} /></label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => run(() => subscribePush(s.reminderTime, s.timezone), t('Bildirimler açıldı.', 'Notifications enabled.'))}>{t('Bildirimleri aç / saati güncelle', 'Enable / update')}</button>
          <button type="button" className="btn-soft" onClick={() => run(async () => api('push/test', { endpoint: (await pushEndpoint()) ?? '-' }), t('Deneme bildirimi gönderildi.', 'Test sent.'))}>{t('Deneme gönder', 'Send test')}</button>
        </div>
        <p className="muted text-sm">{pushSupported() ? t('Uygulama kapalıyken bildirim için sunucunun açık olması gerekir. iPhone/iPad: HTTPS adresinden “Ana Ekrana Ekle” sonrası.', 'The server must be running. iOS: add to Home Screen first.') : t('Bu tarayıcıda Web Push yok.', 'Web Push is not available here.')}</p>
        <p className="muted text-sm">MacBook: <code>bash scripts/mac/install-reminder.sh {s.reminderTime}</code></p>
      </section>

      <section className="card space-y-3">
        <h2>{t('Yapay zekâ ve ses servisleri', 'AI and speech providers')}</h2>
        {server === null && <p className="text-amber-700">{t('Sunucu bağlı değil: yalnızca ücretsiz temel mod çalışır.', 'No server: free basic mode only.')}</p>}
        {server && <p className="text-sm">{ok(server.anthropic)} Anthropic · {ok(server.openai)} OpenAI · {ok(server.elevenlabs)} ElevenLabs · {ok(server.azure)} Azure ({t('telaffuz', 'pronunciation')})</p>}
        {select('chat', t('Konuşma koçu / yazı geri bildirimi', 'Coach / feedback'), [['none', t('Ücretsiz (kural tabanlı)', 'Free (rule-based)')], ['anthropic', 'Anthropic Claude', !server?.anthropic], ['openai', 'OpenAI', !server?.openai]])}
        {select('tts', t('Seslendirme', 'Text-to-speech'), [['browser', t('Cihaz sesi (ücretsiz)', 'Device voice (free)')], ['openai', 'OpenAI', !server?.openai], ['elevenlabs', 'ElevenLabs', !server?.elevenlabs]])}
        {select('stt', t('Konuşma tanıma', 'Speech recognition'), [['browser', t('Tarayıcı', 'Browser')], ['openai', 'OpenAI', !server?.openai]])}
        <p className="muted text-sm">{t('Anahtarlar yalnızca sunucudaki .env dosyasında tutulur; ücretli servisler için giriş yapmak gerekir.', 'Keys stay on the server; paid services require sign-in.')}</p>
      </section>

      <section className="card space-y-2">
        <h2>{t('Ses denetimi (bu cihaz)', 'Audio check')}</h2>
        <p>{ok(voices.US > 0)} en-US: {voices.US} · {ok(voices.UK > 0)} en-GB: {voices.UK} · {ok(hasSTT())} {t('konuşma tanıma', 'recognition')} · {ok(canRecord())} {t('mikrofon kaydı', 'recording')}</p>
        {(!voices.US || !voices.UK) && <p className="text-sm text-amber-700">{t('Eksik ses var. macOS: Sistem Ayarları → Erişilebilirlik → Seslendirilen İçerik → Sistem sesi → sesleri indirin.', 'A voice is missing; install it in system settings.')}</p>}
        <div className="flex gap-2"><Say text="Hello! This is the American voice." label="US" opts={{ accent: 'US' }} /><Say text="Hello! This is the British voice." label="UK" opts={{ accent: 'UK' }} /></div>
      </section>

      <section className="card space-y-3">
        <h2>{t('Hesap ve veriler', 'Account and data')}</h2>
        <p className="muted text-sm">{t('İlerleme bu cihazda (IndexedDB) saklanır. Hesap açarsan sunucuya yedekleyip başka cihaza alabilirsin.', 'Progress is stored on this device; an account lets you back it up.')}</p>
        {user ? <>
          <p>✓ {user}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => run(async () => api('sync', { data: await exportAll() }, 'PUT'), t('Sunucuya yedeklendi.', 'Uploaded.'))}>⬆ {t('Sunucuya yedekle', 'Upload')}</button>
            <button type="button" className="btn-soft" onClick={() => confirm(t('Bu cihazdaki ilerleme sunucudaki ile değiştirilsin mi?', 'Replace local data?')) && run(async () => { const r = await api<{ data: any }>('sync'); if (!r.data) throw new Error(t('Sunucuda yedek yok.', 'No backup.')); await importAll(r.data); await app.reload() }, t('Geri yüklendi.', 'Restored.'))}>⬇ {t('Sunucudan al', 'Download')}</button>
            <button type="button" className="btn-soft" onClick={() => run(async () => { await api('auth/logout', {}); setUser(null) }, '✓')}>{t('Çıkış', 'Sign out')}</button>
          </div>
        </> : <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void auth('login') }}>
          <input className="input" type="email" required placeholder="E-posta" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-label="email" />
          <input className="input" type="password" required minLength={8} placeholder={t('Şifre (en az 8 karakter)', 'Password')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} aria-label="password" />
          <input className="input" placeholder={t('Davet kodu (ilk hesap için gerekmez)', 'Invite code (not needed for the first account)')} value={form.invite} onChange={(e) => setForm({ ...form, invite: e.target.value })} aria-label="invite" />
          <div className="flex gap-2"><button className="btn" type="submit">{t('Giriş', 'Sign in')}</button><button className="btn-soft" type="button" onClick={() => auth('register')}>{t('Kayıt ol', 'Register')}</button></div>
        </form>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-soft" onClick={async () => {
            const a = document.createElement('a')
            a.href = URL.createObjectURL(new Blob([JSON.stringify(await exportAll())], { type: 'application/json' }))
            a.download = `english-mastery-${app.today}.json`; a.click()
          }}>💾 {t('Yedek indir', 'Export')}</button>
          <label className="btn-soft">📂 {t('Yedek yükle', 'Import')}<input type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(async () => { await importAll(JSON.parse(await f.text())); await app.reload() }, t('Yüklendi.', 'Imported.')) }} /></label>
          <button type="button" className="btn-soft" onClick={() => confirm(t('Tüm ilerleme silinsin mi? Geri alınamaz.', 'Delete all progress?')) && run(async () => { const d = await db(); for (const n of d.objectStoreNames) await d.clear(n as any); await app.reload() }, t('Sıfırlandı.', 'Reset.'))}>🗑 {t('Sıfırla', 'Reset')}</button>
        </div>
      </section>

      </>}

      <section className="card text-sm">
        <h2>{t('Kaynaklar ve lisanslar', 'Credits')}</h2>
        <ul className="muted list-disc pl-5">
          <li>CEFR-J Vocabulary Profile 1.5 (Tono Laboratory, TUFS) · Octanove Vocabulary Profile C1/C2 (CC BY-SA 4.0)</li>
          <li>FreeDict English–Turkish (GPL) · WordNet 3.0 (Princeton) · wordfreq</li>
          <li>Open Images fotoğrafları (CC BY 2.0; her kartta yazar adı) · IPA: eSpeak NG</li>
        </ul>
      </section>
    </Page>
  )
}
