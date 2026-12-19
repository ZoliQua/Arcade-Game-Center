import { memo, useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { useDental } from '../arcade';
import { fromRC } from '../logic/board';
import type { Board as BoardState, Piece } from '../logic/types';
import { PieceView } from './PieceView';
import styles from '../DamaGame.module.css';

export type BoardProps = {
  board: BoardState;
  /** Pieces that can move (they get a pointer cursor and drag). */
  movable: ReadonlySet<number>;
  /** Pieces that must capture: outline and "!" badge. */
  must: ReadonlySet<number>;
  /** Squares the selected piece can go to: dot markers. */
  targets: ReadonlySet<number>;
  /** Landing squares already chosen on a multi-jump: ring markers. */
  steps: ReadonlySet<number>;
  selected: number | null;
  last: { from: number; to: number } | null;
  focusSq: number;
  /** Changes whenever the keyboard moved focus: the Board then focuses the square. */
  focusTick: number;
  interactive: boolean;
  label: string;
  /** Accessible name of a square: its position, piece and markers. */
  describe: (sq: number, piece: Piece | null, flags: { selected: boolean; target: boolean; step: boolean; must: boolean; last: boolean }) => string;
  onPick: (sq: number) => void;
  onDrag: (from: number, to: number) => void;
};

const sqOf = (el: EventTarget | null): number | null => {
  const cell = el instanceof Element ? el.closest<HTMLElement>('[data-sq]') : null;
  return cell ? Number(cell.dataset.sq) : null;
};

/** The draughts board: dark squares are buttons (tap, tap; or drag a piece onto a dot). */
function BoardView(p: BoardProps) {
  const { board } = p;
  const [dental] = useDental();
  const size = board.size;
  const rootRef = useRef<HTMLDivElement>(null);
  const dragFrom = useRef<number | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    if (p.focusTick === 0) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-sq="${p.focusSq}"]`)?.focus();
    // Only a keyboard move (a new tick) takes the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusTick]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragFrom.current = e.button > 0 || !p.interactive ? null : sqOf(e.target);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const from = dragFrom.current;
    dragFrom.current = null;
    if (from === null || !p.interactive || !p.movable.has(from)) return;
    const under = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(e.clientX, e.clientY) : null;
    const to = sqOf(under ?? e.target);
    if (to === null || to === from) return;
    // A drag ends without a click on any square; swallow the one some browsers still send.
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    p.onDrag(from, to);
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) return;
    const sq = sqOf(e.target);
    if (sq !== null && p.interactive) p.onPick(sq);
  };

  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const sq = fromRC(size, r, c);
      if (sq === null) {
        cells.push(<div key={`${r}-${c}`} className={styles.light} aria-hidden="true" />);
        continue;
      }
      const piece = board.squares[sq] ?? null;
      const flags = {
        selected: p.selected === sq,
        target: p.targets.has(sq),
        step: p.steps.has(sq),
        must: p.must.has(sq),
        last: p.last?.from === sq || p.last?.to === sq,
      };
      cells.push(
        <button
          key={`${r}-${c}`}
          type="button"
          className={styles.dark}
          data-sq={sq}
          data-row={r + 1}
          data-col={c + 1}
          data-piece={piece ? `${piece.side}${piece.king ? '-king' : ''}` : undefined}
          data-selected={flags.selected || undefined}
          data-target={flags.target || undefined}
          data-step={flags.step || undefined}
          data-must={flags.must || undefined}
          data-last={flags.last || undefined}
          data-movable={p.interactive && p.movable.has(sq) ? '' : undefined}
          tabIndex={sq === p.focusSq ? 0 : -1}
          aria-label={p.describe(sq, piece, flags)}
        >
          {flags.last && <span className={styles.brackets} aria-hidden="true" />}
          {piece && (
            <span className={styles.piece}>
              <PieceView piece={piece} />
            </span>
          )}
          {flags.must && (
            <span className={styles.badge} aria-hidden="true">
              !
            </span>
          )}
          {flags.target && <span className={styles.dot} aria-hidden="true" />}
          {flags.step && <span className={styles.stepRing} aria-hidden="true" />}
        </button>,
      );
    }
  }

  return (
    <div
      ref={rootRef}
      className={styles.board}
      role="group"
      aria-label={p.label}
      data-testid="dama-board"
      data-dental={dental ? 'true' : 'false'}
      data-size={size}
      style={{ '--dama-n': size, gridTemplateRows: `repeat(${size}, 1fr)` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onClick}
    >
      {cells}
    </div>
  );
}

export const Board = memo(BoardView);
