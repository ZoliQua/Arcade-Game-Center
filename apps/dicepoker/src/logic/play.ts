import type { DuelDifficulty } from '../arcade';
import { chooseHold, chooseRow } from './ai';
import { roll, type Dice } from './dice';
import { makeRng, makeRngFrom } from './rng';
import { isComplete, ROWS, rowScore, write, type RowId, type Sheet } from './sheet';

export type Mode = 'solo' | DuelDifficulty;
export const MODES: readonly Mode[] = ['solo', 'easy', 'medium', 'hard'];
export type Turn = 'human' | 'ai';
export type RollsLeft = 0 | 1 | 2 | 3;

/**
 * The whole game, serialisable. `rngState` is the seeded dice generator and advances only through
 * `rollDice`, so a restored save rolls exactly what the original would have.
 */
export type PlayState = {
  mode: Mode;
  seed: number;
  rngState: number;
  turn: Turn;
  dice: Dice | null;
  held: boolean[];
  rollsLeft: RollsLeft;
  sheets: { human: Sheet; ai: Sheet };
  over: boolean;
};

export const isVsAI = (mode: Mode): mode is DuelDifficulty => mode !== 'solo';

const NO_HOLD: readonly boolean[] = [false, false, false, false, false];

export function newPlayState(mode: Mode, seed: number): PlayState {
  const s = seed >>> 0;
  return {
    mode,
    seed: s,
    rngState: makeRng(s).state(),
    turn: 'human',
    dice: null,
    held: [...NO_HOLD],
    rollsLeft: 3,
    sheets: { human: {}, ai: {} },
    over: false,
  };
}

export const filledCount = (sheet: Sheet): number => ROWS.reduce((n, r) => (sheet[r] === undefined ? n : n + 1), 0);

/** The turn being played, 1–13, for whoever is to play. */
export const turnNumber = (s: PlayState): number => Math.min(ROWS.length, filledCount(s.sheets[s.turn]) + 1);

/** Rolls the unheld dice (all five on the first roll). Refused with no rolls left or after the game. */
export function rollDice(s: PlayState): PlayState {
  if (s.over || s.rollsLeft === 0) return s;
  const rng = makeRngFrom(s.rngState);
  const dice = roll(s.dice, s.dice ? s.held : [...NO_HOLD], rng);
  return { ...s, dice, rngState: rng.state(), rollsLeft: (s.rollsLeft - 1) as RollsLeft };
}

/** Holds or releases die `i`; only between the first and the last roll. */
export function toggleHold(s: PlayState, i: number): PlayState {
  if (s.over || s.dice === null || s.rollsLeft === 0 || !Number.isInteger(i) || i < 0 || i > 4) return s;
  const held = s.held.map((h, j) => (j === i ? !h : h));
  return { ...s, held };
}

/** Writes the current dice into an empty row of the side to play; the turn then passes on. */
export function pickRow(s: PlayState, row: RowId): PlayState {
  if (s.over || s.dice === null || !ROWS.includes(row) || s.sheets[s.turn][row] !== undefined) return s;
  const sheets = { ...s.sheets, [s.turn]: write(s.sheets[s.turn], row, s.dice) };
  const vs = isVsAI(s.mode);
  const over = isComplete(sheets.human) && (!vs || isComplete(sheets.ai));
  const turn: Turn = vs && !over ? (s.turn === 'human' ? 'ai' : 'human') : s.turn;
  return { ...s, sheets, dice: null, held: [...NO_HOLD], rollsLeft: 3, turn, over };
}

/** What the UI holds around the game. */
export type Play = {
  state: PlayState;
  /** Bumped by every change (never saved). AI steps name the revision they were planned for. */
  rev: number;
  /** Ended with the Finish button. */
  finished: boolean;
  /** The AI has shown its hold decision for the current roll (the next AI step rolls or writes). */
  holdShown: boolean;
  /** Which dice the last roll threw (for the tumble animation); `rollId` counts rolls. */
  rolled: boolean[];
  rollId: number;
  /** The AI's last written row, for the line under the board. */
  lastAi: { row: RowId; value: number } | null;
};

export type PlayAction =
  | { type: 'roll' }
  | { type: 'hold'; index: number }
  | { type: 'pick'; row: RowId }
  | { type: 'aiRoll'; rev: number }
  | { type: 'aiHold'; held: boolean[]; rev: number }
  | { type: 'aiPick'; row: RowId; rev: number }
  | { type: 'finish' }
  | { type: 'new'; state: PlayState };

export function initPlay(state: PlayState, rev = 0): Play {
  return { state, rev, finished: false, holdShown: false, rolled: [...NO_HOLD], rollId: 0, lastAi: null };
}

export const isOver = (p: Play): boolean => p.state.over || p.finished;

function step(p: Play, state: PlayState, extra: Partial<Play> = {}): Play {
  if (state === p.state) return p;
  return { ...p, state, rev: p.rev + 1, ...extra };
}

function rolledBy(p: Play, state: PlayState): Play {
  const before = p.state;
  const rolled = before.dice ? before.held.map((h) => !h) : [true, true, true, true, true];
  return step(p, state, { holdShown: false, rolled, rollId: p.rollId + 1 });
}

export function playReducer(p: Play, action: PlayAction): Play {
  if (action.type === 'new') return initPlay(action.state, p.rev + 1);
  if (isOver(p)) return p;
  const s = p.state;
  switch (action.type) {
    case 'finish':
      return { ...p, finished: true, rev: p.rev + 1 };
    case 'roll':
      return s.turn === 'human' ? rolledBy(p, rollDice(s)) : p;
    case 'hold':
      return s.turn === 'human' ? step(p, toggleHold(s, action.index)) : p;
    case 'pick':
      return s.turn === 'human' ? step(p, pickRow(s, action.row), { holdShown: false }) : p;
    case 'aiRoll':
      return s.turn === 'ai' && action.rev === p.rev ? rolledBy(p, rollDice(s)) : p;
    case 'aiHold': {
      if (s.turn !== 'ai' || action.rev !== p.rev || s.dice === null || s.rollsLeft === 0) return p;
      if (action.held.length !== 5) return p;
      return { ...p, state: { ...s, held: action.held.map(Boolean) }, holdShown: true, rev: p.rev + 1 };
    }
    case 'aiPick': {
      if (s.turn !== 'ai' || action.rev !== p.rev || s.dice === null) return p;
      const value = rowScore(action.row, s.dice);
      const next = pickRow(s, action.row);
      return step(p, next, { holdShown: false, lastAi: { row: action.row, value } });
    }
  }
}

/**
 * The AI's own randomness (easy's mistakes) comes from the seed, the AI's turn and the roll, never
 * from the dice generator, so it does not shift the dice sequence and a resumed game plays the same.
 */
function aiRng(s: PlayState) {
  const k = filledCount(s.sheets.ai) * 4 + s.rollsLeft + 1;
  return makeRng((s.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0);
}

/** The AI's next visible action for this position (null when it is not the AI's turn). */
export function aiStep(p: Play): PlayAction | null {
  const s = p.state;
  if (isOver(p) || s.turn !== 'ai' || !isVsAI(s.mode)) return null;
  const { rev } = p;
  if (s.dice === null) return { type: 'aiRoll', rev };
  const pick = (): PlayAction => ({ type: 'aiPick', row: chooseRow(s.dice!, s.sheets.ai, s.mode as DuelDifficulty, aiRng(s)), rev });
  if (s.rollsLeft === 0) return pick();
  if (!p.holdShown) {
    const held = chooseHold(s.dice, s.rollsLeft as 1 | 2, s.sheets.ai, s.mode, aiRng(s));
    return { type: 'aiHold', held, rev };
  }
  return s.held.every(Boolean) ? pick() : { type: 'aiRoll', rev };
}
