import { useEffect, useMemo, useState } from 'react';
import { useDental, type ArcadeDemoProps } from '../arcade';
import { StaticBoard } from '../components/StaticBoard';
import { cluesOf } from '../logic/clues';
import { solveLine, type CellState } from '../logic/lineSolver';
import type { Mark } from '../logic/play';
import { picturesFor } from '../pictures/sets';
import type { Picture } from '../pictures/types';
import styles from '../NonogramGame.module.css';

/** One line is solved per step. */
export const DEMO_STEP_MS = 400;
/** The finished picture is shown this long before the next one starts. */
export const DEMO_RESTART_MS = 2400;

type Frame = {
  round: number;
  pictureId: string;
  /** -1 unknown, 0 empty, 1 filled. */
  grid: CellState[][];
  /** The line to try first on the next step (rows 0..n-1, then columns n..2n-1). */
  cursor: number;
  activeLine: number | null;
  fresh: number[];
  done: boolean;
};

const demoPictures = (dental: boolean): Picture[] => picturesFor(dental).filter((p) => p.size === 10);

function begin(round: number, dental: boolean): Frame {
  const list = demoPictures(dental);
  const picture = list[round % list.length]!;
  const grid = Array.from({ length: picture.size }, () => new Array<CellState>(picture.size).fill(-1));
  return { round, pictureId: picture.id, grid, cursor: 0, activeLine: null, fresh: [], done: false };
}

/**
 * The next frame: the next line (from the cursor on) whose solver pass decides at least one new cell
 * is applied in full. When no line decides anything, or every cell is known, the picture is done.
 */
function advance(f: Frame, picture: Picture): Frame {
  const n = picture.size;
  const clues = cluesOf(picture.rows);
  for (let i = 0; i < 2 * n; i++) {
    const line = (f.cursor + i) % (2 * n);
    const isRow = line < n;
    const at = isRow ? line : line - n;
    const current = isRow ? f.grid[at]! : f.grid.map((row) => row[at]!);
    const next = solveLine((isRow ? clues.rows : clues.cols)[at]!, current);
    if (!next) break;
    const changed = next.flatMap((v, j) => (v !== current[j] ? [j] : []));
    if (changed.length === 0) continue;
    const grid = f.grid.map((row) => [...row]);
    const cells: number[] = [];
    for (const j of changed) {
      const [r, c] = isRow ? [at, j] : [j, at];
      grid[r]![c] = next[j]!;
      cells.push(r * n + c);
    }
    const done = grid.every((row) => row.every((v) => v !== -1));
    return { ...f, grid, cursor: (line + 1) % (2 * n), activeLine: line, fresh: cells, done };
  }
  return { ...f, activeLine: null, fresh: [], done: true };
}

/**
 * Attract mode for the portal landing page: it reveals a 10 × 10 picture the way a person would, one
 * line per 400 ms, with the same line solver that proves every picture solvable. Pictures come in a
 * fixed order (the dental set in dental mode), so the demo is deterministic. No input, no stats, no
 * saves; frozen while `active` is false.
 */
export function NonogramDemo({ active = true }: ArcadeDemoProps) {
  const [dental] = useDental();
  const [frame, setFrame] = useState<Frame>(() => begin(0, dental));
  const picture = useMemo(() => picturesFor(false).concat(picturesFor(true)).find((p) => p.id === frame.pictureId)!, [frame.pictureId]);
  const clues = useMemo(() => cluesOf(picture.rows), [picture]);
  const n = picture.size;
  const marks = useMemo<Mark[]>(() => frame.grid.flat().map((v) => (v === 1 ? 1 : v === 0 ? 2 : 0)), [frame.grid]);
  const fresh = useMemo(() => new Set(frame.fresh), [frame.fresh]);

  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(
      () => setFrame((f) => (f.done ? begin(f.round + 1, dental) : advance(f, picture))),
      frame.done ? DEMO_RESTART_MS : DEMO_STEP_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, frame, picture, dental]);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={frame.round} data-phase={frame.done ? 'done' : 'solve'} data-picture={picture.id}>
      <StaticBoard size={n} clues={clues} marks={marks} activeLine={frame.activeLine} fresh={fresh} />
    </div>
  );
}

export default NonogramDemo;
