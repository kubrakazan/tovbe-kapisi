# Çizim ve Boyama Shorts Üretici (Remotion)

Konu parametresini değiştirerek farklı **çizim + boyama** YouTube Shorts videoları üreten
yeniden kullanılabilir bir Remotion projesi.

- Çözünürlük: 1080 × 1920 · Süre: 30 sn · FPS: 30 · Hedef: 2–6 yaş
- Harici ücretli video API'si kullanılmaz; her şey SVG + React + Remotion ile çizilir.
- Çıktı: MP4 (H.264, `out/` klasörü)

## Kurulum

```bash
cd coloring-shorts
npm install
```

Chromium: Remotion kendi tarayıcısını indirmeye çalışmaz; bu ortamda hazır bir headless Chromium
varsa `REMOTION_CHROME` ortam değişkeniyle gösterilebilir:

```bash
export REMOTION_CHROME=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
```

## Önizleme (Remotion Studio)

```bash
npm start
```

Studio'da `ColoringShort` kompozisyonunu seç; sağdaki **Props** panelinden `topicId`
(açılır liste) ve `musicFile` alanlarını değiştirip canlı izleyebilirsin.

## Video render (MP4)

```bash
npm run render:chick          # out/chick.mp4
npm run render:butterfly      # out/butterfly.mp4
npm run render -- <konu>      # herhangi bir kayıtlı konu
```

Müzik eklemek için (sonradan da eklenebilir):

```bash
# public/music/fon.mp3 dosyasını koy, sonra:
npm run render -- chick --music=music/fon.mp3
```

Tek kare PNG (kontrol için):

```bash
npm run render -- chick --still=480
```

## Yeni bir konu eklemek

Sistemin çekirdeğinde konuya özel bir şey yoktur. Yeni bir konu için:

1. `src/topics/<konu>.ts` dosyasında bir `Topic` nesnesi oluştur (`src/lib/types.ts`'e bak):
   - `outline`: kalemle çizilecek dış hatlar (SVG path), çizim sırasıyla.
   - `regions`: boyanacak kapalı bölgeler, boyama sırasıyla. Boya kalemi bölgenin içinde
     serpantin çizgiler çeker; `clipPath` ile çizgilerin dışına taşmaz.
   - `fills`: göz beyazı, göz bebeği gibi çizgi tamamlanınca beliren dolgular.
   - `flap`, `blink`: kanat çırpma ve göz kırpma animasyonu uygulanacak roller.
2. `src/topics/index.ts` içindeki `TOPICS` nesnesine ekle.
3. `npm run render -- <konu>` ile render et.

Koordinatlar 1000 × 1000 birimlik sanat alanında verilir. Örnek konular: `chick` (civciv),
`butterfly` (kelebek).

## Dosya yapısı

```
src/
  lib/
    constants.ts   video boyutları ve yerleşim
    types.ts       Topic tipi (konu sözleşmesi)
    geometry.ts    path ölçümü, nokta/teğet, boya tarama çizgileri (serpantin)
    plan.ts        zaman çizelgesi: kalem hareketleri, çizgi ve boyama adımları
    anim.ts        kanat çırpma, göz kırpma, zıplama, ilerleme
  components/
    Tool.tsx       kalem ve boya kalemi (ucu çizgiyi takip eder)
  topics/
    index.ts       konu kaydı (TOPICS)
    chick.ts       civciv
    butterfly.ts   kelebek
  ColoringShort.tsx  ana sahne (kâğıt, boyalar, dış hatlar, finale)
  Root.tsx           Remotion kompozisyonu ve Studio props şeması
scripts/render.mjs   konu seçerek render
```

## Zamanlama (civciv)

| Süre | Sahne |
|---|---|
| 0–1 sn | Boş beyaz kâğıt, başlık belirir |
| ~1–8 sn | Kalem gövde, göz, yanak, gaga, ayak ve kanat dış hatlarını çizer |
| ~8–18 sn | Boya kalemleri sırayla gövde, yanak, gaga, ayak ve kanatları boyar |
| ~18 sn → sonu | Finale: göz kırpar, kanat çırpar, zıplar, yıldızlar parlar |

Süreler kalem/boya hızlarından (`pencilSpeed`, `crayonSpeed`, bölge `speed`) hesaplanır;
bir konu 30 saniyeye sığmazsa hızları artır.
