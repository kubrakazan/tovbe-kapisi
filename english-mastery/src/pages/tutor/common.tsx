import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../lib/store.tsx'
import { serverStatus } from '../../lib/api.ts'
import { Say } from '../../components/ui.tsx'
import { join } from '../../lib/lab.ts'
import type { TutorSession } from '../../lib/types.ts'
import { stats } from '../../lib/tutor.ts'

/** Ayarlarda seçili yapay zekâ sağlayıcısı gerçekten kullanılabiliyor mu? */
export function useAi(): 'anthropic' | 'openai' | null {
  const { settings } = useApp()
  const [ai, setAi] = useState<'anthropic' | 'openai' | null>(null)
  useEffect(() => {
    const c = settings.chat
    if (c === 'none') return setAi(null)
    void serverStatus().then((s) => setAi(s?.[c] ? c : null))
  }, [settings.chat])
  return ai
}

export function AiNotice({ ai }: { ai: string | null }) {
  const { t } = useApp()
  return <p className="rounded-2xl bg-sky-soft p-3 text-sm dark:bg-slate-800">
    {ai ? <>🤖 {t('Yapay zekâ açık', 'AI on')} ({ai}). {t('Konuşma metnin bu sağlayıcıya gönderilir; her istek ücretlidir.', 'Your text is sent to this provider; each request is billed.')}</>
      : <>{t('Ücretsiz mod: yalnızca bilinen hata kuralları kontrol edilir ve sorular hazırdır. Doğal/basit sürüm, yeni kalıp üretimi ve cevaba göre soru için sunucuda API anahtarı ve Ayarlar’da sağlayıcı seçimi gerekir.', 'Free mode: rule-based checks only. AI features need an API key.')} <Link to="/settings" className="underline">{t('Ayarlar', 'Settings')}</Link></>}
  </p>
}

/** Konuşma sonu analiz ekranı ve kitap bölümü (aynı içerik). */
export function Report({ s, open = false }: { s: TutorSession; open?: boolean }) {
  const { t, content } = useApp()
  const patterns = s.patternIds.map((id) => content.patterns.find((p) => p.id === id)!).filter(Boolean)
  const m = stats(s)
  const Block = ({ title, text }: { title: string; text?: string }) => <section className="card space-y-2"><h2>{title}</h2>
    {text ? <><p className="whitespace-pre-wrap">{text}</p><Say text={text} label={t('Dinle', 'Listen')} /></> : <p className="muted">{t('Bu sürüm için yapay zekâ bağlantısı gerekir.', 'Needs an AI connection.')}</p>}
  </section>
  return <div className="space-y-3" data-testid="report">
    <Block title={`1. ${t('Senin konuşman', 'Your speech')}`} text={s.original} />
    <p className="muted text-sm">{m.words} {t('kelime', 'words')} · {m.unique} {t('farklı', 'unique')} · {m.per100} {t('hata / 100 kelime', 'mistakes / 100 words')}</p>
    <section className="card space-y-3"><h2>2–3. {t('Hata ve doğrusu', 'Mistakes and fixes')}</h2>
      {s.fixes.length ? <table className="w-full table-fixed text-left text-sm"><thead><tr><th className="pr-2">{t('Senin cümlen', 'Yours')}</th><th>{t('Doğrusu', 'Correct')}</th></tr></thead>
        <tbody>{s.fixes.map((f, i) => <tr key={i} className="border-t border-slate-200 align-top dark:border-slate-700">
          <td className="py-2 pr-2 text-rose-600">{f.original}</td>
          <td className="py-2"><span className="text-emerald-700 dark:text-emerald-400">{f.uncertain ? t('Emin değilim: ', 'Not sure: ') : ''}{f.corrected}</span><p className="muted">{f.explanation}</p><Say text={f.corrected} /></td>
        </tr>)}</tbody></table> : <p>{t('Bilinen bir hata bulunmadı.', 'No known mistake found.')}{!s.ai && ' ' + t('Bu kontrol her hatayı yakalamaz.', 'The free check misses many mistakes.')}</p>}
      {!!s.unclear.length && <div><b>{t('Anlamından emin olunamayanlar', 'Unclear')}</b>{s.unclear.map((u, i) => <p key={i} className="text-sm">“{u.text}” — {u.interpretation}</p>)}</div>}
    </section>
    <Block title={`4. ${t('Düzeltilmiş hâli', 'Corrected')}`} text={s.corrected} />
    <Block title={`5. ${t('Daha doğal İngilizce', 'More natural')}`} text={s.natural} />
    <Block title={`6. ${t('Seviyene uygun sade sürüm', 'Simpler version')}`} text={s.simple} />
    <section className="card space-y-2"><h2>7. {t('Öğrenilecek kelimeler', 'Words to learn')}</h2>
      {s.vocabulary.length ? s.vocabulary.map((v) => <p key={v.word} className="flex gap-2"><Say text={v.word} /><span><b>{v.word}</b> — {v.tr}<span className="muted block text-sm">{v.example}</span></span></p>)
        : <p className="muted">{s.ai ? t('Öneri yok.', 'None.') : t('Kelime önerisi için yapay zekâ bağlantısı gerekir.', 'Needs AI.')}</p>}
    </section>
    <section className="card space-y-2"><h2>8. {t('Öğrenilecek kalıplar', 'Patterns to learn')}</h2>
      {patterns.length ? patterns.map((p) => <details key={p.id} open={open}><summary className="cursor-pointer font-semibold">{p.frame} — {p.tr}{p.id.startsWith('c') && ` (${t('yapay zekâ üretimi', 'AI-generated')})`}</summary>
        <p className="muted text-sm">{p.use} {p.logic}</p>
        <ul className="space-y-1 py-2">{p.ex.map((e) => <li key={join(e.parts)} className="flex gap-2 text-sm"><Say text={join(e.parts)} /><span>{join(e.parts)}<span className="muted block">{e.tr}</span></span></li>)}</ul>
        <Link to={`/lab/p/${p.id}?stage=swap`} className="btn-soft no-print">{t('Değiştir, tekrar et, alıştır', 'Practise in the lab')}</Link>
      </details>) : <p className="muted">{t('Bu konuşmadan yeni kalıp çıkmadı.', 'No pattern from this speech.')}</p>}
    </section>
    <section className="card space-y-1"><h2>9. {t('Karıştırılan kelime ve edatlar', 'Confused words')}</h2>
      {s.confused.length ? s.confused.map((c) => <p key={c.pair}><b>{c.pair}</b> — {c.note}</p>) : <p className="muted">—</p>}
      <Link to="/tutor/words" className="btn-soft no-print">{t('Karıştırılan kelimeler laboratuvarı', 'Confused words lab')}</Link>
    </section>
    <section className="card space-y-1"><h2>10. {t('Başarılı ifadeler', 'What went well')}</h2>{s.strengths.length ? s.strengths.map((x) => <p key={x}>✓ {x}</p>) : <p className="muted">—</p>}</section>
    <section className="card"><h2>11. {t('Sıradaki çalışma', 'Next step')}</h2><p>{s.nextStep}</p></section>
  </div>
}

/** İki dokunuşla onaylanan silme düğmesi (onay penceresi açılamayan yerlerde de çalışır). */
export function ConfirmButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const { t } = useApp()
  const [sure, setSure] = useState(false)
  return <button type="button" className={sure ? 'btn !bg-rose-600' : 'btn-soft'} onClick={() => { if (sure) { setSure(false); onConfirm() } else setSure(true) }}>
    {sure ? t('Emin misin? Geri alınamaz — tekrar dokun', 'Sure? Tap again') : label}
  </button>
}
