export const HISTORY_CAP = 200;

/** 0 empty, 1 filled, 2 cross. */
export type Mark = 0 | 1 | 2;
export type Tool = 'fill' | 'cross';

export type PlayState = {
  pictureId: string;
  marks: Mark[];
  mistakeCheck: boolean;
  mistakes: number;
  hints: number;
  /** In-memory undo steps (earlier `marks`), oldest first. Mistakes and hints are never refunded. */
  history: Mark[][];
  solved: boolean;
};

export type PlayAction =
  | { type: 'stroke'; cells: readonly number[]; tool: Tool; solution: readonly number[] }
  | { type: 'undo' }
  | { type: 'hint'; solution: readonly number[] }
  | { type: 'setMistakeCheck'; on: boolean }
  /**
   * Turns the check on during a live run and charges a mistake for every wrong filled cell already on
   * the board, so a run cannot be cleaned up for free. Switching off charges nothing; switching on
   * again charges the cells that are still wrong again.
   */
  | { type: 'checkOn'; solution: readonly number[] }
  | { type: 'load'; state: PlayState };

export function initPlay(pictureId: string, cellCount: number, mistakeCheck: boolean): PlayState {
  return { pictureId, marks: new Array<Mark>(cellCount).fill(0), mistakeCheck, mistakes: 0, hints: 0, history: [], solved: false };
}

export const hasProgress = (s: PlayState): boolean => s.marks.some((m) => m !== 0);

const TOOL_MARK: Record<Tool, Mark> = { fill: 1, cross: 2 };

/**
 * The marks after a stroke. The first cell decides for the whole stroke: if it already holds the tool's
 * mark the stroke clears (only cells holding that mark); otherwise it sets the mark on every cell,
 * replacing the other mark.
 */
export function strokeMarks(marks: readonly Mark[], cells: readonly number[], tool: Tool): Mark[] {
  const next = [...marks];
  if (cells.length === 0) return next;
  const mark = TOOL_MARK[tool];
  const clearing = marks[cells[0]] === mark;
  for (const c of cells) {
    if (c < 0 || c >= next.length) continue;
    if (clearing) {
      if (next[c] === mark) next[c] = 0;
    } else next[c] = mark;
  }
  return next;
}

const remember = (s: PlayState): Mark[][] => {
  const history = [...s.history, s.marks];
  return history.length > HISTORY_CAP ? history.slice(history.length - HISTORY_CAP) : history;
};

/** Solved when the filled cells are exactly the picture's; crosses are ignored. */
export const isSolvedMarks = (marks: readonly Mark[], solution: readonly number[]): boolean =>
  marks.length === solution.length && marks.every((m, i) => (m === 1) === (solution[i] === 1));

/** Filled cells that are empty in the solution (shown marked while the check is on). */
export const wrongCells = (marks: readonly Mark[], solution: readonly number[]): number[] =>
  marks.flatMap((m, i) => (m === 1 && solution[i] !== 1 ? [i] : []));

export function playReducer(s: PlayState, a: PlayAction): PlayState {
  switch (a.type) {
    case 'load':
      return a.state;
    case 'setMistakeCheck':
      return s.mistakeCheck === a.on ? s : { ...s, mistakeCheck: a.on };
    case 'checkOn':
      return s.mistakeCheck ? s : { ...s, mistakeCheck: true, mistakes: s.mistakes + wrongCells(s.marks, a.solution).length };
    case 'undo': {
      if (s.solved || s.history.length === 0) return s;
      return { ...s, marks: s.history[s.history.length - 1], history: s.history.slice(0, -1) };
    }
    case 'stroke': {
      if (s.solved || a.cells.length === 0) return s;
      const marks = strokeMarks(s.marks, a.cells, a.tool);
      if (marks.every((m, i) => m === s.marks[i])) return s;
      // A wrong fill is a cell that newly became filled but is empty in the picture. Crosses never count.
      const newWrong = s.mistakeCheck ? marks.filter((m, i) => m === 1 && s.marks[i] !== 1 && a.solution[i] !== 1).length : 0;
      return { ...s, marks, history: remember(s), mistakes: s.mistakes + newWrong, solved: isSolvedMarks(marks, a.solution) };
    }
    case 'hint': {
      if (s.solved) return s;
      const marks = [...s.marks];
      const wrong = s.marks.findIndex((m, i) => m === 1 && a.solution[i] !== 1);
      if (wrong >= 0) marks[wrong] = 2;
      else {
        const open = s.marks.findIndex((m, i) => m !== 1 && a.solution[i] === 1);
        if (open < 0) return s;
        marks[open] = 1;
      }
      return { ...s, marks, history: remember(s), hints: s.hints + 1, solved: isSolvedMarks(marks, a.solution) };
    }
  }
}
