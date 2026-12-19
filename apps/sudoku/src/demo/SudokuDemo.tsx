import { useEffect, useRef, useState } from 'react';
import type { ArcadeDemoProps } from '../arcade';
import { StaticGrid } from '../components/StaticGrid';
import { generate } from '../logic/generator';
import type { Grid } from '../logic/grid';
import { seededRng } from '../logic/rng';
import { applyStep, createCandidates, findStep, type Candidates } from '../logic/techniques';

/** Pencil notes stay on screen this long before the first digit is placed. */
export const DEMO_NOTES_MS = 1500;
/** One placement per step. */
export const DEMO_STEP_MS = 500;
/** The solved grid is shown this long before the next puzzle starts. */
export const DEMO_RESTART_MS = 2400;

type Frame = {
  round: number;
  puzzle: Grid;
  state: Candidates;
  phase: 'notes' | 'solve' | 'done';
  fresh: number | null;
};

const NO_NOTES: readonly number[] = new Array<number>(81).fill(0);

/** An easy puzzle from the real generator (a failing seed just moves on to the next). */
function begin(round: number, rng: () => number): Frame {
  const seed = Math.floor(rng() * 0x7fffffff);
  for (let i = 0; i < 20; i++) {
    try {
      const { puzzle } = generate(seed + i, 'easy');
      return { round, puzzle, state: createCandidates(puzzle), phase: 'notes', fresh: null };
    } catch {
      // No puzzle for this seed: try the next one.
    }
  }
  throw new Error('Could not generate a demo sudoku');
}

/** The next frame: a single placement by the easiest technique that applies. */
function advance(f: Frame): Frame {
  if (f.phase === 'notes') return { ...f, phase: 'solve' };
  const step = findStep(f.state, 'easy');
  if (!step || step.place.length === 0) return { ...f, phase: 'done', fresh: null };
  const state: Candidates = { values: [...f.state.values], cands: [...f.state.cands] };
  applyStep(state, { ...step, place: [step.place[0]!] });
  const solved = state.values.every((v) => v !== 0);
  return { ...f, state, fresh: step.place[0]![0], phase: solved ? 'done' : 'solve' };
}

/**
 * Attract mode for the portal landing page: it solves an easy puzzle on the real engine with the
 * singles techniques, one placement every 500 ms, after showing the pencil notes for a moment, then
 * starts the next puzzle. No input, no stats, no saves; frozen while `active` is false.
 */
export function SudokuDemo({ active = true }: ArcadeDemoProps) {
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0x5d0c) >>> 0);
  const [frame, setFrame] = useState<Frame>(() => begin(0, rngRef.current as () => number));

  useEffect(() => {
    if (!active) return;
    const rng = rngRef.current as () => number;
    const delay = frame.phase === 'done' ? DEMO_RESTART_MS : frame.phase === 'notes' ? DEMO_NOTES_MS : DEMO_STEP_MS;
    const id = window.setTimeout(() => {
      setFrame((f) => (f.phase === 'done' ? begin(f.round + 1, rng) : advance(f)));
    }, delay);
    return () => window.clearTimeout(id);
  }, [active, frame]);

  return (
    <div className="arc-demo" aria-hidden="true" data-round={frame.round}>
      <StaticGrid values={frame.state.values} puzzle={frame.puzzle} notes={frame.phase === 'notes' ? frame.state.cands : NO_NOTES} fresh={frame.fresh} />
    </div>
  );
}

export default SudokuDemo;
