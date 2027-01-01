import type { CSSProperties } from 'react';
import { DecayedTooth, Tooth, useDental } from '../arcade';
import type { Side } from '../logic/board';

export type PieceViewProps = {
  side: Side;
  className?: string;
  style?: CSSProperties;
  /** Overrides the shared dental preference (tests and the rules diagram can pin it). */
  dental?: boolean;
};

/**
 * One piece. Classic skin: light is a solid pale piece with a thin dark rim; dark is a dark piece with a
 * light double ring and a dashed inner ring. Dental skin: light is a whole tooth, dark a chipped tooth with
 * cavities. The sides differ in pattern or outline in both skins, not only in colour.
 */
export function PieceView({ side, className = 'mill-piece', style, dental }: PieceViewProps) {
  const [shared] = useDental();
  const light = side === 'light';
  const common = { className, style, viewBox: '0 0 100 100', 'aria-hidden': true as const, 'data-side': side };

  if (dental ?? shared) {
    return (
      <svg {...common} data-testid={light ? 'mill-piece-tooth' : 'mill-piece-decayed'}>
        {light ? <Tooth size="100%" fill="#ffffff" stroke="#5f7388" /> : <DecayedTooth size="100%" fill="#d6c49a" stroke="#4d3a20" />}
      </svg>
    );
  }

  return (
    <svg {...common} data-testid={`piece-${side}`}>
      <circle cx="50" cy="50" r="42" fill={light ? '#fbf5e6' : '#241c17'} stroke={light ? '#3b2a1a' : '#f1dfb8'} strokeWidth="4" />
      {light ? (
        <circle cx="50" cy="50" r="31" fill="none" stroke="#d6c39a" strokeWidth="2" />
      ) : (
        <>
          <circle cx="50" cy="50" r="32" fill="none" stroke="#f1dfb8" strokeWidth="3" />
          <circle cx="50" cy="50" r="22" fill="none" stroke="#f1dfb8" strokeWidth="2" strokeDasharray="5 4" />
        </>
      )}
    </svg>
  );
}
