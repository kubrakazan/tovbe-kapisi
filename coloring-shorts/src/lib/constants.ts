/** Video ayarları: YouTube Shorts, 1080 x 1920, 30 sn, 30 fps. */
export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const DURATION_SECONDS = 30;
export const DURATION_FRAMES = FPS * DURATION_SECONDS;

/**
 * 1000 x 1000 sanat alanının ekrandaki yerleşimi.
 * Üst ~250 px ve alt ~350 px Shorts arayüzü tarafından kaplanabileceği için
 * çizim ortada tutulur.
 */
export const ART_SCALE = 0.96;
export const ART_X = (WIDTH - 1000 * ART_SCALE) / 2;
export const ART_Y = 1000 - 560 * ART_SCALE;
