import {FPS} from './constants';
import {angleAt, dist, hatch, lerpPt, pathLength, pointAt, Pt, clamp01} from './geometry';
import type {Topic} from './types';

/**
 * Zaman çizelgesi. Tüm süreler kare (frame) cinsindendir.
 *  - move: araç (kalem / boya kalemi) boşta, bir noktadan diğerine hareket eder.
 *  - draw: araç çizgiyi takip ederek çizer; `path` varsa gerçek SVG path'i izlenir.
 */
export type Step = {
  kind: 'move' | 'draw';
  start: number;
  end: number;
  from: Pt;
  to: Pt;
  path?: string;
  /** Hangi dış hat (kalem) ya da bölge (boya) bu adıma ait. */
  id?: string;
};

export type Window = {start: number; end: number};

export type Plan = {
  pencilSteps: Step[];
  crayonSteps: Step[];
  /** Dış hat id -> çizilme penceresi. */
  outline: Record<string, Window>;
  /** Bölge id -> boyama penceresi (start..end tarama, end..washEnd yumuşak yayılma). */
  regions: Record<string, Window & {washEnd: number}>;
  /** Bölge id -> tarama adımları. */
  spansByRegion: Record<string, Step[]>;
  /** Boyamanın bittiği kare (yayılma dahil). */
  colorStart: number;
  colorEnd: number;
  /** Kalemin ekrandan çekildiği kare. */
  pencilGone: number;
  /** Boya kaleminin son hareketinin bittiği kare. */
  crayonGone: number;
};

export const OUTLINE_START = 30;
export const WASH_FRAMES = 14;

const frames = (seconds: number, min: number, max = Infinity) =>
  Math.min(max, Math.max(min, Math.round(seconds * FPS)));

/** Serbest hareket: aracı kaldırıp hızlıca yeni noktaya taşır. */
const pushMove = (steps: Step[], from: Pt, to: Pt, at: number, speed: number): number => {
  const d = dist(from, to);
  if (d < 1) return at;
  const dur = frames(d / (speed * 2.2), 1, 26);
  steps.push({kind: 'move', start: at, end: at + dur, from, to});
  return at + dur;
};

export function buildPlan(topic: Topic): Plan {
  const pencilSteps: Step[] = [];
  const crayonSteps: Step[] = [];
  const outline: Plan['outline'] = {};
  const regions: Plan['regions'] = {};
  const spansByRegion: Plan['spansByRegion'] = {};

  // 1) Kalem: dış hatları sırayla çizer.
  const pSpeed = topic.pencilSpeed ?? 900;
  let t = OUTLINE_START;
  let pos = topic.pencilRest;
  for (const o of topic.outline) {
    const a = pointAt(o.d, 0);
    const b = pointAt(o.d, 1);
    t = pushMove(pencilSteps, pos, a, t, pSpeed);
    const dur = frames(pathLength(o.d) / pSpeed, 6);
    pencilSteps.push({kind: 'draw', start: t, end: t + dur, from: a, to: b, path: o.d, id: o.id});
    outline[o.id] = {start: t, end: t + dur};
    t += dur;
    pos = b;
  }
  t = pushMove(pencilSteps, pos, topic.pencilRest, t, pSpeed * 1.4);
  const pencilGone = t;

  // 2) Boya kalemleri: bölgeleri serpantin taramayla boyar, sonra yumuşak yayılma.
  const cSpeed = topic.crayonSpeed ?? 1000;
  t = pencilGone + 12; // boyama, tüm dış hatlar bittikten sonra başlar
  const colorStart = t;
  let cpos = topic.crayonRest;
  for (const r of topic.regions) {
    const speed = r.speed ?? cSpeed;
    const strokes = hatch(r.d, r.spacing ?? 34, r.angle ?? 0);
    const start = t;
    const list: Step[] = [];
    for (const s of strokes) {
      t = pushMove(crayonSteps, cpos, s.a, t, speed);
      const dur = frames(dist(s.a, s.b) / speed, 1);
      const step: Step = {kind: 'draw', start: t, end: t + dur, from: s.a, to: s.b, id: r.id};
      crayonSteps.push(step);
      list.push(step);
      t += dur;
      cpos = s.b;
    }
    regions[r.id] = {start, end: t, washEnd: t + WASH_FRAMES};
    spansByRegion[r.id] = list;
  }
  t = pushMove(crayonSteps, cpos, topic.crayonRest, t + WASH_FRAMES, cSpeed * 1.4);

  return {
    pencilSteps,
    crayonSteps,
    outline,
    regions,
    spansByRegion,
    colorStart,
    colorEnd: t,
    pencilGone,
    crayonGone: t,
  };
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export type ToolState = {pos: Pt; angle: number};

/** Verilen karede aracın konumu ve yönü. */
export function toolAt(steps: Step[], f: number, rest: Pt): ToolState {
  let cur: Step | undefined;
  for (const s of steps) {
    if (s.start <= f) cur = s;
    else break;
  }
  if (!cur) return {pos: rest, angle: 0};

  const span = Math.max(1, cur.end - cur.start);
  const t = clamp01((f - cur.start) / span);

  if (cur.kind === 'move') {
    const e = easeInOut(t);
    return {pos: lerpPt(cur.from, cur.to, e), angle: Math.atan2(cur.to.y - cur.from.y, cur.to.x - cur.from.x)};
  }
  if (cur.path) {
    return {pos: pointAt(cur.path, t), angle: angleAt(cur.path, t)};
  }
  return {
    pos: lerpPt(cur.from, cur.to, t),
    angle: Math.atan2(cur.to.y - cur.from.y, cur.to.x - cur.from.x),
  };
}
