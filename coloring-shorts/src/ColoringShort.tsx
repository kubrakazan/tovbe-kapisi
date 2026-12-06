import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {ART_SCALE, ART_X, ART_Y, HEIGHT, WIDTH} from './lib/constants';
import {progress, flapAngle, blinkScale, hopState} from './lib/anim';
import {dist, pathLength} from './lib/geometry';
import {buildPlan, toolAt, type Plan} from './lib/plan';
import type {Topic} from './lib/types';
import {getTopic, type TopicId} from './topics';
import {Tool} from './components/Tool';
import {PaletteEdges} from './components/PaletteEdges';
import {BrushLayer} from './components/BrushLayer';
import {PALETTE_CUES} from './cues';

export type ColoringShortProps = {
  topicId: TopicId;
  /** public/ klasörü içindeki müzik dosyası (örn. "music/fon.mp3"). null ise sessiz. */
  musicFile: string | null;
};

const INK = '#2B2630';
const LINE_W = 11;
const SCRIBBLE_W = 60;
const FONT = '"Trebuchet MS", "Comic Sans MS", "Segoe UI", Arial, sans-serif';

// Plan ve konu hesaplaması pahalı olduğu için konu başına bir kez yapılır.
const planCache = new Map<string, Plan>();
const getPlan = (topic: Topic): Plan => {
  let p = planCache.get(topic.id);
  if (!p) {
    p = buildPlan(topic);
    planCache.set(topic.id, p);
  }
  return p;
};

const pathCache = new Map<string, number>();
const cachedLength = (d: string) => {
  let L = pathCache.get(d);
  if (L === undefined) {
    L = pathLength(d);
    pathCache.set(d, L);
  }
  return L;
};

/**
 * Tek bir konu için tüm sahne. Konu değişince yalnızca `topicId` değişir.
 */
export const ColoringShort: React.FC<ColoringShortProps> = ({topicId, musicFile}) => {
  const topic = getTopic(topicId);
  const plan = getPlan(topic);
  const f = useCurrentFrame();

  // Final: boyama bittikten kısa süre sonra başlar.
  const F = plan.colorEnd + 12;
  const finaleOn = f >= F;

  // Kanat ve göz animasyonları için rol başına dönüşüm.
  const roleTf: Record<string, string> = {};
  const flapDeg = flapAngle(f, F, topic.flapAmp);
  if (flapDeg !== 0) {
    for (const fl of topic.flap) {
      roleTf[fl.role] = `rotate(${fl.sign * flapDeg} ${fl.pivot.x} ${fl.pivot.y})`;
    }
  }
  const blink = blinkScale(f, F);
  if (blink < 1) {
    for (const b of topic.blink) {
      const {x, y} = b.pivot;
      roleTf[b.role] = `translate(${x} ${y}) scale(1 ${blink}) translate(${-x} ${-y})`;
    }
  }

  const hop = hopState(f, F, topic.hopHeight);
  const hopTf =
    hop.dy === 0 && hop.sx === 1 && hop.sy === 1
      ? undefined
      : `translate(${topic.hopPivot.x} ${topic.hopPivot.y}) translate(0 ${hop.dy}) scale(${hop.sx} ${hop.sy}) translate(${-topic.hopPivot.x} ${-topic.hopPivot.y})`;

  // Araçlar
  const pencil = toolAt(plan.pencilSteps, f, topic.pencilRest);
  const pencilOpacity = f < plan.pencilGone + 2 ? 1 : 0;
  const crayon = toolAt(plan.crayonSteps, f, topic.crayonRest);
  const activeRegion = plan.crayonSteps.find((s) => s.start <= f && f < s.end)?.id;
  const lastRegion = [...plan.crayonSteps].reverse().find((s) => s.start <= f)?.id;
  const crayonRegionId = activeRegion ?? lastRegion;
  const crayonRegion = topic.regions.find((r) => r.id === crayonRegionId);
  const crayonOpacity = f >= plan.colorStart && f < plan.crayonGone + 2 ? 1 : 0;
  const crayonDrawing = plan.crayonSteps.some((s) => s.kind === 'draw' && s.start <= f && f < s.end);
  const pencilDrawing = plan.pencilSteps.some((s) => s.kind === 'draw' && s.start <= f && f < s.end);

  // Gölge: zıplarken küçülür.
  const sh = topic.shadow;
  const shadowScale = 1 - 0.25 * hop.lift;

  return (
    <AbsoluteFill style={{background: '#FFFFFF'}}>
      <BrushLayer cues={(musicFile && PALETTE_CUES[musicFile]) || []} f={f} />
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{position: 'absolute', inset: 0}}>
        <defs>
          {/* Boya kalemi dokusu: kağıt üzerinde hafif tanecikli görünüm */}
          <filter id="crayon-grain" filterUnits="userSpaceOnUse" x={-400} y={-400} width={1800} height={1800}>
            <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves={3} seed={7} result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -0.55" result="speck" />
            <feComposite in="SourceGraphic" in2="speck" operator="in" />
          </filter>
          {/* Yumuşak kâğıt dokusu */}
          <filter id="paper" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
            <feColorMatrix type="saturate" values="0" />
          </filter>

          {topic.regions.map((r) => (
            <clipPath key={`clip-${r.id}`} id={`clip-${r.id}`}>
              <path d={r.d} />
            </clipPath>
          ))}
          {topic.regions.map((r) =>
            Array.isArray(r.wash) ? (
              <linearGradient key={`wash-${r.id}`} id={`wash-${r.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={r.wash[0]} />
                <stop offset="1" stopColor={r.wash[1]} />
              </linearGradient>
            ) : null,
          )}
        </defs>

        {/* Kâğıt: beyaz zemin + çok hafif doku */}

        <g transform={`translate(${ART_X} ${ART_Y}) scale(${ART_SCALE})`}>
          {/* Gölge */}
          <ellipse
            cx={sh.cx}
            cy={sh.cy}
            rx={sh.rx * shadowScale}
            ry={sh.ry * shadowScale}
            fill="#1B1B2F"
            opacity={0.1 * progress(f, plan.colorStart, plan.colorStart + 20) * (1 - 0.4 * hop.lift)}
          />

          <g transform={hopTf}>
            {/* 1) Boyalar (en altta) */}
            {topic.regions.map((r) => {
              const w = plan.regions[r.id];
              const spans = plan.spansByRegion[r.id] ?? [];
              const washOp = progress(f, w.end, w.washEnd);
              const wash = Array.isArray(r.wash) ? `url(#wash-${r.id})` : r.wash ?? r.color;
              return (
                <g key={`color-${r.id}`} transform={roleTf[r.role]}>
                  <g clipPath={`url(#clip-${r.id})`}>
                    <g filter="url(#crayon-grain)" opacity={0.97}>
                      {spans.map((s, i) => {
                        const len = dist(s.from, s.to);
                        const p = progress(f, s.start, s.end);
                        // Henüz başlamamış çizgiyi hiç çizme: yuvarlak uçlar lekeye dönüşmesin.
                        if (p <= 0) return null;
                        return (
                          <line
                            key={i}
                            x1={s.from.x}
                            y1={s.from.y}
                            x2={s.to.x}
                            y2={s.to.y}
                            stroke={r.color}
                            strokeWidth={SCRIBBLE_W}
                            strokeLinecap="round"
                            strokeDasharray={`${len} ${len}`}
                            strokeDashoffset={len * (1 - p)}
                          />
                        );
                      })}
                    </g>
                    {/* Yumuşak yayılan renk katmanı: çizgilerin arasını doldurur */}
                    <path d={r.d} fill={wash} opacity={0.92 * washOp} />
                  </g>
                </g>
              );
            })}

            {/* 2) Göz beyazı ve parlaklıklar */}
            {topic.fills.map((fl) => {
              const end = plan.outline[fl.after]?.end ?? 0;
              const op = progress(f, end, end + 6);
              if (op <= 0) return null;
              return <path key={`fill-${fl.id}`} d={fl.d} fill={fl.fill} opacity={op} transform={roleTf[fl.role]} />;
            })}

            {/* 3) Dış hatlar (en üstte: boyalar çizgilerin dışına taşmaz) */}
            {topic.outline.map((o) => {
              const w = plan.outline[o.id];
              const L = cachedLength(o.d);
              const p = progress(f, w.start, w.end);
              if (p <= 0) return null;
              return (
                <path
                  key={`line-${o.id}`}
                  d={o.d}
                  fill="none"
                  stroke={INK}
                  strokeWidth={LINE_W}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={`${L} ${L}`}
                  strokeDashoffset={L * (1 - p)}
                  transform={roleTf[o.role]}
                />
              );
            })}
          </g>

          {/* Finalde zıplayan ve parlayan yıldızlar */}
          {topic.sparkleSpots.map((s, i) => {
            const start = F + i * 5;
            if (f < start) return null;
            const pop = progress(f, start, start + 10);
            const scale = pop * (0.85 + 0.15 * Math.sin((f - start) / 4));
            return (
              <g
                key={`spark-${i}`}
                transform={`translate(${s.x} ${s.y}) rotate(${(f - start) * 1.2}) scale(${scale})`}
              >
                <path
                  d="M 0 -34 Q 0 0 34 0 Q 0 0 0 34 Q 0 0 -34 0 Q 0 0 0 -34 Z"
                  fill={topic.sparkleColors[i % topic.sparkleColors.length]}
                />
              </g>
            );
          })}

          {/* Araçlar */}
          {plan.crayonSteps.length > 0 && crayonRegion && f >= plan.colorStart && (
            <Tool
              kind="crayon"
              pos={crayon.pos}
              angle={crayon.angle}
              color={crayonRegion.crayon ?? crayonRegion.color}
              opacity={crayonOpacity}
              lifted={!crayonDrawing}
            />
          )}
          {f < plan.pencilGone + 2 && (
            <Tool
              kind="pencil"
              pos={pencil.pos}
              angle={pencil.angle}
              opacity={pencilOpacity}
              lifted={!pencilDrawing}
            />
          )}
        </g>
      </svg>

      {/* Metin katmanı (Shorts güvenli alanında) */}
      <TitleBlock topic={topic} f={f} F={F} />

      <PaletteEdges cues={(musicFile && PALETTE_CUES[musicFile]) || []} f={f} />

      {musicFile ? <Audio src={staticFile(musicFile)} volume={0.5} /> : null}
    </AbsoluteFill>
  );
};

const TitleBlock: React.FC<{topic: Topic; f: number; F: number}> = ({topic, f, F}) => {
  const titleOp = progress(f, 0, 18);
  const subOp = progress(f, 24, 40);
  const endOp = progress(f, F + 6, F + 20);
  const endRise = (1 - endOp) * 24;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 250,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 92,
          color: '#2B2D42',
          opacity: titleOp,
          transform: `translateY(${(1 - titleOp) * -20}px)`,
          letterSpacing: 1,
        }}
      >
        {topic.title}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 372,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 58,
          color: topic.accent,
          opacity: subOp,
        }}
      >
        {topic.subtitle}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 1480,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 120,
          color: topic.accent,
          opacity: endOp,
          transform: `translateY(${endRise}px)`,
        }}
      >
        {topic.ending}
      </div>
    </>
  );
};

/** Dışa açık: süre kontrolü (scripts/timeline.mjs) için. */
export const planFor = (topicId: TopicId) => getPlan(getTopic(topicId));
