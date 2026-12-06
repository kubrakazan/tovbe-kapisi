import type {Topic} from '../lib/types';

/* Kelebek: aynı sistemin farklı bir konu ile çalıştığını göstermek için. */
const BODY = 'M 486 320 Q 486 286 500 286 Q 514 286 514 320 L 512 760 Q 512 782 500 782 Q 488 782 488 760 Z';
const ANTENNA_L = 'M 494 296 Q 470 220 428 196';
const ANTENNA_R = 'M 506 296 Q 530 220 572 196';

const UPPER_L = 'M 486 430 C 380 300 170 270 140 380 C 118 470 250 520 486 490 Z';
const UPPER_R = 'M 514 430 C 620 300 830 270 860 380 C 882 470 750 520 514 490 Z';
const LOWER_L = 'M 486 500 C 400 520 250 560 262 650 C 272 720 400 716 486 600 Z';
const LOWER_R = 'M 514 500 C 600 520 750 560 738 650 C 728 720 600 716 514 600 Z';

const SPOT_L = 'M 264 380 A 36 36 0 1 1 336 380 A 36 36 0 1 1 264 380 Z';
const SPOT_R = 'M 664 380 A 36 36 0 1 1 736 380 A 36 36 0 1 1 664 380 Z';

export const butterfly: Topic = {
  id: 'butterfly',
  title: 'Colorful Butterfly',
  subtitle: "Let's color the wings!",
  ending: 'Wonderful!',
  accent: '#8E44AD',

  outline: [
    {id: 'body', role: 'body', d: BODY},
    {id: 'antennaL', role: 'body', d: ANTENNA_L},
    {id: 'antennaR', role: 'body', d: ANTENNA_R},
    {id: 'upperL', role: 'upperL', d: UPPER_L},
    {id: 'upperR', role: 'upperR', d: UPPER_R},
    {id: 'lowerL', role: 'lowerL', d: LOWER_L},
    {id: 'lowerR', role: 'lowerR', d: LOWER_R},
  ],

  regions: [
    {id: 'upperL', role: 'upperL', d: UPPER_L, color: '#FF6FA3', crayon: '#FF5C93', wash: ['#FFB3CF', '#FF4F8B'], spacing: 30},
    {id: 'upperR', role: 'upperR', d: UPPER_R, color: '#FF6FA3', crayon: '#FF5C93', wash: ['#FFB3CF', '#FF4F8B'], spacing: 30},
    {id: 'lowerL', role: 'lowerL', d: LOWER_L, color: '#FFB347', crayon: '#FFA62B', wash: ['#FFE0A3', '#FF9A1F'], spacing: 30},
    {id: 'lowerR', role: 'lowerR', d: LOWER_R, color: '#FFB347', crayon: '#FFA62B', wash: ['#FFE0A3', '#FF9A1F'], spacing: 30},
    {id: 'body', role: 'body', d: BODY, color: '#8B5A2B', crayon: '#7A4A22', wash: '#8B5A2B', spacing: 24, speed: 800},
  ],

  fills: [
    {id: 'spotL', role: 'upperL', d: SPOT_L, fill: '#FFFFFF', after: 'upperL'},
    {id: 'spotR', role: 'upperR', d: SPOT_R, fill: '#FFFFFF', after: 'upperR'},
  ],

  flap: [
    {role: 'upperL', pivot: {x: 500, y: 480}, sign: 1},
    {role: 'upperR', pivot: {x: 500, y: 480}, sign: -1},
    {role: 'lowerL', pivot: {x: 500, y: 480}, sign: 1},
    {role: 'lowerR', pivot: {x: 500, y: 480}, sign: -1},
  ],
  flapAmp: 18,
  blink: [],

  hopPivot: {x: 500, y: 780},
  hopHeight: 70,
  shadow: {cx: 500, cy: 792, rx: 150, ry: 22},
  sparkleSpots: [
    {x: 120, y: 200}, {x: 880, y: 180}, {x: 90, y: 560}, {x: 920, y: 560},
    {x: 200, y: 900}, {x: 800, y: 900},
  ],
  sparkleColors: ['#FFD166', '#FF6FA3', '#8E44AD', '#06D6A0'],

  pencilRest: {x: 1180, y: 260},
  crayonRest: {x: 1180, y: 1500},
  pencilSpeed: 650,
  crayonSpeed: 800,
};
