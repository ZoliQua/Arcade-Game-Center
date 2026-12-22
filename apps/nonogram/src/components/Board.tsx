import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useDental, useLongPress } from '../arcade';
import type { Clues } from '../logic/clues';
import { strokeMarks, type Mark, type Tool } from '../logic/play';
import styles from '../NonogramGame.module.css';
import { satisfiedLines } from '../logic/lines';
import { ClueLine } from './Clues';

export type BoardProps = {
  size: number;
  clues: Clues;
  marks: readonly Mark[];
  /** Cells that are filled but empty in the picture (only passed while the mistake check is on). */
  wrong: ReadonlySet<number>;
  tool: Tool;
  selected: number | null;
  interactive: boolean;
  focusTick: number;
  label: string;
  describe: (cell: number) => string;
  rowLabel: (r: number, clue: string, done: boolean) => string;
  colLabel: (c: number, clue: string, done: boolean) => string;
  onSelect: (cell: number) => void;
  /** One committed stroke (one undo step). */
  onStroke: (cells: number[], tool: Tool) => void;
};

/** One stroke, owned by the pointer that started it (`pointer`); other fingers are ignored meanwhile. */
type Drag = { pointer: number; start: number; end: number; tool: Tool; axis: 'row' | 'col' | null; cells: number[] };

/** The cells from `from` to `to` along a row or column, starting at `from`. */
function between(from: number, to: number, axis: 'row' | 'col', n: number): number[] {
  const step = axis === 'row' ? 1 : n;
  const count = axis === 'row' ? Math.abs((to % n) - (from % n)) : Math.abs(Math.floor(to / n) - Math.floor(from / n));
  const dir = to >= from ? 1 : -1;
  return Array.from({ length: count + 1 }, (_, i) => from + dir * step * i);
}

/**
 * The nonogram: column clues on top, row clues left. A press starts a stroke, the first cell decides
 * set or clear, dragging extends it along the row or column of the first two cells, and the release
 * commits it as one action. Right click and a touch or pen long press use the cross tool (a held mouse button
 * keeps the selected tool). A stroke belongs to one pointer: a second finger meanwhile is ignored, a new primary
 * press after a lost release drops the stale stroke.
 * Focusing a cell (Tab, arrows) selects it.
 * Marks never rely on colour: filled is a solid square, a cross is ✕, a wrong fill gets a ✕ and a dashed outline.
 */
export function Board(props: BoardProps) {
  const { size: n, clues, marks, wrong, tool, selected, interactive, focusTick, label, describe, rowLabel, colLabel, onSelect, onStroke } = props;
  const [dental] = useDental();
  const ref = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const latest = useRef({ onStroke, interactive });
  latest.current = { onStroke, interactive };

  const shown = useMemo(() => (drag ? strokeMarks(marks, drag.cells, drag.tool) : marks), [marks, drag]);
  const done = useMemo(() => satisfiedLines(marks, clues, n), [marks, clues, n]);
  // Width the row clues need, in cells: about 0.4 per digit plus a 0.2 gap per number.
  const rc = Math.max(...clues.rows.map((c) => c.reduce((w, v) => w + String(v).length * 0.4 + 0.2, 0)));
  const cc = Math.max(...clues.cols.map((c) => c.length));
  // The widest row clue for the exact fit (.fitBoard): most digits and most gaps between numbers.
  const rd = Math.max(...clues.rows.map((c) => c.reduce((d, v) => d + String(v).length, 0)));
  const rg = Math.max(...clues.rows.map((c) => Math.max(0, c.length - 1)));

  useEffect(() => {
    if (focusTick > 0 && selected !== null) ref.current?.querySelector<HTMLElement>(`[data-cell="${selected}"]`)?.focus();
  }, [focusTick, selected]);

  const set = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };
  const ender = useMemo(() => {
    const end = (commit: boolean) => {
      const d = dragRef.current;
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      dragRef.current = null;
      setDrag(null);
      if (commit && d && latest.current.interactive) latest.current.onStroke(d.cells, d.tool);
    };
    const mine = (e: PointerEvent) => dragRef.current !== null && e.pointerId === dragRef.current.pointer;
    const up = (e: PointerEvent) => mine(e) && end(true);
    const cancel = (e: PointerEvent) => mine(e) && end(false);
    return { end, up, cancel };
  }, []);
  useEffect(() => () => ender.end(false), [ender]);
  // A stroke cannot outlive the board being locked (pause, confirm, solved).
  useEffect(() => {
    if (!interactive && dragRef.current) ender.end(false);
  }, [interactive, ender]);

  const longPress = useLongPress(() => {
    const d = dragRef.current;
    if (d && d.cells.length === 1 && d.tool !== 'cross') set({ ...d, tool: 'cross' });
  });

  /** Starts a stroke; false when the press is ignored (locked board, middle button, a second pointer). */
  const begin = (e: ReactPointerEvent, i: number): boolean => {
    if (!interactive || e.button === 1) return false;
    if (dragRef.current) {
      // A second finger during a live stroke is ignored. A new primary press (a mouse, or a touch that starts a
      // new sequence) means the tracked pointer was released and its pointerup / pointercancel was lost: drop that
      // stale stroke uncommitted and start this one.
      if (!e.isPrimary) return false;
      ender.end(false);
    }
    try {
      (e.target as Element).releasePointerCapture?.(e.pointerId); // touch: let the other cells see the finger
    } catch {
      /* not captured */
    }
    set({ pointer: e.pointerId, start: i, end: i, tool: e.button === 2 ? 'cross' : tool, axis: null, cells: [i] });
    onSelect(i);
    window.addEventListener('pointerup', ender.up);
    window.addEventListener('pointercancel', ender.cancel);
    return true;
  };
  /** Pointer events of the stroke's own pointer only. */
  const own = (e: ReactPointerEvent) => dragRef.current?.pointer === e.pointerId;

  const enter = (e: ReactPointerEvent, i: number) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointer || i === d.end) return;
    let axis = d.axis;
    if (axis === null) {
      if (Math.floor(i / n) === Math.floor(d.start / n)) axis = 'row';
      else if (i % n === d.start % n) axis = 'col';
      else return; // off the line of the first two cells: ignored
    } else if (axis === 'row' ? Math.floor(i / n) !== Math.floor(d.start / n) : i % n !== d.start % n) return;
    set({ ...d, axis, end: i, cells: between(d.start, i, axis, n) });
  };

  const tabCell = selected ?? 0;
  const style = { '--n': n, '--rc': rc, '--cc': cc, '--rd': rd, '--rg': rg } as CSSProperties;
  return (
    <div
      ref={ref}
      className={`${styles.board} ${styles.fitBoard}`}
      style={style}
      data-dental={dental ? 'on' : undefined}
      role="grid"
      aria-label={label}
      aria-rowcount={n}
      aria-colcount={n}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={styles.row} role="row">
        <div className={styles.corner} role="presentation" />
        {clues.cols.map((clue, c) => (
          <ClueLine
            key={c}
            clue={clue}
            done={done.cols[c]}
            label={colLabel(c, clue.join(' '), done.cols[c])}
            className={styles.colClue}
            numClassName={styles.clueNum}
            data-clue-col={c}
            data-edge5={c % 5 === 4 && c !== n - 1 ? 'true' : undefined}
          />
        ))}
      </div>
      {Array.from({ length: n }, (_, r) => (
        <div className={styles.row} role="row" key={r}>
          <ClueLine
            clue={clues.rows[r]}
            done={done.rows[r]}
            label={rowLabel(r, clues.rows[r].join(' '), done.rows[r])}
            className={styles.rowClue}
            numClassName={styles.clueNum}
            data-clue-row={r}
            data-edge5={r % 5 === 4 && r !== n - 1 ? 'true' : undefined}
          />
          {Array.from({ length: n }, (_, c) => {
            const i = r * n + c;
            const mark = shown[i];
            const bad = wrong.has(i) && mark === 1;
            return (
              <div
                key={c}
                role="gridcell"
                className={styles.cell}
                data-cell={i}
                data-mark={mark}
                data-selected={i === selected ? 'true' : undefined}
                data-wrong={bad ? 'true' : undefined}
                data-preview={drag?.cells.includes(i) ? 'true' : undefined}
                data-right5={c % 5 === 4 && c !== n - 1 ? 'true' : undefined}
                data-bottom5={r % 5 === 4 && r !== n - 1 ? 'true' : undefined}
                tabIndex={i === tabCell ? 0 : -1}
                aria-label={describe(i)}
                aria-disabled={!interactive || undefined}
                onFocus={() => onSelect(i)}
                onPointerDown={(e) => {
                  // Long press to cross is a touch / pen gesture; a held mouse button keeps the selected tool.
                  if (begin(e, i) && e.pointerType !== 'mouse') longPress.onPointerDown(e);
                }}
                onPointerUp={(e) => own(e) && longPress.onPointerUp(e)}
                onPointerLeave={(e) => own(e) && longPress.onPointerLeave(e)}
                onPointerCancel={(e) => own(e) && longPress.onPointerCancel(e)}
                onPointerEnter={(e) => enter(e, i)}
              >
                {mark === 1 && <span className={styles.fill} aria-hidden="true" />}
                {mark === 2 && (
                  <span className={styles.cross} aria-hidden="true">
                    ✕
                  </span>
                )}
                {bad && (
                  <span className={styles.bad} aria-hidden="true">
                    ✕
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
