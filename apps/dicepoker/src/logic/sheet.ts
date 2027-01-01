import type { Dice } from './dice';

export type RowId =
  | 'ones' | 'twos' | 'threes' | 'fours' | 'fives' | 'sixes'
  | 'pair' | 'three' | 'full' | 'small' | 'large' | 'poker' | 'chance';

export const ROWS: RowId[] = [
  'ones', 'twos', 'threes', 'fours', 'fives', 'sixes',
  'pair', 'three', 'full', 'small', 'large', 'poker', 'chance',
];

export const UPPER_ROWS: RowId[] = ROWS.slice(0, 6);
export const UPPER_BONUS_AT = 63;
export const UPPER_BONUS = 35;

export type Sheet = Partial<Record<RowId, number>>;

function counts(dice: Dice): number[] {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const f of dice) c[f]++;
  return c;
}

const sum = (dice: Dice) => dice.reduce<number>((a, b) => a + b, 0);

/** Highest face satisfying `ok`, or 0. */
function highest(c: number[], ok: (n: number) => boolean): number {
  for (let f = 6; f >= 1; f--) if (ok(c[f])) return f;
  return 0;
}

export function rowScore(row: RowId, dice: Dice): number {
  const c = counts(dice);
  const upperIdx = UPPER_ROWS.indexOf(row);
  if (upperIdx >= 0) return c[upperIdx + 1] * (upperIdx + 1);
  switch (row) {
    case 'pair':
      return highest(c, (n) => n >= 2) * 2;
    case 'three':
      return highest(c, (n) => n >= 3) * 3;
    case 'full': {
      const five = c.some((n) => n === 5);
      const threeTwo = c.some((n) => n === 3) && c.some((n) => n === 2);
      return five || threeTwo ? sum(dice) : 0;
    }
    case 'small':
      return [1, 2, 3, 4, 5].every((f) => c[f] === 1) ? 15 : 0;
    case 'large':
      return [2, 3, 4, 5, 6].every((f) => c[f] === 1) ? 20 : 0;
    case 'poker':
      return c.some((n) => n === 5) ? 50 : 0;
    case 'chance':
      return sum(dice);
    default:
      return 0;
  }
}

export function upperTotal(sheet: Sheet): number {
  return UPPER_ROWS.reduce((a, r) => a + (sheet[r] ?? 0), 0);
}

export function upperBonus(sheet: Sheet): 0 | 35 {
  return upperTotal(sheet) >= UPPER_BONUS_AT ? UPPER_BONUS : 0;
}

export function sheetTotal(sheet: Sheet): number {
  return ROWS.reduce((a, r) => a + (sheet[r] ?? 0), 0) + upperBonus(sheet);
}

export function isComplete(sheet: Sheet): boolean {
  return ROWS.every((r) => sheet[r] !== undefined);
}

/** Returns a new sheet with the row filled; throws when it is already filled. */
export function write(sheet: Sheet, row: RowId, dice: Dice): Sheet {
  if (sheet[row] !== undefined) throw new Error(`Row "${row}" is already filled`);
  return { ...sheet, [row]: rowScore(row, dice) };
}
