import type {PaletteCue} from './types';

/**
 * Müzik dosyasına göre kenar palet zamanlaması. Anahtar: public/ altındaki müzik yolu.
 * Şarkıdaki renk sözleri için zamanları buraya ekle. Örnek:
 *   'music/butterflys-wings-30s.mp3': [{start: 6.2, end: 8.0, colors: ['red', 'yellow', 'blue']}],
 */
export const PALETTE_CUES: Record<string, PaletteCue[]> = {
  'music/butterflys-wings-30s.mp3': [],
  'music/fon.mp3': [],
};
