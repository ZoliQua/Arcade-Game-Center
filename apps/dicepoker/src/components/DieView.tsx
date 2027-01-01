import type { Face } from '../logic/dice';

/** Pip centres on a 100 × 100 face, per face value. */
const PIPS: Record<Face, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

/** A small molar outline centred on (0, 0), about 17 wide and 21 tall: a tooth in place of a pip. */
const TOOTH =
  'M-8.5,-6 C-8.5,-11 -3,-11.5 0,-8.5 C3,-11.5 8.5,-11 8.5,-6 C8.5,-1 6.5,3 5.5,8 C5,11 2.5,11 2,7.5 C1.5,4.5 -1.5,4.5 -2,7.5 C-2.5,11 -5,11 -5.5,8 C-6.5,3 -8.5,-1 -8.5,-6 Z';

export type DieViewProps = {
  /** Null: not rolled yet (a blank, dashed face). */
  face: Face | null;
  /** Show the number in a corner as well as the pips. */
  numeral?: boolean;
  /** Dental mode: small teeth instead of round pips, in the same counts and places. */
  dental?: boolean;
  className?: string;
};

/** One die face as SVG: pips (or teeth in dental mode), and optionally the number in the corner. Decorative; the button names it. */
export function DieView({ face, numeral = false, dental = false, className }: DieViewProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false" data-face={face ?? undefined}>
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        className="dp-die-face"
        strokeDasharray={face === null ? '10 8' : undefined}
      />
      {face !== null &&
        PIPS[face].map(([cx, cy], i) =>
          dental ? (
            <path key={i} d={TOOTH} transform={`translate(${cx} ${cy})`} className="dp-die-tooth" data-testid="die-pip-tooth" />
          ) : (
            <circle key={i} cx={cx} cy={cy} r="9" className="dp-die-pip" data-testid="die-pip" />
          ),
        )}
      {face !== null && numeral && (
        <text x="84" y="20" textAnchor="middle" dominantBaseline="central" className="dp-die-num" data-testid="die-num">
          {face}
        </text>
      )}
    </svg>
  );
}

export default DieView;
