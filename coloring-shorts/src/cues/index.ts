import type {PaletteCue} from './types';
import {BUTTERFLY_CUES} from './butterflys-wings';

/**
 * Müzik dosyasına göre kenar palet zamanlaması. Anahtar: public/ altındaki müzik yolu.
 * Şarkıdaki renk sözleri için zamanları buraya ekle. Örnek:
 *   'music/butterflys-wings-30s.mp3': [{start: 6.2, end: 8.0, colors: ['red', 'yellow', 'blue']}],
 */
export const PALETTE_CUES: Record<string, PaletteCue[]> = {
  'music/butterflys-wings-30s.mp3': BUTTERFLY_CUES,
  'music/fon.mp3': [],
};
