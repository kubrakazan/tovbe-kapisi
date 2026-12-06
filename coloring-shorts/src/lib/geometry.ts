import {svgPathProperties} from 'svg-path-properties';
import type {Pt} from './types';

export type {Pt};

/** Bir çizgi parçası: `a` noktasından `b` noktasına çizilir. */
export type Stroke = {a: Pt; b: Pt};

type PathMeasure = InstanceType<typeof svgPathProperties>;
const cache = new Map<string, PathMeasure>();
const measure = (d: string): PathMeasure => {
  let p = cache.get(d);
  if (!p) {
    p = new svgPathProperties(d);
    cache.set(d, p);
  }
  return p;
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export const pathLength = (d: string): number => measure(d).getTotalLength();

/** Path üzerinde normalize konum (0..1) noktası. */
export const pointAt = (d: string, t: number): Pt => {
  const p = measure(d);
  const q = p.getPointAtLength(clamp01(t) * p.getTotalLength());
  return {x: q.x, y: q.y};
};

/** Path üzerinde normalize konumdaki teğet açısı (radyan). */
export const angleAt = (d: string, t: number): number => {
  const p = measure(d);
  const L = p.getTotalLength();
  const s = Math.min(L - 0.5, Math.max(0.5, clamp01(t) * L));
  const v = p.getTangentAtLength(s);
  return Math.atan2(v.y, v.x);
};

/** Path'i çokgene dönüştürür (boyama tarama hattı için). */
export const samplePolygon = (d: string, n = 360): Pt[] => {
  const p = measure(d);
  const L = p.getTotalLength();
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const q = p.getPointAtLength((L * i) / n);
    pts.push({x: q.x, y: q.y});
  }
  return pts;
};

const bounds = (pts: Pt[]) => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {minX, minY, maxX, maxY};
};

/** Yatay bir tarama çizgisinin çokgenle kesişen iç aralıkları. */
const scanline = (poly: Pt[], y: number): Array<[number, number]> => {
  const xs: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
  }
  xs.sort((p, q) => p - q);
  const spans: Array<[number, number]> = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > 2) spans.push([xs[i], xs[i + 1]]);
  }
  return spans;
};

/**
 * Kapalı bir şekil için serpantin (yılan) tarama çizgileri üretir.
 * Her çizgi şeklin İÇİNDE kalır; boya kalemi bu çizgileri takip eder.
 * `angleDeg` ile tarama yönü döndürülebilir.
 */
export function hatch(d: string, spacing: number, angleDeg = 0): Stroke[] {
  const poly = samplePolygon(d);
  const b0 = bounds(poly);
  const c = {x: (b0.minX + b0.maxX) / 2, y: (b0.minY + b0.maxY) / 2};
  const th = (angleDeg * Math.PI) / 180;

  const rot = (p: Pt, a: number): Pt => {
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const x = p.x - c.x;
    const y = p.y - c.y;
    return {x: c.x + x * cs - y * sn, y: c.y + x * sn + y * cs};
  };

  const rotated = poly.map((p) => rot(p, -th));
  const rb = bounds(rotated);
  const out: Stroke[] = [];
  let row = 0;
  for (let y = rb.minY + spacing / 2; y < rb.maxY; y += spacing, row++) {
    const spans = scanline(rotated, y).map(([x1, x2]) =>
      row % 2 === 0 ? [x1, x2] : [x2, x1],
    );
    // Çift satırlar soldan sağa, tek satırlar sağdan sola: kalem yılan gibi ilerler.
    const ordered = row % 2 === 0 ? spans : spans.reverse();
    for (const [x1, x2] of ordered) {
      out.push({a: rot({x: x1, y}, th), b: rot({x: x2, y}, th)});
    }
  }
  return out;
}
