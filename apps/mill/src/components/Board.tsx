import { memo, useEffect, useRef, type MouseEvent } from 'react';
import { useDental } from '../arcade';
import { POINTS, type Line, type Side } from '../logic/board';
import { POINT_XY } from '../logic/layout';
import { PieceView } from './PieceView';
import styles from '../MillGame.module.css';

export type PointFlags = {
  legal: boolean;
  movable: boolean;
  selected: boolean;
  removable: boolean;
  last: 'from' | 'to' | null;
  mill: boolean;
};

export type BoardProps = {
  board: (Side | null)[];
  /** Points the side to move may place or move to: dot markers (empty when the board is locked). */
  legal: ReadonlySet<number>;
  /** Own pieces that have a move (named in the accessible label). */
  movable: ReadonlySet<number>;
  selected: number | null;
  /** Opponent pieces that may be taken while a removal is pending: dashed rings. */
  removable: ReadonlySet<number>;
  last: { from: number | null; to: number } | null;
  millLine: Line | null;
  focusPt: number;
  /** Changes whenever the keyboard moved focus: the Board then focuses the point. */
  focusTick: number;
  interactive: boolean;
  label: string;
  /** Accessible name of a point: its position, piece and markers. */
  describe: (p: number, piece: Side | null, flags: PointFlags) => string;
  onPick: (p: number) => void;
};

/** Lattice coordinate → SVG coordinate (the viewBox is 7 × 7, a point at the centre of its cell). */
const at = (v: number) => v + 0.5;

const RINGS = [0, 1, 2].map((o) => ({ x: at(o), size: 6 - 2 * o }));
const CONNECTORS: [number, number][] = [1, 3, 5, 7].map((i) => [i, 16 + i]);

const pointOf = (el: EventTarget | null): number | null => {
  const btn = el instanceof Element ? el.closest<HTMLElement>('[data-point]') : null;
  return btn ? Number(btn.dataset.point) : null;
};

/** The 24-point board: three squares and four connectors in SVG, every point a button on top. */
function BoardView(p: BoardProps) {
  const [dental] = useDental();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (p.focusTick === 0) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-point="${p.focusPt}"]`)?.focus();
    // Only a keyboard move (a new tick) takes the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusTick]);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const pt = pointOf(e.target);
    if (pt !== null && p.interactive) p.onPick(pt);
  };

  const mill = p.millLine;
  const points = [];
  for (let pt = 0; pt < POINTS; pt++) {
    const piece = p.board[pt] ?? null;
    const [x, y] = POINT_XY[pt];
    const flags: PointFlags = {
      legal: p.legal.has(pt),
      movable: p.movable.has(pt),
      selected: p.selected === pt,
      removable: p.removable.has(pt),
      last: p.last?.to === pt ? 'to' : p.last?.from === pt ? 'from' : null,
      mill: mill?.includes(pt) ?? false,
    };
    points.push(
      <button
        key={pt}
        type="button"
        className={styles.point}
        style={{ left: `${(x / 7) * 100}%`, top: `${(y / 7) * 100}%` }}
        data-point={pt}
        data-piece={piece ?? undefined}
        data-legal={flags.legal || undefined}
        data-selected={flags.selected || undefined}
        data-removable={flags.removable || undefined}
        data-last={flags.last ?? undefined}
        tabIndex={pt === p.focusPt ? 0 : -1}
        aria-label={p.describe(pt, piece, flags)}
        aria-pressed={flags.selected || undefined}
      >
        {flags.last === 'to' && <span className={styles.brackets} aria-hidden="true" />}
        {flags.last === 'from' && <span className={styles.fromMark} aria-hidden="true" />}
        {piece && (
          <span className={styles.piece}>
            <PieceView side={piece} />
          </span>
        )}
        {flags.removable && <span className={styles.ring} aria-hidden="true" />}
        {flags.legal && <span className={styles.dot} aria-hidden="true" />}
      </button>,
    );
  }

  return (
    <div ref={rootRef} className={styles.board} role="group" aria-label={p.label} data-testid="mill-board" data-dental={dental ? 'true' : 'false'} onClick={onClick}>
      <svg className={styles.lines} viewBox="0 0 7 7" aria-hidden="true">
        {RINGS.map((r) => (
          <rect key={r.x} x={r.x} y={r.x} width={r.size} height={r.size} />
        ))}
        {CONNECTORS.map(([a, b]) => (
          <line key={a} x1={at(POINT_XY[a][0])} y1={at(POINT_XY[a][1])} x2={at(POINT_XY[b][0])} y2={at(POINT_XY[b][1])} />
        ))}
        {mill && (
          <g data-testid="mill-line">
            <line className={styles.millCasing} x1={at(POINT_XY[mill[0]][0])} y1={at(POINT_XY[mill[0]][1])} x2={at(POINT_XY[mill[2]][0])} y2={at(POINT_XY[mill[2]][1])} />
            <line className={styles.millStroke} x1={at(POINT_XY[mill[0]][0])} y1={at(POINT_XY[mill[0]][1])} x2={at(POINT_XY[mill[2]][0])} y2={at(POINT_XY[mill[2]][1])} />
          </g>
        )}
      </svg>
      {points}
    </div>
  );
}

export const Board = memo(BoardView);
