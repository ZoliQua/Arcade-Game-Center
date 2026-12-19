import { useEffect, useRef } from 'react';
import { useDental } from '../arcade';
import styles from '../SudokuGame.module.css';
import { boxOf, colOf, rowOf } from '../logic/grid';
import { MolarLayer } from './MolarLayer';

export type GridProps = {
  values: readonly number[];
  puzzle: readonly number[];
  notes: readonly number[];
  selected: number | null;
  wrong: ReadonlySet<number>;
  interactive: boolean;
  focusTick: number;
  label: string;
  describe: (cell: number) => string;
  onSelect: (cell: number) => void;
};

const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const noteDigits = (mask: number): string => NOTE_DIGITS.filter((d) => mask & (1 << (d - 1))).join('');

/**
 * The 9×9 grid. State is never colour alone: the selected cell has a thick outline (its row, column
 * and box a light shade), equal digits an underline bar, wrong digits a strike-through and ⚠.
 * Dental mode only reskins it (molars behind the boxes, clinic palette); the digits stay plain text.
 */
export function Grid({ values, puzzle, notes, selected, wrong, interactive, focusTick, label, describe, onSelect }: GridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [dental] = useDental();
  // Keyboard moves (not clicks) bring DOM focus along with the selection.
  useEffect(() => {
    if (focusTick > 0 && selected !== null) ref.current?.querySelector<HTMLElement>(`[data-cell="${selected}"]`)?.focus();
  }, [focusTick, selected]);

  const digit = selected !== null ? values[selected] : 0;
  const tabCell = selected ?? 0;
  return (
    <div ref={ref} className={styles.grid} role="group" aria-label={label} data-dental={dental ? 'on' : undefined}>
      {values.map((v, c) => {
        const peer = selected !== null && c !== selected && (rowOf(c) === rowOf(selected) || colOf(c) === colOf(selected) || boxOf(c) === boxOf(selected));
        const given = puzzle[c] !== 0;
        const isWrong = wrong.has(c);
        return (
          <button
            type="button"
            key={c}
            className={styles.cell}
            data-cell={c}
            data-value={v}
            data-given={given ? 'true' : undefined}
            data-selected={c === selected ? 'true' : undefined}
            data-peer={peer ? 'true' : undefined}
            data-same={digit !== 0 && v === digit ? 'true' : undefined}
            data-wrong={isWrong ? 'true' : undefined}
            data-notes={noteDigits(notes[c])}
            data-right-edge={colOf(c) % 3 === 2 && colOf(c) !== 8 ? 'true' : undefined}
            data-bottom-edge={rowOf(c) % 3 === 2 && rowOf(c) !== 8 ? 'true' : undefined}
            tabIndex={c === tabCell ? 0 : -1}
            disabled={!interactive}
            aria-label={describe(c)}
            onClick={() => onSelect(c)}
          >
            {v !== 0 ? (
              <span className={styles.digit}>
                {v}
                {isWrong && (
                  <span className={styles.warn} aria-hidden="true">
                    ⚠
                  </span>
                )}
              </span>
            ) : (
              notes[c] !== 0 && (
                <span className={styles.notes} aria-hidden="true">
                  {NOTE_DIGITS.map((d) => (
                    <span key={d}>{notes[c] & (1 << (d - 1)) ? d : ''}</span>
                  ))}
                </span>
              )
            )}
          </button>
        );
      })}
      {dental && <MolarLayer />}
    </div>
  );
}
