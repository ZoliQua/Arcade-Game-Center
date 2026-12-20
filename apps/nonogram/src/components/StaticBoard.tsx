import { useMemo, type CSSProperties } from 'react';
import { useDental } from '../arcade';
import type { Clues } from '../logic/clues';
import type { Mark } from '../logic/play';
import styles from '../NonogramGame.module.css';
import { ClueLine } from './Clues';

export type StaticBoardProps = {
  size: number;
  clues: Clues;
  marks: readonly Mark[];
  /** Index (rows 0..n-1, then columns) of the line being solved right now. */
  activeLine: number | null;
  /** Cells that just changed. */
  fresh: ReadonlySet<number>;
};

/**
 * The picture grid for the landing-page demo: the same markup and styles as the real board, but no
 * roles, no handlers, no focus. The line being solved has a bold clue (`data-line="active"`) and the
 * new cells an outline (`data-fresh`), so neither is shown by colour alone.
 */
export function StaticBoard({ size: n, clues, marks, activeLine, fresh }: StaticBoardProps) {
  const [dental] = useDental();
  const rc = useMemo(() => Math.max(...clues.rows.map((c) => c.reduce((w, v) => w + String(v).length * 0.4 + 0.2, 0))), [clues]);
  const cc = Math.max(...clues.cols.map((c) => c.length));
  const style = { '--n': n, '--rc': rc, '--cc': cc, '--avail': '300px' } as CSSProperties;
  const lineOf = (i: number) => (activeLine === i ? 'active' : undefined);
  return (
    <div className={`${styles.board} ${styles.demoBoard}`} style={style} data-dental={dental ? 'on' : undefined}>
      <div className={styles.row}>
        <div className={styles.corner} />
        {clues.cols.map((clue, c) => (
          <ClueLine
            key={c}
            clue={clue}
            done={false}
            label=""
            className={styles.colClue}
            numClassName={styles.clueNum}
            data-clue-col={c}
            data-line={lineOf(n + c)}
            data-edge5={c % 5 === 4 && c !== n - 1 ? 'true' : undefined}
          />
        ))}
      </div>
      {Array.from({ length: n }, (_, r) => (
        <div className={styles.row} key={r}>
          <ClueLine
            clue={clues.rows[r]}
            done={false}
            label=""
            className={styles.rowClue}
            numClassName={styles.clueNum}
            data-clue-row={r}
            data-line={lineOf(r)}
            data-edge5={r % 5 === 4 && r !== n - 1 ? 'true' : undefined}
          />
          {Array.from({ length: n }, (_, c) => {
            const i = r * n + c;
            const mark = marks[i];
            return (
              <div
                key={c}
                className={styles.cell}
                data-cell={i}
                data-mark={mark}
                data-fresh={fresh.has(i) ? 'true' : undefined}
                data-right5={c % 5 === 4 && c !== n - 1 ? 'true' : undefined}
                data-bottom5={r % 5 === 4 && r !== n - 1 ? 'true' : undefined}
              >
                {mark === 1 && <span className={styles.fill} />}
                {mark === 2 && <span className={styles.cross}>✕</span>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
