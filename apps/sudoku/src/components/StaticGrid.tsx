import { useDental } from '../arcade';
import styles from '../SudokuGame.module.css';
import { colOf, rowOf } from '../logic/grid';
import { MolarLayer } from './MolarLayer';
import { noteDigits } from './Grid';

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export type StaticGridProps = {
  values: readonly number[];
  puzzle: readonly number[];
  notes: readonly number[];
  /** The cell that was filled last: marked with a dashed outline (a shape, not only a colour). */
  fresh: number | null;
};

/** A non-interactive grid (no buttons, no focus) for the landing-page demo. */
export function StaticGrid({ values, puzzle, notes, fresh }: StaticGridProps) {
  const [dental] = useDental();
  return (
    <div className={`${styles.grid} ${styles.demoGrid}`} data-dental={dental ? 'on' : undefined}>
      {values.map((v, c) => (
        <div
          key={c}
          className={styles.cell}
          data-cell={c}
          data-value={v}
          data-given={puzzle[c] !== 0 ? 'true' : undefined}
          data-fresh={c === fresh ? 'true' : undefined}
          data-notes={noteDigits(notes[c]!)}
          data-right-edge={colOf(c) % 3 === 2 && colOf(c) !== 8 ? 'true' : undefined}
          data-bottom-edge={rowOf(c) % 3 === 2 && rowOf(c) !== 8 ? 'true' : undefined}
        >
          {v !== 0 ? (
            <span className={styles.digit}>{v}</span>
          ) : (
            notes[c] !== 0 && (
              <span className={styles.notes}>
                {NOTE_DIGITS.map((d) => (
                  <span key={d}>{notes[c]! & (1 << (d - 1)) ? d : ''}</span>
                ))}
              </span>
            )
          )}
        </div>
      ))}
      {dental && <MolarLayer />}
    </div>
  );
}
