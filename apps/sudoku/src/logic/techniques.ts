import { BOXES, COLS, PEERS, ROWS, UNITS, boxOf, colOf, rowOf, type Difficulty, type Grid } from './grid';

/**
 * Human solving techniques on a pencil-mark state. Each `find` returns one step of progress
 * (placements and/or candidate eliminations) or null; it never changes the state.
 */
export type TechniqueId =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'nakedPair'
  | 'hiddenPair'
  | 'pointing'
  | 'boxLine'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing';

/** `[cell, digit]` pairs. */
export interface Step {
  technique: TechniqueId;
  place: [number, number][];
  eliminate: [number, number][];
}

/** `values` like a Grid; `cands[c]` is a 9-bit mask (bit d-1 = digit d), 0 for placed cells. */
export interface Candidates {
  values: number[];
  cands: number[];
}

export interface Technique {
  id: TechniqueId;
  level: Exclude<Difficulty, 'expert'>;
  find: (state: Candidates) => Step | null;
}

const ALL = 0x1ff;
const bit = (d: number) => 1 << (d - 1);
const popcount = (m: number) => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
};
const digitsOf = (m: number) => {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d);
  return out;
};

export function createCandidates(grid: Grid): Candidates {
  const values = [...grid];
  const cands = values.map((v, c) => {
    if (v) return 0;
    let m = ALL;
    for (const p of PEERS[c]) if (values[p]) m &= ~bit(values[p]);
    return m;
  });
  return { values, cands };
}

export function cloneCandidates(s: Candidates): Candidates {
  return { values: [...s.values], cands: [...s.cands] };
}

/** Applies a step in place: placements clear the digit from the cell's peers. */
export function applyStep(s: Candidates, step: Step): void {
  for (const [c, d] of step.place) {
    s.values[c] = d;
    s.cands[c] = 0;
    for (const p of PEERS[c]) s.cands[p] &= ~bit(d);
  }
  for (const [c, d] of step.eliminate) s.cands[c] &= ~bit(d);
}

/** Readable state: placed cells as their digit, unsolved cells as '.' plus candidates (".137"). */
export function toPencilmarks(s: Candidates): string {
  return s.values.map((v, c) => (v ? String(v) : '.' + digitsOf(s.cands[c]).join(''))).join(' ');
}

export function fromPencilmarks(text: string): Candidates {
  const tokens = text.trim().split(/\s+/);
  if (tokens.length !== 81) throw new Error(`Pencilmarks need 81 cells, got ${tokens.length}`);
  const values: number[] = [];
  const cands: number[] = [];
  for (const t of tokens) {
    if (t.startsWith('.')) {
      values.push(0);
      cands.push([...t.slice(1)].reduce((m, ch) => m | bit(Number(ch)), 0));
    } else {
      values.push(Number(t));
      cands.push(0);
    }
  }
  return { values, cands };
}

function step(technique: TechniqueId, place: [number, number][], eliminate: [number, number][]): Step {
  return { technique, place, eliminate };
}

function nakedSingle(s: Candidates): Step | null {
  for (let c = 0; c < 81; c++) {
    const m = s.cands[c];
    if (!s.values[c] && m && (m & (m - 1)) === 0) return step('nakedSingle', [[c, digitsOf(m)[0]]], []);
  }
  return null;
}

function hiddenSingle(s: Candidates): Step | null {
  for (const unit of UNITS) {
    for (let d = 1; d <= 9; d++) {
      let only = -1;
      let n = 0;
      for (const c of unit) {
        if (s.values[c] === d) {
          n = 2;
          break;
        }
        if (s.cands[c] & bit(d)) {
          only = c;
          n++;
        }
      }
      if (n === 1) return step('hiddenSingle', [[only, d]], []);
    }
  }
  return null;
}

function combinations<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const pick = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push([...acc]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      acc.push(items[i]);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);
  return out;
}

/** k unsolved cells of a unit whose candidates together are exactly k digits. */
function nakedSubset(k: number, id: TechniqueId) {
  return (s: Candidates): Step | null => {
    for (const unit of UNITS) {
      const open = unit.filter((c) => !s.values[c]);
      const small = open.filter((c) => popcount(s.cands[c]) >= 2 && popcount(s.cands[c]) <= k);
      for (const group of combinations(small, k)) {
        const union = group.reduce((m, c) => m | s.cands[c], 0);
        if (popcount(union) !== k) continue;
        const elim: [number, number][] = [];
        for (const c of open) {
          if (group.includes(c)) continue;
          for (const d of digitsOf(s.cands[c] & union)) elim.push([c, d]);
        }
        if (elim.length) return step(id, [], elim);
      }
    }
    return null;
  };
}

/** k digits of a unit that fit in exactly the same k cells: other candidates go from those cells. */
function hiddenSubset(k: number, id: TechniqueId) {
  return (s: Candidates): Step | null => {
    for (const unit of UNITS) {
      const where = new Map<number, number[]>();
      for (let d = 1; d <= 9; d++) {
        if (unit.some((c) => s.values[c] === d)) continue;
        const cells = unit.filter((c) => s.cands[c] & bit(d));
        if (cells.length >= 2 && cells.length <= k) where.set(d, cells);
      }
      for (const digits of combinations([...where.keys()], k)) {
        const cells = [...new Set(digits.flatMap((d) => where.get(d)!))];
        if (cells.length !== k) continue;
        const keep = digits.reduce((m, d) => m | bit(d), 0);
        const elim: [number, number][] = [];
        for (const c of cells) for (const d of digitsOf(s.cands[c] & ~keep)) elim.push([c, d]);
        if (elim.length) return step(id, [], elim);
      }
    }
    return null;
  };
}

/** A digit confined to one row or column inside a box leaves the rest of that line. */
function pointing(s: Candidates): Step | null {
  for (const box of BOXES) {
    for (let d = 1; d <= 9; d++) {
      const cells = box.filter((c) => s.cands[c] & bit(d));
      if (cells.length < 2) continue;
      for (const [lineOf, lines] of [
        [rowOf, ROWS],
        [colOf, COLS],
      ] as const) {
        const line = lineOf(cells[0]);
        if (!cells.every((c) => lineOf(c) === line)) continue;
        const elim = lines[line]
          .filter((c) => !box.includes(c) && s.cands[c] & bit(d))
          .map((c): [number, number] => [c, d]);
        if (elim.length) return step('pointing', [], elim);
      }
    }
  }
  return null;
}

/** A digit confined to one box inside a row or column leaves the rest of that box. */
function boxLine(s: Candidates): Step | null {
  for (const line of [...ROWS, ...COLS]) {
    for (let d = 1; d <= 9; d++) {
      const cells = line.filter((c) => s.cands[c] & bit(d));
      if (cells.length < 2) continue;
      const b = boxOf(cells[0]);
      if (!cells.every((c) => boxOf(c) === b)) continue;
      const elim = BOXES[b]
        .filter((c) => !line.includes(c) && s.cands[c] & bit(d))
        .map((c): [number, number] => [c, d]);
      if (elim.length) return step('boxLine', [], elim);
    }
  }
  return null;
}

/** Two rows (or columns) where a digit fits only in the same two columns (rows). */
function xWing(s: Candidates): Step | null {
  for (let d = 1; d <= 9; d++) {
    for (const [base, cross, crossOf] of [
      [ROWS, COLS, colOf],
      [COLS, ROWS, rowOf],
    ] as const) {
      const pairs: { line: number; at: [number, number] }[] = [];
      base.forEach((line, i) => {
        const cells = line.filter((c) => s.cands[c] & bit(d));
        if (cells.length === 2) pairs.push({ line: i, at: [crossOf(cells[0]), crossOf(cells[1])] });
      });
      for (const [a, b] of combinations(pairs, 2)) {
        if (a.at[0] !== b.at[0] || a.at[1] !== b.at[1]) continue;
        const keep = new Set([...base[a.line], ...base[b.line]]);
        const elim = [...cross[a.at[0]], ...cross[a.at[1]]]
          .filter((c) => !keep.has(c) && s.cands[c] & bit(d))
          .map((c): [number, number] => [c, d]);
        if (elim.length) return step('xWing', [], elim);
      }
    }
  }
  return null;
}

/** Easiest first; the grader and the demo try them in this order. */
export const TECHNIQUES: readonly Technique[] = [
  { id: 'nakedSingle', level: 'easy', find: nakedSingle },
  { id: 'hiddenSingle', level: 'easy', find: hiddenSingle },
  { id: 'nakedPair', level: 'medium', find: nakedSubset(2, 'nakedPair') },
  { id: 'hiddenPair', level: 'medium', find: hiddenSubset(2, 'hiddenPair') },
  { id: 'pointing', level: 'medium', find: pointing },
  { id: 'boxLine', level: 'medium', find: boxLine },
  { id: 'nakedTriple', level: 'hard', find: nakedSubset(3, 'nakedTriple') },
  { id: 'hiddenTriple', level: 'hard', find: hiddenSubset(3, 'hiddenTriple') },
  { id: 'xWing', level: 'hard', find: xWing },
];

export const TECHNIQUE_LEVEL = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.level])) as Record<
  TechniqueId,
  Technique['level']
>;

const RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2, expert: 3 };

/** The first step of the easiest technique that makes progress, up to `maxLevel`. */
export function findStep(s: Candidates, maxLevel: Difficulty = 'hard'): Step | null {
  for (const t of TECHNIQUES) {
    if (RANK[t.level] > RANK[maxLevel]) break;
    const found = t.find(s);
    if (found) return found;
  }
  return null;
}
