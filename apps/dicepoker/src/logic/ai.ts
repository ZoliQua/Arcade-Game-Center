/**
 * Dice poker AI at three levels. Pure and synchronous.
 *
 * Hard and medium value a final set of dice as the best open row's score minus that row's
 * opportunity cost (what leaving the row open is worth later), plus the change in the upper
 * bonus chance for upper rows. Holds are chosen by exact expected value:
 *
 * - Dice are handled as multisets (462 of size 0–5, 252 of size 5). Rerolling the unheld dice is
 *   the same as adding one random die at a time, so E[kept] = mean over f of E[kept + f]; this
 *   gives the multinomially weighted average over every reroll outcome in 462 × 6 steps.
 * - `rollsLeft = 1`: E1[kept] averages V0 (the final value). `rollsLeft = 2`: V1[dice] is the
 *   best E1 over the holds of those dice (the greedy second hold), and E2 averages V1.
 * - Hard looks two rolls ahead; medium always plans as if only one roll were left.
 * - Tables are memoised per (open rows, upper total) so a turn costs a few milliseconds.
 *
 * Easy keeps the dice of its most common face (25 % of the time a random hold instead) and
 * writes the highest immediate score.
 */
import type { DuelDifficulty } from '../arcade';
import type { Rng } from './rng';
import type { Dice, Face } from './dice';
import { ROWS, UPPER_BONUS, UPPER_BONUS_AT, rowScore, upperTotal, type RowId, type Sheet } from './sheet';

/**
 * Opportunity cost per row: roughly what leaving this row open is still worth, i.e. the score it
 * should earn later. Tuned by coordinate and random search with `npm run sim:strength` (2000
 * hard games per candidate). Upper rows carry little here because their real worth is handled
 * by the bonus model below (ones is even slightly negative: it is the natural dump row);
 * poker (50, rarely made) and the two runs (fixed 15 / 20) are cheap to give up early.
 */
const OPP: Record<RowId, number> = {
  ones: -1,
  twos: 2,
  threes: 6,
  fours: 9,
  fives: 12,
  sixes: 15,
  pair: 11,
  three: 10,
  full: 14,
  small: 5,
  large: 10,
  poker: 13,
  chance: 21,
};

/**
 * Lower-row costs shrink as the game ends: with n turns left after this one, a row's cost is
 * scaled by (1 − e^(−n/τ)) / (1 − e^(−12/τ)), so it is full on the first turn and 0 on the last.
 */
const LOWER_DECAY_TAU = 4;

/** Bonus model: P(bonus) = logistic((total + par of open upper rows − 63 + OFFSET) / SCALE). */
const BONUS_OFFSET = 2;
const BONUS_SCALE = 5;

// ---- multisets -------------------------------------------------------------------------------

/** counts[i] = number of dice showing face i + 1. */
type Counts = number[];

const keyOf = (c: Counts) => c[0] + 6 * (c[1] + 6 * (c[2] + 6 * (c[3] + 6 * (c[4] + 6 * c[5]))));

const MS: Counts[] = [];
const MS_INDEX = new Map<number, number>();
for (let size = 0; size <= 5; size++) {
  (function enumerate(c: Counts, face: number, left: number) {
    if (face === 5) {
      c[5] = left;
      const copy = c.slice();
      MS_INDEX.set(keyOf(copy), MS.length);
      MS.push(copy);
      return;
    }
    for (let n = 0; n <= left; n++) {
      c[face] = n;
      enumerate(c, face + 1, left - n);
    }
  })([0, 0, 0, 0, 0, 0], 0, size);
}

const SIZE = MS.map((c) => c.reduce((a, b) => a + b, 0));
/** CHILD[i][f] = index of multiset i plus one die showing f + 1 (only for size < 5). */
const CHILD = MS.map((c, i) =>
  SIZE[i] === 5
    ? []
    : [0, 1, 2, 3, 4, 5].map((f) => {
        const n = c.slice();
        n[f]++;
        return MS_INDEX.get(keyOf(n))!;
      }),
);
const FULL = MS.map((_, i) => i).filter((i) => SIZE[i] === 5);
/** SUBS[i] = indices of every sub-multiset of the five-dice multiset i (its possible holds). */
const SUBS: number[][] = [];
const SCORES: number[][] = [];
for (const i of FULL) {
  const c = MS[i];
  const subs: number[] = [];
  (function walk(s: Counts, face: number) {
    if (face === 6) {
      subs.push(MS_INDEX.get(keyOf(s))!);
      return;
    }
    for (let n = 0; n <= c[face]; n++) {
      s[face] = n;
      walk(s, face + 1);
    }
  })([0, 0, 0, 0, 0, 0], 0);
  SUBS[i] = subs;
  const dice = c.flatMap((n, f) => Array<Face>(n).fill((f + 1) as Face)) as Dice;
  SCORES[i] = ROWS.map((r) => rowScore(r, dice));
}

function countsOf(dice: readonly Face[]): Counts {
  const c = [0, 0, 0, 0, 0, 0];
  for (const f of dice) c[f - 1]++;
  return c;
}

// ---- row values ------------------------------------------------------------------------------

function bonusChance(total: number, openUpper: number[]): number {
  if (total >= UPPER_BONUS_AT) return 1;
  const max = total + openUpper.reduce((a, f) => a + 5 * f, 0);
  if (max < UPPER_BONUS_AT) return 0;
  const par = total + openUpper.reduce((a, f) => a + 3 * f, 0);
  return 1 / (1 + Math.exp(-(par - UPPER_BONUS_AT + BONUS_OFFSET) / BONUS_SCALE));
}

/** value[r] for each open row index r, as a function of that row's score. */
function rowValuers(sheet: Sheet): { open: number[]; value: (r: number, score: number) => number } {
  const open = ROWS.map((_, r) => r).filter((r) => sheet[ROWS[r]] === undefined);
  const total = upperTotal(sheet);
  const openUpperFaces = open.filter((r) => r < 6).map((r) => r + 1);
  const before = bonusChance(total, openUpperFaces);
  const n = open.length - 1;
  const decay = (1 - Math.exp(-n / LOWER_DECAY_TAU)) / (1 - Math.exp(-12 / LOWER_DECAY_TAU));
  return {
    open,
    value(r, score) {
      let v = score - OPP[ROWS[r]] * (r < 6 ? 1 : decay);
      if (r < 6) {
        const rest = openUpperFaces.filter((f) => f !== r + 1);
        v += UPPER_BONUS * (bonusChance(total + score, rest) - before);
      }
      return v;
    },
  };
}

interface Tables {
  e1: Float64Array;
  e2: Float64Array;
}

const cache = new Map<number, Tables>();

function signature(sheet: Sheet): number {
  let mask = 0;
  ROWS.forEach((r, i) => {
    if (sheet[r] === undefined) mask |= 1 << i;
  });
  return mask * 64 + Math.min(upperTotal(sheet), UPPER_BONUS_AT);
}

/** Fills a table bottom-up: size 5 from `leaf`, smaller sizes as the mean over one more die. */
function expectation(leaf: (i: number) => number): Float64Array {
  const t = new Float64Array(MS.length);
  for (const i of FULL) t[i] = leaf(i);
  for (let size = 4; size >= 0; size--) {
    for (let i = 0; i < MS.length; i++) {
      if (SIZE[i] !== size) continue;
      const ch = CHILD[i];
      t[i] = (t[ch[0]] + t[ch[1]] + t[ch[2]] + t[ch[3]] + t[ch[4]] + t[ch[5]]) / 6;
    }
  }
  return t;
}

function tables(sheet: Sheet): Tables {
  const key = signature(sheet);
  const hit = cache.get(key);
  if (hit) return hit;
  const { open, value } = rowValuers(sheet);
  const e1 = expectation((i) => {
    let best = -Infinity;
    for (const r of open) best = Math.max(best, value(r, SCORES[i][r]));
    return best;
  });
  const e2 = expectation((i) => {
    let best = -Infinity;
    for (const s of SUBS[i]) best = Math.max(best, e1[s]);
    return best;
  });
  const t = { e1, e2 };
  if (cache.size >= 64) cache.clear();
  cache.set(key, t);
  return t;
}

// ---- public API ------------------------------------------------------------------------------

function easyHold(dice: Dice, rng: Pick<Rng, 'next'>): boolean[] {
  if (rng.next() < 0.25) return dice.map(() => rng.next() < 0.5);
  const c = countsOf(dice);
  let face = 6;
  for (let f = 6; f >= 1; f--) if (c[f - 1] > c[face - 1]) face = f;
  return dice.map((d) => d === face);
}

/** Which dice to keep before the next roll (`true` = held). Holding all five means "stop". */
export function chooseHold(
  dice: Dice,
  rollsLeft: 1 | 2,
  sheet: Sheet,
  difficulty: DuelDifficulty,
  rng: Pick<Rng, 'next'>,
): boolean[] {
  if (difficulty === 'easy') return easyHold(dice, rng);
  const t = tables(sheet);
  const table = difficulty === 'hard' && rollsLeft === 2 ? t.e2 : t.e1;
  let best = -Infinity;
  let bestMask = 31;
  // Fewest-rerolls first, so an exact tie keeps more dice.
  for (let mask = 31; mask >= 0; mask--) {
    const kept = dice.filter((_, i) => mask & (1 << i));
    const ev = table[MS_INDEX.get(keyOf(countsOf(kept)))!];
    if (ev > best + 1e-9) {
      best = ev;
      bestMask = mask;
    }
  }
  return dice.map((_, i) => (bestMask & (1 << i)) !== 0);
}

/** The open row to write these dice into. Throws when the sheet is full. */
export function chooseRow(
  dice: Dice,
  sheet: Sheet,
  difficulty: DuelDifficulty,
  // Part of the shared signature; every level's row choice is deterministic.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _rng: Pick<Rng, 'next'>,
): RowId {
  const { open, value } = rowValuers(sheet);
  if (open.length === 0) throw new Error('The sheet is full');
  let best = open[0];
  let bestV = -Infinity;
  for (const r of open) {
    const score = rowScore(ROWS[r], dice);
    const v = difficulty === 'easy' ? score : value(r, score);
    if (v > bestV + 1e-9) {
      best = r;
      bestV = v;
    }
  }
  return ROWS[best];
}
