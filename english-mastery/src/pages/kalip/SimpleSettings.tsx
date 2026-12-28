import { Link } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Page, Say } from '../../components/ui.tsx'

export default function SimpleSettings() {
  const { t, settings, setSettings } = useApp()
  return <Page title={t('Ayarlar', 'Settings')} back="/">
    <section className="card space-y-3">
      <label className="block">{t('Aksan', 'Accent')}<select className="input" value={settings.accent} onChange={(e) => setSettings({ accent: e.target.value as 'US' | 'UK' })}><option value="US">Amerikan</option><option value="UK">İngiliz</option></select></label>
      <label className="block">{t('Konuşma hızı', 'Speed')} ({settings.rate})<input type="range" className="w-full" min={0.6} max={1.2} step={0.05} value={settings.rate} onChange={(e) => setSettings({ rate: Number(e.target.value) })} /></label>
      <Say text="I want to improve my English." label={t('Sesi dene', 'Test voice')} />
      <label className="block">{t('Tema', 'Theme')}<select className="input" aria-label={t('Tema', 'Theme')} value={settings.theme} onChange={(e) => setSettings({ theme: e.target.value as 'system' | 'light' | 'dark' })}><option value="system">{t('Sistem', 'System')}</option><option value="light">{t('Açık', 'Light')}</option><option value="dark">{t('Koyu', 'Dark')}</option></select></label>
    </section>
    <section className="card space-y-2">
      <p>{t('Kelime, podcast, film, konuşma koçu gibi diğer bölümler gizli. Kayıtların duruyor.', 'Other modules are hidden; your data is kept.')}</p>
      <button type="button" className="btn-soft" onClick={() => setSettings({ focus: false })}>{t('Tüm bölümleri göster', 'Show all modules')}</button>
      <Link to="/settings/all" className="block underline">{t('Gelişmiş ayarlar (yedek, hatırlatma, API)', 'Advanced settings')}</Link>
    </section>
  </Page>
}
