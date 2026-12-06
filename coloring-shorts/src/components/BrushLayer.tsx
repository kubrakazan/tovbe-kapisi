import React from 'react';
import {FPS, WIDTH, HEIGHT} from '../lib/constants';
import {progress} from '../lib/anim';
import type {PaletteCue} from '../cues/types';

const N = 48;
const X0 = -60;
const X1 = WIDTH + 60;

/**
 * Fırça darbesinin profili: uçlara doğru incelen, yumuşak bir şerit.
 * Kenarlar rastgele değil, düşük frekanslı bir dalgayla hafifçe kıvrılır;
 * böylece sıçrama değil, tek hareketle sürülmüş boya izi görünür.
 */
const profile = (seed: number, i: number) => {
  const t = i / N;
  const taper = Math.pow(Math.sin(Math.PI * t), 0.35);
  const h = 210 * taper * (1 + 0.06 * Math.sin(2 * Math.PI * t * 1.7 + seed));
  const yc = Math.sin(2 * Math.PI * t * 0.8 + seed) * 14;
  return {x: X0 + t * (X1 - X0), h, yc};
};

/** Darbenin dış şekli ve üzerindeki fırça izi çizgileri. */
const brushShape = (seed: number, cy: number) => {
  const pts = Array.from({length: N + 1}, (_, i) => profile(seed, i));
  const top = pts.map((p) => `${p.x.toFixed(1)} ${(cy + p.yc - p.h / 2).toFixed(1)}`);
  const bottom = pts
    .slice()
    .reverse()
    .map((p) => `${p.x.toFixed(1)} ${(cy + p.yc + p.h / 2).toFixed(1)}`);
  const d = `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
  const streaks: string[] = [];
  for (let k = 0; k < 7; k++) {
    const frac = (k / 6 - 0.5) * 0.7;
    const line = pts.map((p) => `${p.x.toFixed(1)} ${(cy + p.yc + frac * p.h).toFixed(1)}`);
    streaks.push(`M ${line.join(' L ')}`);
  }
  return {d, streaks};
};

/**
 * Şarkıdaki renk sözlerinde arka planda beliren fırça darbeleri.
 * Darbe soldan sağa sürülür, kısa süre kalır, sonra solar.
 */
export const BrushLayer: React.FC<{cues: PaletteCue[]; f: number}> = ({cues, f}) => {
  const active = cues.filter((c) => f >= c.start * FPS && f < c.end * FPS);
  if (active.length === 0) return null;
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{position: 'absolute', inset: 0}}>
      {active.map((c, idx) => {
        const startF = c.start * FPS;
        const endF = c.end * FPS;
        const color = c.colors[c.colors.length - 1];
        const sweep = progress(f, startF, startF + 12);
        const fade = 1 - progress(f, endF - 12, endF);
        const seed = Math.round(c.start * 100) + idx;
        const cy = idx % 2 === 0 ? 1020 : 1310;
        const sweepX = X0 + sweep * (X1 - X0);
        const shape = brushShape(seed, cy);
        const id = `brush-${idx}`;
        return (
          <g key={`brush-${c.start}`} opacity={0.9 * fade} transform={`rotate(${-3 + idx * 2} ${WIDTH / 2} ${cy})`}>
            <clipPath id={`sweep-${id}`}>
              <rect x={-200} y={-200} width={sweepX + 200} height={HEIGHT + 400} />
            </clipPath>
            <clipPath id={`shape-${id}`}>
              <path d={shape.d} />
            </clipPath>
            <g clipPath={`url(#sweep-${id})`}>
              <path d={shape.d} fill={color} />
              <g clipPath={`url(#shape-${id})`}>
                {shape.streaks.map((s, k) => (
                  <path
                    key={k}
                    d={s}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity={0.22}
                    strokeWidth={3 + (k % 2)}
                    strokeLinecap="round"
                    strokeDasharray={`${120 + k * 17} ${70 + k * 9}`}
                    strokeDashoffset={k * 40}
                  />
                ))}
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
};
