import { PEERS, isSolvedGrid, type Difficulty, type Grid } from './grid';

export const HISTORY_CAP = 200;

/** Pencil notes: one bit per digit (digit d is bit d − 1), 9 bits per cell. */
export const noteBit = (digit: number): number => 1 << (digit - 1);

export type PlayState = {
  puzzle: Grid;
  solution: Grid;
  /** The grid as shown: givens plus entered digits. */
  values: Grid;
  notes: number[];
  difficulty: Difficulty;
  mistakeCheck: boolean;
  mistakes: number;
  hints: number;
  /** In-memory undo steps, oldest first (each holds an empty `history`). */
  history: PlayState[];
  solved: boolean;
};

export type PlayAction =
  | { type: 'enter'; cell: number; digit: number }
  | { type: 'toggleNote'; cell: number; digit: number }
  | { type: 'erase'; cell: number }
  | { type: 'undo' }
  | { type: 'hint'; cell: number | null }
  | { type: 'setMistakeCheck'; on: boolean }
  /**
   * Turns the check on during a live run and charges a mistake for every wrong digit already on the
   * grid, so a run cannot be cleaned up for free. Switching off charges nothing; switching on again
   * charges the cells that are still wrong again.
   */
  | { type: 'checkOn' }
  | { type: 'load'; state: PlayState };

export function initPlay(puzzle: Grid, solution: Grid, difficulty: Difficulty, mistakeCheck: boolean): PlayState {
  return {
    puzzle,
    solution,
    values: [...puzzle],
    notes: new Array(81).fill(0),
    difficulty,
    mistakeCheck,
    mistakes: 0,
    hints: 0,
    history: [],
    solved: false,
  };
}

const validCell = (cell: number) => Number.isInteger(cell) && cell >= 0 && cell < 81;
const validDigit = (digit: number) => Number.isInteger(digit) && digit >= 1 && digit <= 9;

/** Records the state as an undo step (values and notes are never mutated, so sharing is safe). */
function remember(s: PlayState): PlayState[] {
  const step: PlayState = { ...s, history: [] };
  const history = [...s.history, step];
  return history.length > HISTORY_CAP ? history.slice(history.length - HISTORY_CAP) : history;
}

/** Puts a digit in a cell, clears its notes and the digit from the notes of its peers. */
function place(s: PlayState, cell: number, digit: number, mistake: boolean, hint: boolean): PlayState {
  const values = [...s.values];
  values[cell] = digit;
  const notes = [...s.notes];
  notes[cell] = 0;
  for (const p of PEERS[cell]) notes[p] &= ~noteBit(digit);
  return {
    ...s,
    history: remember(s),
    values,
    notes,
    mistakes: s.mistakes + (mistake ? 1 : 0),
    hints: s.hints + (hint ? 1 : 0),
    solved: isSolvedGrid(values),
  };
}

function hintTarget(s: PlayState, selected: number | null): number {
  const fixable = (c: number) => s.puzzle[c] === 0 && s.values[c] !== s.solution[c];
  if (selected !== null && validCell(selected) && fixable(selected)) return selected;
  const empty = s.values.findIndex((v, c) => v === 0 && fixable(c));
  return empty >= 0 ? empty : s.values.findIndex((_, c) => fixable(c));
}

export function playReducer(s: PlayState, action: PlayAction): PlayState {
  if (action.type === 'load') return action.state;
  if (action.type === 'setMistakeCheck') return action.on === s.mistakeCheck ? s : { ...s, mistakeCheck: action.on };
  if (action.type === 'checkOn') return s.mistakeCheck ? s : { ...s, mistakeCheck: true, mistakes: s.mistakes + wrongCells(s).length };
  if (s.solved) return s;

  switch (action.type) {
    case 'enter': {
      const { cell, digit } = action;
      if (!validCell(cell) || !validDigit(digit) || s.puzzle[cell] !== 0 || s.values[cell] === digit) return s;
      return place(s, cell, digit, s.mistakeCheck && digit !== s.solution[cell], false);
    }
    case 'toggleNote': {
      const { cell, digit } = action;
      if (!validCell(cell) || !validDigit(digit) || s.values[cell] !== 0) return s;
      const notes = [...s.notes];
      notes[cell] ^= noteBit(digit);
      return { ...s, history: remember(s), notes };
    }
    case 'erase': {
      const { cell } = action;
      if (!validCell(cell) || s.puzzle[cell] !== 0) return s;
      if (s.values[cell] === 0 && s.notes[cell] === 0) return s;
      const values = [...s.values];
      const notes = [...s.notes];
      // A digit goes first; a second erase clears the pencil marks.
      if (values[cell] !== 0) values[cell] = 0;
      else notes[cell] = 0;
      return { ...s, history: remember(s), values, notes };
    }
    case 'undo': {
      const step = s.history[s.history.length - 1];
      if (!step) return s;
      // Values and notes go back exactly; mistakes and hints stay counted.
      return { ...s, values: step.values, notes: step.notes, solved: step.solved, history: s.history.slice(0, -1) };
    }
    case 'hint': {
      const cell = hintTarget(s, action.cell);
      if (cell < 0) return s;
      return place(s, cell, s.solution[cell], false, true);
    }
  }
}

/** Entered digits that differ from the solution. */
export function wrongCells(s: PlayState): number[] {
  const out: number[] = [];
  s.values.forEach((v, c) => {
    if (v !== 0 && s.puzzle[c] === 0 && v !== s.solution[c]) out.push(c);
  });
  return out;
}

/** True once the player has changed anything (digits, notes, hints or mistakes). */
export function hasProgress(s: PlayState): boolean {
  return s.mistakes > 0 || s.hints > 0 || s.values.some((v, c) => v !== s.puzzle[c]) || s.notes.some((n) => n !== 0);
}

export const countDigit = (grid: Grid, digit: number): number => grid.reduce((n, v) => n + (v === digit ? 1 : 0), 0);

/** Copies of `digit` in their right place (givens and entries that match the solution): nine means it is used up. */
export const countPlaced = (s: Pick<PlayState, 'values' | 'solution'>, digit: number): number =>
  s.values.reduce((n, v, c) => n + (v === digit && s.solution[c] === digit ? 1 : 0), 0);
