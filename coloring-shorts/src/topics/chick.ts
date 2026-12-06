import type {Topic} from '../lib/types';

/* ---- Şekiller (1000 x 1000 sanat alanı) ----
 * Gövde ve kafa iki dairenin birleşimi; kesişim noktaları (339.4, 395.6) ve (660.6, 395.6).
 */
const SILHOUETTE = 'M 339.4 395.6 A 170 170 0 1 1 660.6 395.6 A 260 260 0 1 1 339.4 395.6 Z';
const TUFT = 'M 470 182 C 468 130 498 104 540 118';

const EYE_L = 'M 400 340 A 30 30 0 1 1 460 340 A 30 30 0 1 1 400 340 Z';
const EYE_R = 'M 540 340 A 30 30 0 1 1 600 340 A 30 30 0 1 1 540 340 Z';
const PUPIL_L = 'M 424 342 A 14 14 0 1 1 452 342 A 14 14 0 1 1 424 342 Z';
const PUPIL_R = 'M 564 342 A 14 14 0 1 1 592 342 A 14 14 0 1 1 564 342 Z';
const SHINE_L = 'M 439 336 A 5 5 0 1 1 449 336 A 5 5 0 1 1 439 336 Z';
const SHINE_R = 'M 579 336 A 5 5 0 1 1 589 336 A 5 5 0 1 1 579 336 Z';

const CHEEK_L = 'M 362 416 A 26 26 0 1 1 414 416 A 26 26 0 1 1 362 416 Z';
const CHEEK_R = 'M 586 416 A 26 26 0 1 1 638 416 A 26 26 0 1 1 586 416 Z';

const BEAK = 'M 476 388 Q 500 378 524 388 Q 512 404 500 422 Q 488 404 476 388 Z';

const FOOT_L = 'M 406 846 L 406 912 Q 386 914 384 930 Q 382 940 396 940 L 448 940 Q 460 940 458 928 Q 456 914 432 912 L 430 846';
const FOOT_R = 'M 594 846 L 594 912 Q 614 914 616 930 Q 618 940 604 940 L 552 940 Q 540 940 542 928 Q 544 914 568 912 L 570 846';

const WING_L = 'M 318 500 C 270 520 236 580 250 650 C 258 690 290 712 330 700 C 352 690 356 640 340 600 Z';
const WING_R = 'M 682 500 C 730 520 764 580 750 650 C 742 690 710 712 670 700 C 648 690 644 640 660 600 Z';

export const chick: Topic = {
  id: 'chick',
  title: 'Yellow Chick',
  subtitle: "Let's color it!",
  ending: 'Great job!',
  accent: '#FF5C7A',

  // Kalemin çizim sırası: önce gövde, sonra detaylar.
  outline: [
    {id: 'body', role: 'body', d: SILHOUETTE},
    {id: 'tuft', role: 'body', d: TUFT},
    {id: 'eyeL', role: 'eyeL', d: EYE_L},
    {id: 'eyeR', role: 'eyeR', d: EYE_R},
    {id: 'cheekL', role: 'cheekL', d: CHEEK_L},
    {id: 'cheekR', role: 'cheekR', d: CHEEK_R},
    {id: 'beak', role: 'beak', d: BEAK},
    {id: 'footL', role: 'footL', d: FOOT_L},
    {id: 'footR', role: 'footR', d: FOOT_R},
    {id: 'wingL', role: 'wingL', d: WING_L},
    {id: 'wingR', role: 'wingR', d: WING_R},
  ],

  // Boya kalemlerinin sırası: önce gövde, sonra yanaklar, gaga, ayaklar ve kanatlar.
  regions: [
    {
      id: 'body', role: 'body', d: SILHOUETTE,
      color: '#FFC93C', crayon: '#FFD23F', wash: ['#FFE98A', '#FFB81C'],
      spacing: 46, speed: 1000,
    },
    {id: 'cheekL', role: 'cheekL', d: CHEEK_L, color: '#FF9EB5', crayon: '#FF8FAB', wash: '#FFA8BF', spacing: 22},
    {id: 'cheekR', role: 'cheekR', d: CHEEK_R, color: '#FF9EB5', crayon: '#FF8FAB', wash: '#FFA8BF', spacing: 22},
    {id: 'beak', role: 'beak', d: `${BEAK} Z`, color: '#FF8A1F', crayon: '#FF7A1A', wash: '#FF8A1F', spacing: 18},
    {id: 'footL', role: 'footL', d: `${FOOT_L} Z`, color: '#FF8A1F', crayon: '#FF7A1A', wash: '#FF8A1F', spacing: 18},
    {id: 'footR', role: 'footR', d: `${FOOT_R} Z`, color: '#FF8A1F', crayon: '#FF7A1A', wash: '#FF8A1F', spacing: 18},
    {
      id: 'wingL', role: 'wingL', d: `${WING_L}`,
      color: '#F79A2E', crayon: '#FF9F1C', wash: ['#FFC27A', '#F28A1C'],
      spacing: 26, angle: 60,
    },
    {
      id: 'wingR', role: 'wingR', d: `${WING_R}`,
      color: '#F79A2E', crayon: '#FF9F1C', wash: ['#FFC27A', '#F28A1C'],
      spacing: 26, angle: -60,
    },
  ],

  // Göz beyazı, göz bebeği ve parlaklık: ilgili göz dış hattı çizilince belirir.
  fills: [
    {id: 'whiteL', role: 'eyeL', d: EYE_L, fill: '#FFFFFF', after: 'eyeL'},
    {id: 'whiteR', role: 'eyeR', d: EYE_R, fill: '#FFFFFF', after: 'eyeR'},
    {id: 'pupilL', role: 'eyeL', d: PUPIL_L, fill: '#2B2630', after: 'eyeL'},
    {id: 'pupilR', role: 'eyeR', d: PUPIL_R, fill: '#2B2630', after: 'eyeR'},
    {id: 'shineL', role: 'eyeL', d: SHINE_L, fill: '#FFFFFF', after: 'eyeL'},
    {id: 'shineR', role: 'eyeR', d: SHINE_R, fill: '#FFFFFF', after: 'eyeR'},
  ],

  flap: [
    {role: 'wingL', pivot: {x: 330, y: 520}, sign: 1},
    {role: 'wingR', pivot: {x: 670, y: 520}, sign: -1},
  ],
  flapAmp: 26,
  blink: [
    {role: 'eyeL', pivot: {x: 430, y: 340}},
    {role: 'eyeR', pivot: {x: 570, y: 340}},
  ],

  hopPivot: {x: 500, y: 940},
  hopHeight: 90,
  shadow: {cx: 500, cy: 954, rx: 250, ry: 34},
  sparkleSpots: [
    {x: 120, y: 240}, {x: 880, y: 200}, {x: 90, y: 640}, {x: 920, y: 600},
    {x: 230, y: 90}, {x: 770, y: 90}, {x: 150, y: 940}, {x: 860, y: 930},
  ],
  sparkleColors: ['#FFB703', '#FF5C7A', '#4CC9F0', '#80ED99'],

  pencilRest: {x: 1180, y: 260},
  crayonRest: {x: 1180, y: 1500},
  pencilSpeed: 650,
  crayonSpeed: 800,
};
