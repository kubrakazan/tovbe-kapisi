import React from 'react';
import type {Pt} from '../lib/types';

type ToolProps = {
  kind: 'pencil' | 'crayon';
  pos: Pt;
  /** Radyan. Araç ucu (0,0) hareket yönüne bakar. */
  angle: number;
  color?: string;
  opacity: number;
  /** Kaldırılmış (çizmiyor) araç biraz büyük ve yarı saydam görünür. */
  lifted?: boolean;
};

/**
 * Kalem ve boya kalemi. Yerel koordinatlarda ucu (0,0) noktasındadır ve
 * gövdesi geriye doğru uzanır; böylece `pos` çizgi üzerindeki uç noktasıdır.
 */
export const Tool: React.FC<ToolProps> = ({kind, pos, angle, color = '#FFD23F', opacity, lifted}) => {
  const deg = (angle * 180) / Math.PI;
  const s = lifted ? 1.06 : 1;
  return (
    <g
      transform={`translate(${pos.x} ${pos.y}) rotate(${deg}) scale(${s})`}
      opacity={opacity}
    >
      {/* Gölge: araç çizgiden biraz yukarıda gibi görünsün */}
      <g transform="translate(10 14)" opacity={0.18} fill="#000">
        {kind === 'pencil' ? <PencilBody /> : <CrayonBody color="#000" />}
      </g>
      {kind === 'pencil' ? <PencilBody /> : <CrayonBody color={color} />}
    </g>
  );
};

const PencilBody: React.FC = () => (
  <g>
    <rect x={-268} y={-22} width={26} height={44} rx={8} fill="#FF8FAB" />
    <rect x={-244} y={-22} width={184} height={44} fill="#FFC53D" />
    <rect x={-190} y={-22} width={6} height={44} fill="#F2A900" />
    <rect x={-150} y={-22} width={6} height={44} fill="#F2A900" />
    <rect x={-60} y={-22} width={22} height={44} fill="#C9CED6" />
    <path d="M -38 -22 L 0 0 L -38 22 Z" fill="#F4D9A6" />
    <path d="M -10 -8 L 0 0 L -10 8 Z" fill="#3B3B45" />
  </g>
);

const CrayonBody: React.FC<{color: string}> = ({color}) => (
  <g>
    <rect x={-240} y={-30} width={190} height={60} rx={14} fill={color} />
    <rect x={-190} y={-30} width={52} height={60} fill="#FFF7E0" opacity={0.9} />
    <path d="M -50 -30 Q -20 -28 -4 -4 L 0 0 L -4 4 Q -20 28 -50 30 Z" fill={color} />
    <rect x={-232} y={-22} width={12} height={8} rx={4} fill="#FFFFFF" opacity={0.45} />
  </g>
);
