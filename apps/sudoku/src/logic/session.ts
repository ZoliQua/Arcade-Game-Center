import { DIFFICULTIES, isSolvedGrid, isValidGrid, type Difficulty } from './grid';
import type { PlayState } from './play';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type SavedPlay = Omit<PlayState, 'history'>;
/** `seed` + `difficulty` identify the puzzle; the grids are saved too so a resume never regenerates. */
export type SudokuSession = { v: 1; seed: number; play: SavedPlay; seconds: number };

export function toSession(seed: number, play: PlayState, seconds: number): SudokuSession {
  const { history: _history, ...rest } = play;
  void _history;
  return { v: 1, seed, play: rest, seconds };
}

/** Back to a playable state (undo history starts empty). */
export function fromSession(session: SudokuSession): PlayState {
  return { ...session.play, history: [] };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function isSavedPlay(v: unknown): v is SavedPlay {
  if (!isRecord(v)) return false;
  const { puzzle, solution, values, notes } = v as Record<string, number[]>;
  if (!isValidGrid(puzzle) || !isSolvedGrid(solution)) return false;
  // Values are checked by shape only: play accepts any digit, so a wrong entry may clash with its peers.
  if (!Array.isArray(values) || values.length !== 81 || !values.every((x) => Number.isInteger(x) && x >= 0 && x <= 9)) return false;
  if (!puzzle.every((g, c) => g === 0 || (solution[c] === g && values[c] === g))) return false;
  if (!Array.isArray(notes) || notes.length !== 81 || !notes.every((n) => Number.isInteger(n) && n >= 0 && n <= 511)) return false;
  if (!DIFFICULTIES.includes(v.difficulty as Difficulty)) return false;
  return typeof v.mistakeCheck === 'boolean' && isCount(v.mistakes) && isCount(v.hints) && typeof v.solved === 'boolean';
}

export function isSudokuSession(v: unknown): v is SudokuSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (typeof v.seed !== 'number' || !Number.isFinite(v.seed)) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isSavedPlay(v.play);
}
