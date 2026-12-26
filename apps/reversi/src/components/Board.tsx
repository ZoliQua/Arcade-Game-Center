import { memo, useEffect, useRef, type MouseEvent } from 'react';
import { useDental } from '../arcade';
import type { Board as BoardState, Side } from '../logic/board';
import { DiscView } from './DiscView';
import styles from '../ReversiGame.module.css';

export type BoardProps = {
  board: BoardState;
  /** Squares the side to move may play: dot markers (empty when the board is locked). */
  legal: ReadonlySet<number>;
  /** Squares that flipped with the last move: they animate once. */
  flipped: ReadonlySet<number>;
  /** Changes with every move, so a square flipped twice in a row animates twice. */
  moveKey: number;
  last: number | null;
  focusSq: number;
  /** Changes whenever the keyboard moved focus: the Board then focuses the square. */
  focusTick: number;
  interactive: boolean;
  label: string;
  /** Accessible name of a square: its position, disc and markers. */
  describe: (sq: number, disc: Side | null, flags: { legal: boolean; last: boolean }) => string;
  onPick: (sq: number) => void;
};

const sqOf = (el: EventTarget | null): number | null => {
  const cell = el instanceof Element ? el.closest<HTMLElement>('[data-sq]') : null;
  return cell ? Number(cell.dataset.sq) : null;
};

/** The 8×8 board: every square is a button; legal ones carry a dot, the last move corner brackets. */
function BoardView(p: BoardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [dental] = useDental();

  useEffect(() => {
    if (p.focusTick === 0) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-sq="${p.focusSq}"]`)?.focus();
    // Only a keyboard move (a new tick) takes the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusTick]);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const sq = sqOf(e.target);
    if (sq !== null && p.interactive) p.onPick(sq);
  };

  const cells = [];
  for (let sq = 0; sq < 64; sq++) {
    const disc = p.board[sq] ?? null;
    const flags = { legal: p.legal.has(sq), last: p.last === sq };
    cells.push(
      <button
        key={sq}
        type="button"
        className={styles.cell}
        data-sq={sq}
        data-row={Math.floor(sq / 8) + 1}
        data-col={(sq % 8) + 1}
        data-disc={disc ?? undefined}
        data-legal={flags.legal || undefined}
        data-last={flags.last || undefined}
        data-flip={p.flipped.has(sq) || undefined}
        tabIndex={sq === p.focusSq ? 0 : -1}
        aria-label={p.describe(sq, disc, flags)}
      >
        {flags.last && <span className={styles.brackets} aria-hidden="true" />}
        {disc && (
          <span key={p.flipped.has(sq) ? p.moveKey : 'still'} className={styles.disc}>
            <DiscView side={disc} />
          </span>
        )}
        {flags.legal && <span className={styles.dot} aria-hidden="true" />}
      </button>,
    );
  }

  return (
    <div ref={rootRef} className={styles.board} role="group" aria-label={p.label} data-testid="reversi-board" data-dental={dental ? 'true' : 'false'} onClick={onClick}>
      {cells}
    </div>
  );
}

export const Board = memo(BoardView);
