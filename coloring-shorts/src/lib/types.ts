/**
 * Konu (topic) tanımı. Yeni bir çizim-boyama videosu eklemek için yalnızca
 * bu yapıda bir nesne oluşturup src/topics/index.ts içinde kaydetmek yeterlidir.
 *
 * Tüm koordinatlar 1000 x 1000 birimlik "sanat alanı" içinde verilir.
 */
export type Pt = {x: number; y: number};

/** Parçanın rolü: animasyonlar (kanat çırpma, göz kırpma) bu role göre uygulanır. */
export type Role = string;

/** Kalemle çizilen dış hat. Sıra, çizim sırasını belirler. */
export type Outline = {
  id: string;
  role: Role;
  /** Açık ya da kapalı SVG path (yalnızca M, L, Q, C, A, Z komutları önerilir). */
  d: string;
};

/** Boya kalemiyle doldurulan bölge. Sıra, boyama sırasını belirler. */
export type Region = {
  id: string;
  role: Role;
  /** Kapalı path. Boya bu şeklin dışına taşmaz (clipPath ile kırpılır). */
  d: string;
  /** Boya kalemi (tarama çizgileri) rengi. */
  color: string;
  /** Kalemin gövde rengi; tanımsızsa `color` kullanılır. */
  crayon?: string;
  /** Yumuşak yayılan son katman: tek renk ya da [üst, alt] gradyan. */
  wash?: string | [string, string];
  /** Tarama çizgileri arası mesafe (birim). Varsayılan 34. */
  spacing?: number;
  /** Tarama açısı (derece). Varsayılan 0. */
  angle?: number;
  /** Kalem hızı (birim/sn). Topic.crayonSpeed üzerine yazar. */
  speed?: number;
};

/** Çizim bittikten sonra, belirli bir dış hat tamamlanınca belirir (göz beyazı, göz bebeği vb.). */
export type Fill = {
  id: string;
  role: Role;
  d: string;
  fill: string;
  /** Hangi Outline id'si tamamlanınca görünsün. */
  after: string;
};

export type FlapMotion = {
  role: Role;
  /** Dönme merkezi (kanat omzu). */
  pivot: Pt;
  /** +1 saat yönünde, -1 saat yönünün tersine. */
  sign: 1 | -1;
};

export type Topic = {
  id: string;
  /** Ekranın üstünde görünen başlık. */
  title: string;
  /** Başlığın altındaki çağrı metni. */
  subtitle: string;
  /** Final metni. */
  ending: string;
  /** Vurgu rengi (başlık alt yazısı vb.). */
  accent: string;

  outline: Outline[];
  regions: Region[];
  fills: Fill[];

  /** Kanat çırpma animasyonu uygulanacak roller. */
  flap: FlapMotion[];
  /** Kanat çırpma açısı (derece). */
  flapAmp: number;
  /** Göz kırpma animasyonu uygulanacak roller ve merkezleri. */
  blink: {role: Role; pivot: Pt}[];

  /** Final zıplamasının taban noktası ve yüksekliği. */
  hopPivot: Pt;
  hopHeight: number;
  /** Gölge elipsi. */
  shadow: {cx: number; cy: number; rx: number; ry: number};
  sparkleSpots: Pt[];
  sparkleColors: string[];

  /** Kalem/boya kalemi başlangıç ve bekleme noktası (ekran dışı olabilir). */
  pencilRest: Pt;
  crayonRest: Pt;
  /** Kalem hızları (birim/sn). */
  pencilSpeed?: number;
  crayonSpeed?: number;
};
