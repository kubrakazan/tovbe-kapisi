import React from 'react';
import {FPS, WIDTH, HEIGHT} from '../lib/constants';
import {progress} from '../lib/anim';
import type {PaletteCue} from '../cues/types';

/** Basit, tekrarlanabilir sözde-rastgele sayı üreteci (kare kare aynı görüntü için). */
const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Fırça darbesi: düzensiz kenarlı, hafif eğimli bir şerit. */
const brushPath = (seed: number, cy: number) => {
  const r = rng(seed);
  const n = 16;
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= n; i++) {
    const x = -80 + (i / n) * (WIDTH + 160);
    const h = 150 + r() * 70;
    const wob = Math.sin(i * 0.9 + seed) * 18;
    top.push(`${x.toFixed(1)} ${(cy - h / 2 + wob + r() * 22).toFixed(1)}`);
    bottom.unshift(`${x.toFixed(1)} ${(cy + h / 2 + wob - r() * 22).toFixed(1)}`);
  }
  return `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
};

/**
 * Şarkıdaki renk sözlerinde arka planda beliren fırça darbeleri.
 * Darbe soldan sağa çizilir, kısa süre kalır, sonra solar.
 */
export const BrushLayer: React.FC<{cues: PaletteCue[]; f: number}> = ({cues, f}) => {
  const active = cues.filter((c) => f >= c.start * FPS && f < c.end * FPS);
  if (active.length === 0) return null;
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{position: 'absolute', inset: 0}}>
      <defs>
        <filter id="brush-grain" filterUnits="userSpaceOnUse" x={-200} y={-200} width={WIDTH + 400} height={HEIGHT + 400}>
          <feTurbulence type="fractalNoise" baseFrequency="0.05 0.4" numOctaves={3} seed={11} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.5 0 0 0 -0.35" result="speck" />
          <feComposite in="SourceGraphic" in2="speck" operator="in" />
        </filter>
      </defs>
      {active.map((c, idx) => {
        const startF = c.start * FPS;
        const endF = c.end * FPS;
        const color = c.colors[c.colors.length - 1];
        const sweep = progress(f, startF, startF + 12);
        const fade = 1 - progress(f, endF - 12, endF);
        const seed = Math.round(c.start * 100) + idx;
        const cy = idx % 2 === 0 ? 1020 : 1310;
        const sweepX = -80 + sweep * (WIDTH + 160);
        return (
          <g key={`brush-${c.start}`} opacity={0.82 * fade} transform={`rotate(${-4 + idx * 3} ${WIDTH / 2} ${cy})`}>
            <clipPath id={`sweep-${idx}`}>
              <rect x={-200} y={-200} width={sweepX + 200} height={HEIGHT + 400} />
            </clipPath>
            <g clipPath={`url(#sweep-${idx})`}>
              <path d={brushPath(seed, cy)} fill={color} filter="url(#brush-grain)" />
            </g>
          </g>
        );
      })}
    </svg>
  );
};
