import type { Face } from './dice';
import { filledCount, isVsAI, MODES, type Mode, type PlayState } from './play';
import { isComplete, ROWS, rowScore, type RowId } from './sheet';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type DicePokerSession = { v: 1; play: PlayState; seconds: number };

export const toSession = (play: PlayState, seconds: number): DicePokerSession => ({ v: 1, play, seconds });

/** Every score a row can get from some roll of five dice. */
const REACHABLE: Record<RowId, Set<number>> = (() => {
  const out = Object.fromEntries(ROWS.map((r) => [r, new Set<number>()])) as Record<RowId, Set<number>>;
  for (let n = 0; n < 6 ** 5; n++) {
    let x = n;
    const dice = [0, 0, 0, 0, 0].map(() => {
      const f = (x % 6) + 1;
      x = Math.floor(x / 6);
      return f as Face;
    }) as [Face, Face, Face, Face, Face];
    for (const r of ROWS) out[r].add(rowScore(r, dice));
  }
  return out;
})();

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isUint32 = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff;
const isFace = (v: unknown): v is Face => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 6;

function isSheet(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return Object.entries(v).every(([k, n]) => (ROWS as string[]).includes(k) && typeof n === 'number' && REACHABLE[k as RowId].has(n));
}

function isPlayState(v: unknown): v is PlayState {
  if (!isRecord(v)) return false;
  if (!MODES.includes(v.mode as Mode) || !isUint32(v.seed) || !isUint32(v.rngState)) return false;
  if (v.turn !== 'human' && v.turn !== 'ai') return false;
  if (!(v.rollsLeft === 0 || v.rollsLeft === 1 || v.rollsLeft === 2 || v.rollsLeft === 3)) return false;
  if (!Array.isArray(v.held) || v.held.length !== 5 || !v.held.every((h) => typeof h === 'boolean')) return false;
  if (v.dice === null) {
    if (v.rollsLeft !== 3 || v.held.some(Boolean)) return false;
  } else if (!Array.isArray(v.dice) || v.dice.length !== 5 || !v.dice.every(isFace) || v.rollsLeft === 3) return false;
  const sheets = v.sheets;
  if (!isRecord(sheets) || !isSheet(sheets.human) || !isSheet(sheets.ai)) return false;
  if (typeof v.over !== 'boolean') return false;
  const s = v as PlayState;
  const h = filledCount(s.sheets.human);
  const a = filledCount(s.sheets.ai);
  if (!isVsAI(s.mode)) {
    if (s.turn !== 'human' || a !== 0) return false;
    return s.over === isComplete(s.sheets.human);
  }
  const over = isComplete(s.sheets.human) && isComplete(s.sheets.ai);
  if (s.over !== over) return false;
  if (over) return true;
  return s.turn === 'human' ? h === a : h === a + 1;
}

export function isDicePokerSession(v: unknown): v is DicePokerSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isPlayState(v.play);
}
