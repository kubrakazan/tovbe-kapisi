import {clamp01} from './geometry';

/** start..end aralığında 0..1 ilerleme. */
export const progress = (f: number, start: number, end: number) =>
  clamp01((f - start) / Math.max(1e-6, end - start));

/**
 * Finale: kanat çırpma pencereleri (F = finalin başladığı kare'ye göre).
 * Her pencere 4 çırpma periyodu içerir.
 */
const FLAP_WINDOWS: Array<[number, number]> = [
  [14, 70],
  [110, 166],
  [200, 256],
  [300, 356],
  [400, 456],
];
const FLAP_PERIOD = 14;

export const flapAngle = (f: number, F: number, amp: number): number => {
  for (const [a, b] of FLAP_WINDOWS) {
    const s = F + a;
    if (f >= s && f <= F + b) {
      const ph = (f - s) / FLAP_PERIOD;
      return (amp * (1 - Math.cos(2 * Math.PI * ph))) / 2;
    }
  }
  return 0;
};

/** Göz kırpma anları (F'ye göre). */
const BLINKS = [6, 66, 130, 196, 260, 330, 400];

/** 1 = açık, ~0.1 = kapalı. */
export const blinkScale = (f: number, F: number): number => {
  let s = 1;
  for (const b of BLINKS) {
    const v = Math.max(0, 1 - Math.abs(f - (F + b)) / 4);
    s = Math.min(s, 1 - 0.9 * v);
  }
  return s;
};

/** Final zıplaması: her periyotta bir zıplama, iniş anında hafif ezilme. */
export const hopState = (f: number, F: number, height: number) => {
  if (f < F) return {dy: 0, sx: 1, sy: 1, lift: 0};
  const period = 20;
  const u = ((f - F) % period) / period;
  const parab = 4 * u * (1 - u); // 0 yerde, 1 zirvede
  return {
    dy: -height * parab,
    sx: 1 + 0.05 * (1 - parab),
    sy: 1 - 0.05 * (1 - parab),
    lift: parab,
  };
};
