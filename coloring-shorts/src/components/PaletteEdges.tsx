import React from 'react';
import {FPS, WIDTH} from '../lib/constants';
import {progress} from '../lib/anim';
import {NAMED_COLORS, type PaletteCue} from '../cues/types';

const CHIP = 118;
const GAP = 22;
const TOP = 700;
const FONT = '"Trebuchet MS", "Comic Sans MS", "Segoe UI", Arial, sans-serif';

/**
 * Şarkıdaki renk sözleriyle senkron olarak kenarlarda beliren renk paleti.
 * Her renk sırayla ve hafif bir "zıplama" ile girer; palet cue bitince kaybolur.
 */
export const PaletteEdges: React.FC<{cues: PaletteCue[]; f: number}> = ({cues, f}) => {
  const cue = cues.find((c) => f >= c.start * FPS && f < c.end * FPS);
  if (!cue) return null;

  const startF = cue.start * FPS;
  const endF = cue.end * FPS;
  const out = 1 - progress(f, endF - 10, endF);

  const chips = cue.colors
    .map((name) => ({name, hex: NAMED_COLORS[name]}))
    .filter((c) => c.hex);

  return (
    <>
      {[36, WIDTH - 36 - CHIP].map((x, side) => (
        <div
          key={side}
          style={{position: 'absolute', left: x, top: TOP, width: CHIP, display: 'flex', flexDirection: 'column', gap: GAP, opacity: out}}
        >
          {chips.map((c, i) => {
            const s = progress(f, startF + i * 4, startF + i * 4 + 9);
            const scale = s * (1 + 0.1 * Math.sin(Math.PI * s));
            return (
              <div key={`${side}-${c.name}`} style={{transform: `scale(${scale})`, transformOrigin: 'center'}}>
                <div
                  style={{
                    width: CHIP,
                    height: CHIP,
                    borderRadius: 28,
                    background: c.hex,
                    border: '6px solid #FFFFFF',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.18)',
                  }}
                />
                <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#2B2D42', textAlign: 'center', marginTop: 6, textTransform: 'capitalize'}}>
                  {c.name}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
};
