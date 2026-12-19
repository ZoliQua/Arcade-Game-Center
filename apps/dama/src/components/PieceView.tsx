import { DecayedTooth, GoldCrown, Tooth, useDental } from '../arcade';
import type { Piece } from '../logic/types';

export type PieceViewProps = {
  piece: Piece;
  /** Overrides the shared dental preference (the rules diagram follows it too, but tests can pin it). */
  dental?: boolean;
};

/**
 * One draughts piece. Classic skin: white is a solid light disc, black a dark disc with a ring
 * pattern, so the sides differ in shape and not only in colour; a king carries a crown glyph.
 * Dental skin: white is a whole tooth, black a chipped tooth with cavities, a king wears a gold
 * crown. The sides stay apart by outline and markings in both skins.
 */
export function PieceView({ piece, dental }: PieceViewProps) {
  const [shared] = useDental();
  const white = piece.side === 'white';
  const common = {
    className: 'dama-piece',
    viewBox: '0 0 100 100',
    'aria-hidden': true as const,
    'data-side': piece.side,
    'data-king': piece.king || undefined,
  };

  if (dental ?? shared) {
    return (
      <svg {...common} data-testid={white ? 'dama-piece-tooth' : 'dama-piece-decayed'}>
        {white ? (
          <Tooth size="100%" fill="#ffffff" stroke="#5f7388" />
        ) : (
          <DecayedTooth size="100%" fill="#d6c49a" stroke="#4d3a20" />
        )}
        {piece.king && (
          <svg x="26" y="-2" width="48" height="48" viewBox="0 0 100 100" data-testid="dama-piece-crown">
            <GoldCrown size="100%" />
          </svg>
        )}
      </svg>
    );
  }

  return (
    <svg {...common} data-testid="dama-piece-disc">
      <circle cx="50" cy="50" r="40" fill={white ? '#fbf5e6' : '#2b211b'} stroke={white ? '#3b2a1a' : '#f1dfb8'} strokeWidth="4" />
      {white ? (
        <circle cx="50" cy="50" r="30" fill="none" stroke="#c9b48c" strokeWidth="2" />
      ) : (
        <>
          <circle cx="50" cy="50" r="31" fill="none" stroke="#f1dfb8" strokeWidth="3" />
          <circle cx="50" cy="50" r="22" fill="none" stroke="#f1dfb8" strokeWidth="2" strokeDasharray="5 4" />
        </>
      )}
      {piece.king && (
        <path
          d="M30 62 L26 38 L40 49 L50 32 L60 49 L74 38 L70 62 Z M31 67 H69 V72 H31 Z"
          fill={white ? '#b8860b' : '#ffd23f'}
          stroke={white ? '#3b2a1a' : '#2b211b'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
