import { Link } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { Page } from '../../components/ui.tsx'
import { AiNotice, ConfirmButton, useAi } from './common.tsx'

export default function TutorHub() {
  const app = useApp()
  const { t, sessions, errors } = app
  const ai = useAi()
  const card = (to: string, icon: string, title: string, sub: string) => <Link to={to} className="card flex items-center gap-3"><span className="text-3xl">{icon}</span><span><b>{title}</b><span className="muted block text-sm">{sub}</span></span></Link>
  return <Page title={t('AI İngilizce Öğretmenim', 'My AI English tutor')} sub="Konuş → analiz et → düzelt → kalıp çıkar → öğren → tekrar et → yeniden konuş" back="/">
    <AiNotice ai={ai} />
    {card('/tutor/today', '🧭', t('Bugünkü kişisel dersim', "Today's personal lesson"), t('Hatalarına ve konuşmalarına göre', 'Built from your mistakes'))}
    {card('/tutor/speak', '🎙', t('Serbest konuşma stüdyosu', 'Free speech studio'), t('Anlat, sonra analiz', 'Talk, then analyse'))}
    {card('/tutor/talk', '🗣', t('Karşılıklı konuşma öğretmeni', 'Conversation teacher'), t('Tek tek soru, üç düzeltme modu', 'Three correction modes'))}
    {card('/tutor/book', '📘', t('Benim İngilizce Kitabım', 'My English book'), `${sessions.length} ${t('bölüm', 'chapters')}`)}
    {card('/tutor/words', '⚖️', t('Karıştırılan kelimeler', 'Confused words'), 'do/make · say/tell · in/on/at …')}
    {card('/tutor/reflex', '⚡', t('İngilizce düşünme refleksi', 'Think in English'), t('Görsel, zaman, doğaçlama', 'Pictures, tenses, timed talk'))}
    {card('/lab', '💬', 'Speaking Pattern Lab', `${app.content.patterns.length} ${t('kalıp', 'patterns')}`)}
    {card('/errors', '📓', t('Hata defteri', 'Mistakes'), `${errors.filter((e) => !e.resolved).length} ${t('açık', 'open')}`)}
    <section className="card space-y-2 text-sm"><h2>{t('Ücret ve gizlilik', 'Cost and privacy')}</h2>
      <p>{t('Ücretli servisler yalnızca sunucuda anahtar tanımlıysa ve giriş yaptıysan çalışır: yapay zekâ (Anthropic veya OpenAI), doğal ses (OpenAI/ElevenLabs), telaffuz puanı (Azure). Anthropic claude-opus-5-6 liste fiyatı milyon girdi jetonu başına 4 $, çıktı jetonu başına 20 $’dır (Aralık 2026; güncel fiyatı sağlayıcıdan kontrol et).', 'Paid services need server keys.')}</p>
      <p>{t('Konuşmaların ve ses kayıtların bu cihazda saklanır. Daha önce sunucuya yedek aldıysan, sildikten sonra yeniden yedekle.', 'Data stays on this device.')}</p>
      <ConfirmButton label={'🗑 ' + t('Konuşma geçmişimi ve ses kayıtlarımı sil', 'Delete history')} onConfirm={() => void app.deleteSessions()} />
    </section>
  </Page>
}
