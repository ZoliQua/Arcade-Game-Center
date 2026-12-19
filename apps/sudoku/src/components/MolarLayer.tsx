import { Molar } from '../arcade';
import styles from '../SudokuGame.module.css';

/** The big molars are a watermark: this faint, so digits, notes and the selection clearly dominate. */
export const MOLAR_OPACITY = 0.12;

/** The four places where the thick box lines cross. */
const JOINTS: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
];

/**
 * Dental mode's skin for the grid: a faint molar behind each of the nine 3×3 boxes and a small one
 * where the thick box lines cross. Purely decorative: hidden from assistive tech, never in the way
 * of a tap, and under the digits (the grid's own stacking context keeps it behind the cells).
 */
export function MolarLayer() {
  return (
    <div className={styles.molars} aria-hidden="true" style={{ pointerEvents: 'none' }}>
      {Array.from({ length: 9 }, (_, b) => (
        <span key={b} className={styles.molar} data-testid="sudoku-molar" style={{ opacity: MOLAR_OPACITY }}>
          <Molar size="100%" />
        </span>
      ))}
      {JOINTS.map(([x, y]) => (
        <span
          key={`${x}${y}`}
          className={styles.joint}
          data-testid="sudoku-molar-joint"
          style={{ left: `${(x * 100) / 3}%`, top: `${(y * 100) / 3}%` }}
        >
          <Molar size="100%" />
        </span>
      ))}
    </div>
  );
}
