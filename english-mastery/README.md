# English Mastery — 30 günlük İngilizce akademisi

Türkçe konuşan bir öğretmen/araştırmacı için kişisel İngilizce çalışma uygulaması (React + TypeScript + Vite + Tailwind, PWA, IndexedDB, Node/Express + SQLite).

## Sade mod: günlük kalıp dersi (varsayılan)

Uygulama açılınca yalnızca **Ders · Tekrar · Kalıplar · Ayarlar** görünür. Her gün 5 bölüm, her bölüm 4 kalıp:

1. 👂 **Dinle ve oku** – kalıp, Türkçe anlamı ve 5 örnek ("Hepsini dinle")
2. ✅ **Test** – dinleme (4), boşluk doldurma (4), kelime sıralama (4)
3. ✍️ **Cümle kur** – her kalıpla kendi cümlen (yazarak; destekleyen tarayıcıda konuşarak)
4. 🏆 **Sonuç** – puan ve yanlışların; yanlış kalıplar erken tekrara girer

Bir kalıp, en az bir doğru hatırlama ve kendi cümlenle "öğrenildi" olur. Tekrar aralıkları 1, 3, 7, 14, 30 gün.
İçerik: `public/content/speaking-patterns-tr-en.json` (50 gün, 1000 kalıp çalışması, 5000 örnek; değiştirilmeden kullanılır).
Diğer bölümler silinmedi: **Ayarlar → Tüm bölümleri göster**.

## MacBook'ta başlatma

Gerekli: [Node.js](https://nodejs.org) 22 veya üstü.

```bash
cd english-mastery
npm ci
npm run build
npm start            # http://localhost:8787
```

Ya da `scripts/mac/start.command` dosyasına çift tıklayın. Geliştirme: `npm run dev` (http://localhost:5173).
Konuşma tanıma için Chrome veya Safari kullanın.

## İçerik

| İçerik | Miktar |
|---|---|
| Tam kelime kartı (iki örnek + çeviri, birliktelik) | 1203 |
| Ek seviye kelimesi (A1–C2) | 6176 |
| Toplam | 7379 |
| Fotoğraflı kart | 198 |
| Cümle kalıbı / örnek (günlük programda 300) | 325 / 4.875 |
| Podcast (30 günlük + 6 ileri) | 36 |
| Sahne | 30 |
| Gramer konusu | 14 |

**Seviye paketleri:** A1, A2 (8'er paket), B1, B2 (7'şer), C1, C2 (3'er). Her pakette kelime, dinleme, podcast, okuma, konuşma ve yazma var.
Film sahnesi, kalıp ve gramer bağlantıları A1–B2 paketlerindedir; C1–C2 için henüz sahne/kalıp/gramer yazılmadı.

## Yapay zekâ ve ses servisleri (hepsi isteğe bağlı)

`.env.example` dosyasını `.env` olarak kopyalayın, istediğiniz anahtarı yazın, sunucuyu yeniden başlatın.
Sonra uygulamada **Ayarlar**: hesap açın (ücretli uçlar giriş ister) ve sağlayıcıyı seçin.

| Değişken | Açtığı özellik | Anahtar yoksa |
|---|---|---|
| `ANTHROPIC_API_KEY` | Serbest konuşma koçu, cümle geri bildirimi | Hazır sorular + kural tabanlı kontrol |
| `OPENAI_API_KEY` | Koç (alternatif), doğal TTS, sunucu STT, görsel üretimi | Cihaz sesi, tarayıcı tanıma |
| `ELEVENLABS_API_KEY` | Doğal TTS | Cihaz sesi |
| `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION` | **Telaffuz puanlaması** | Puanlama kapalı |

Koç varsayılan olarak `claude-opus-5-6` modelini sunucu taraflı "fallback" ile kullanır (bu modelde 30 günlük veri saklama gerekir); `ANTHROPIC_MODEL` ile değiştirilebilir.
Üretilen ses ve görseller `data/cache` ve tarayıcıda önbelleğe alınır.

## Hatırlatmalar

- **Web Push:** Ayarlar → *Bildirimleri aç*. Sunucu zamanlayıcısı ders, tekrar, eksik görev ve pazar günü haftalık rapor gönderir. Sunucu kapalıysa bildirim gelmez. İlerleme özeti, uygulama son açıldığındaki hâlidir.
- **MacBook yerel hatırlatma:** `bash scripts/mac/install-reminder.sh 21:00` (kaldırmak için `--remove`). Saatinde bildirim gösterip uygulamayı açar.

## Yayımlama (iPhone/iPad için)

PWA kurulumu, mikrofon ve push için **HTTPS** gerekir. Node sunucusunu kalıcı diskli bir ortamda (VPS, Railway, Fly.io vb.) çalıştırın:

```bash
npm ci && npm run build
HOST=0.0.0.0 PORT=8787 DATA_DIR=/kalici/veri npm start
```

Önüne HTTPS sonlandıran bir proxy koyun, **ilk hesabı hemen siz açın** (ilk kayıt açıktır; sonrakiler `INVITE_CODE` ister).
iPhone/iPad: Safari → Paylaş → *Ana Ekrana Ekle*.

Supabase kullanılmadı; eşdeğeri olarak sunucuda SQLite + kullanıcı hesabı vardır. Eşitleme elle yapılır (yedekle / sunucudan al).

## Testler

```bash
npm test                        # tekrar algoritması, planlayıcı, dil kontrolü, bildirim zamanlaması
npm run build && npm run e2e    # tarayıcıda uçtan uca (Playwright gerekir: npm i -D playwright && npx playwright install chromium)
```

## Öğrenme modeli nasıl uygulanıyor

- **Aralıklı tekrar:** FSRS (ts-fsrs), başlangıç merdiveni 0-1-3-7-14-28 gün. Yanlış cevap 10 dakika sonra geri gelir.
- **"Kalıcı öğrenildi":** en az iki ayrı günde hatırlama + dinleme + cümlede kullanma kanıtı ve uzun aralık gerekir.
- **Four Strands:** 120 dakikalık planda her alan 30 dk; gerçek süre ölçülür ve geride kalan alan önerilir.
- **Uyarlama:** yeni kelime hedefi tekrar başarısına ve birikmiş yüke göre, podcast hızı dinleme puanına göre değişir.

## Speaking Pattern Lab (alt menü → Lab)

- **Bugünün programı:** tekrar, 10 yeni kalıp, 35 kelime, 150 örnek (tanı 50, anla 50, hatırla 30, kullan 20), podcast, sahne, shadowing, soru-cevap, doğaçlama, gün sonu.
- **Kalıp sayfası:** 8 aşama (keşfet, dinle, shadowing, kelime değiştir, hatırla, hızlı cevap, konuş, kalıcılık testi: 1/3/7/14/30 gün, FSRS ile uyarlanır).
- "Öğrenildi" için farklı günlerde hatasız, bağımsız kullanım gerekir. Bazı kalıplar otomatik doğrulanamaz; uygulama bunu söyler.
- Sahne ve podcastler, kalıpların yazılı soru-cevap çiftlerinden kurulur (bağlantılı bir hikâye değildir).

## AI İngilizce Öğretmenim (alt menü → Öğretmenim)

1. **Serbest konuşma stüdyosu:** konu seç, konuş veya yaz, "Bitirdim, analiz et".
2. **Karşılıklı konuşma:** anında / sonda / yalnızca önemli hata düzeltme modu.
3. **Benim İngilizce Kitabım:** bölümler, haftalık karşılaştırma, **PDF** (Yazdır → PDF olarak kaydet).
4. **Karıştırılan kelimeler** (11 grup), **düşünme refleksi**, **bugünkü kişisel ders**.
5. Silme: her bölümde ayrı, öğretmen ana sayfasında tümü (ses kayıtları dahil).

| | Anahtarsız | Anahtarla (`ANTHROPIC_API_KEY` veya `OPENAI_API_KEY`, giriş gerekli) |
|---|---|---|
| Hata düzeltme | Sınırlı kural listesi; çoğu hatayı yakalayamaz | Yapay zekâ analizi (`/api/analyze`) |
| Doğal / sade sürüm, kelime önerisi | Yok | Var |
| Yeni kişisel kalıp (≥15 örnek) | Yok; kütüphanedeki kalıplara bağlanır | Üretilir, "yapay zekâ üretimi" diye işaretlenir |
| Sohbet soruları | Hazır | Cevaba göre |

Bu istekler ücretlidir. `claude-opus-5-6`: milyon girdi jetonu 4 $, çıktı 20 $ (Aralık 2026). Yapay zekâ yolu gerçek servisle henüz denenmedi; yalnızca taklit yanıtla test edildi.

## Bilinmesi gerekenler

- Sahneler gerçek video **değildir**: çizim, metin okuma sesi ve eşzamanlı altyazı. Kendi videonuzu yükleyebilirsiniz.
- Konuşma tanıma eşleşmesi telaffuz puanı **değildir**.
- Ek kelimelerden 2747'sinin Türkçesi açık sözlükten **otomatik** alındı ve uygulamada işaretlidir; bazıları eski veya yanlış anlamda olabilir. B2–C2'de çevirisi bulunamayan yaklaşık 1380 kelime dahil edilmedi. Elle yazılan çeviri ve örnekler de bağımsız bir editör tarafından denetlenmedi.
- Fotoğrafı olmayan kartlarda örnek cümle "sahne" olarak gösterilir; OpenAI anahtarıyla görsel üretilebilir.
- Seviye testi ve beceri puanları uygulama içi tahmindir. Tüm kelimelerin bir ayda öğrenileceği garanti edilmez.
- Yapay zekâ, TTS, STT, Azure ve görsel uçları anahtar olmadan **gerçek servislerle test edilmedi**.

## İçeriği yeniden üretme

```bash
python3 scripts/build_content.py                 # espeak-ng, wordfreq
python3 scripts/build_levels.py                  # nltk + WordNet, apt: dict-freedict-eng-tur
```

## Kaynaklar ve lisanslar

- CEFR-J Vocabulary Profile 1.5 — Tono Laboratory, Tokyo University of Foreign Studies (atıf gerekir)
- Octanove Vocabulary Profile C1/C2 1.0 — CC BY-SA 4.0
- FreeDict English–Turkish — GPL; `public/content/lex.json` içindeki otomatik çeviriler bu lisansa tabidir
- WordNet 3.0 — Princeton University
- Fotoğraflar — Open Images, CC BY 2.0 (yazar adı her kartta)
- IPA — eSpeak NG
