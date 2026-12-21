import { describe, expect, it } from 'vitest';
import { EMPTY_CELLS, PUZZLE, SOLUTION } from '../test/fixture';
import { BOXES, COLS, ROWS, boxOf, colOf, rowOf } from './grid';
import { HISTORY_CAP, countDigit, countPlaced, hasProgress, initPlay, noteBit, playReducer, wrongCells, type PlayAction, type PlayState } from './play';

const run = (s: PlayState, ...actions: PlayAction[]) => actions.reduce(playReducer, s);
const fresh = (check = false) => initPlay(PUZZLE, SOLUTION, 'easy', check);
const [A, B] = EMPTY_CELLS; // 2 and 3: same row, same box
const wrongDigit = (cell: number) => (SOLUTION[cell] % 9) + 1;
const has = (mask: number, d: number) => (mask & noteBit(d)) !== 0;

describe('initPlay', () => {
  it('starts from the givens with no notes and no history', () => {
    const s = fresh();
    expect(s.values).toEqual(PUZZLE);
    expect(s.notes).toEqual(new Array(81).fill(0));
    expect(s.history).toEqual([]);
    expect(s).toMatchObject({ mistakes: 0, hints: 0, solved: false, mistakeCheck: false, difficulty: 'easy' });
    expect(hasProgress(s)).toBe(false);
  });
});

describe('enter', () => {
  it('fills an empty cell, clears its notes and leaves givens alone', () => {
    let s = run(fresh(), { type: 'toggleNote', cell: A, digit: 1 }, { type: 'enter', cell: A, digit: SOLUTION[A] });
    expect(s.values[A]).toBe(SOLUTION[A]);
    expect(s.notes[A]).toBe(0);
    const before = s;
    s = run(s, { type: 'enter', cell: 0, digit: 9 });
    expect(s).toBe(before);
    expect(hasProgress(s)).toBe(true);
  });

  it('counts a wrong digit as a mistake only while the check is on', () => {
    expect(run(fresh(false), { type: 'enter', cell: A, digit: wrongDigit(A) }).mistakes).toBe(0);
    const on = run(fresh(true), { type: 'enter', cell: A, digit: wrongDigit(A) });
    expect(on.mistakes).toBe(1);
    expect(wrongCells(on)).toEqual([A]);
    expect(run(on, { type: 'enter', cell: B, digit: SOLUTION[B] }).mistakes).toBe(1);
  });

  it('entering the digit already in the cell changes nothing', () => {
    const s = run(fresh(true), { type: 'enter', cell: A, digit: wrongDigit(A) });
    expect(run(s, { type: 'enter', cell: A, digit: wrongDigit(A) })).toBe(s);
  });

  it('removes the digit from notes in its row, column and box', () => {
    const d = SOLUTION[A];
    const peers = EMPTY_CELLS.filter((c) => c !== A && (rowOf(c) === rowOf(A) || colOf(c) === colOf(A) || boxOf(c) === boxOf(A)));
    const others = EMPTY_CELLS.filter((c) => c !== A && !peers.includes(c));
    expect(peers.length).toBeGreaterThan(3);
    expect(others.length).toBeGreaterThan(0);
    let s = fresh();
    for (const c of [...peers, ...others]) s = run(s, { type: 'toggleNote', cell: c, digit: d }, { type: 'toggleNote', cell: c, digit: d === 9 ? 1 : 9 });
    s = run(s, { type: 'enter', cell: A, digit: d });
    for (const c of peers) {
      expect(has(s.notes[c], d)).toBe(false);
      expect(has(s.notes[c], d === 9 ? 1 : 9)).toBe(true);
    }
    for (const c of others) expect(has(s.notes[c], d)).toBe(true);
  });

  it('sets solved when the last cell is right, and then ignores input', () => {
    let s = fresh();
    for (const c of EMPTY_CELLS) s = run(s, { type: 'enter', cell: c, digit: SOLUTION[c] });
    expect(s.solved).toBe(true);
    expect(run(s, { type: 'erase', cell: A })).toBe(s);
    expect(run(s, { type: 'undo' })).toBe(s);
  });
});

describe('toggleNote', () => {
  it('toggles a pencil digit on an empty cell only', () => {
    let s = run(fresh(), { type: 'toggleNote', cell: A, digit: 4 }, { type: 'toggleNote', cell: A, digit: 7 });
    expect(s.notes[A]).toBe(noteBit(4) | noteBit(7));
    s = run(s, { type: 'toggleNote', cell: A, digit: 4 });
    expect(s.notes[A]).toBe(noteBit(7));
    const given = run(s, { type: 'toggleNote', cell: 0, digit: 1 });
    expect(given).toBe(s);
    const filled = run(s, { type: 'enter', cell: A, digit: 4 });
    expect(run(filled, { type: 'toggleNote', cell: A, digit: 2 })).toBe(filled);
  });
});

describe('erase', () => {
  it('clears a digit, then the notes of an empty cell; givens stay', () => {
    let s = run(fresh(), { type: 'enter', cell: A, digit: 4 });
    s = run(s, { type: 'erase', cell: A });
    expect(s.values[A]).toBe(0);
    s = run(s, { type: 'toggleNote', cell: A, digit: 2 }, { type: 'erase', cell: A });
    expect(s.notes[A]).toBe(0);
    expect(run(s, { type: 'erase', cell: 0 })).toBe(s);
  });
});

describe('undo', () => {
  it('Review Focus: enter, undo, then a note in the same cell gives back exactly the prior notes', () => {
    let s = run(fresh(), { type: 'toggleNote', cell: A, digit: 3 }, { type: 'toggleNote', cell: A, digit: 8 });
    const notesBefore = s.notes;
    s = run(s, { type: 'enter', cell: A, digit: 3 }, { type: 'undo' });
    expect(s.values[A]).toBe(0);
    expect(s.notes).toEqual(notesBefore);
    s = run(s, { type: 'toggleNote', cell: A, digit: 5 });
    expect(s.notes[A]).toBe(noteBit(3) | noteBit(5) | noteBit(8));
    s = run(s, { type: 'undo' });
    expect(s.notes).toEqual(notesBefore);
  });

  it('Review Focus: notes auto-removed from row, column and box come back', () => {
    const d = SOLUTION[A];
    let s = fresh();
    const targets = [B, EMPTY_CELLS.find((c) => colOf(c) === colOf(A) && c !== A)!, EMPTY_CELLS.find((c) => boxOf(c) === boxOf(A) && c !== A && rowOf(c) !== rowOf(A) && colOf(c) !== colOf(A))!];
    for (const c of targets) s = run(s, { type: 'toggleNote', cell: c, digit: d });
    const notesBefore = s.notes;
    s = run(s, { type: 'enter', cell: A, digit: d });
    for (const c of targets) expect(s.notes[c]).toBe(0);
    s = run(s, { type: 'undo' });
    expect(s.notes).toEqual(notesBefore);
    expect(s.values).toEqual(PUZZLE);
  });

  it('keeps mistakes and hints: undoing a mistake does not refund it', () => {
    let s = run(fresh(true), { type: 'enter', cell: A, digit: wrongDigit(A) }, { type: 'hint', cell: B }, { type: 'undo' }, { type: 'undo' });
    expect(s.values).toEqual(PUZZLE);
    expect(s).toMatchObject({ mistakes: 1, hints: 1 });
    s = run(s, { type: 'undo' });
    expect(s.values).toEqual(PUZZLE);
  });

  it('caps the history at 200 steps', () => {
    let s = fresh();
    for (let i = 0; i < HISTORY_CAP + 30; i++) s = run(s, { type: 'toggleNote', cell: A, digit: (i % 9) + 1 });
    expect(s.history.length).toBe(HISTORY_CAP);
  });
});

describe('hint', () => {
  it('fills the selected empty cell with the solution and counts', () => {
    const s = run(fresh(true), { type: 'hint', cell: B });
    expect(s.values[B]).toBe(SOLUTION[B]);
    expect(s.hints).toBe(1);
    expect(s.mistakes).toBe(0);
  });

  it('with no usable selection fills the first empty cell; it also repairs a wrong digit', () => {
    let s = run(fresh(), { type: 'hint', cell: null });
    expect(s.values[EMPTY_CELLS[0]]).toBe(SOLUTION[EMPTY_CELLS[0]]);
    s = run(s, { type: 'hint', cell: 0 });
    expect(s.values[EMPTY_CELLS[1]]).toBe(SOLUTION[EMPTY_CELLS[1]]);
    expect(s.hints).toBe(2);
    s = run(s, { type: 'enter', cell: B, digit: 9 }, { type: 'enter', cell: B, digit: wrongDigit(B) }, { type: 'hint', cell: B });
    expect(s.values[B]).toBe(SOLUTION[B]);
  });

  it('removes the digit from peer notes and can finish the puzzle', () => {
    let s = fresh();
    for (let i = 0; i < EMPTY_CELLS.length; i++) s = run(s, { type: 'hint', cell: null });
    expect(s.solved).toBe(true);
    expect(s.hints).toBe(EMPTY_CELLS.length);
    expect(run(s, { type: 'hint', cell: null })).toBe(s);
  });
});

describe('setMistakeCheck and helpers', () => {
  it('toggles the flag without an undo step', () => {
    const s = run(fresh(), { type: 'setMistakeCheck', on: true });
    expect(s.mistakeCheck).toBe(true);
    expect(s.history).toEqual([]);
  });

  it('checkOn charges each wrong entered digit as a mistake and turns the check on', () => {
    let s = fresh();
    const [a, b, c] = EMPTY_CELLS;
    s = run(s, { type: 'enter', cell: a, digit: (SOLUTION[a] % 9) + 1 });
    s = run(s, { type: 'enter', cell: b, digit: (SOLUTION[b] % 9) + 1 });
    s = run(s, { type: 'enter', cell: c, digit: SOLUTION[c] });
    expect(s.mistakes).toBe(0);
    const on = run(s, { type: 'checkOn' });
    expect(on.mistakeCheck).toBe(true);
    expect(on.mistakes).toBe(2);
    expect(on.values).toBe(s.values);
    expect(on.history).toBe(s.history);
    // Already on: nothing more is charged.
    expect(run(on, { type: 'checkOn' })).toBe(on);
    // Off charges nothing; on again charges the still-wrong cells again.
    const off = run(on, { type: 'setMistakeCheck', on: false });
    expect(off.mistakes).toBe(2);
    expect(run(off, { type: 'checkOn' }).mistakes).toBe(4);
  });

  it('countDigit counts givens and entries; units cover the grid', () => {
    expect(countDigit(PUZZLE, 5)).toBe(PUZZLE.filter((v) => v === 5).length);
    expect(ROWS.length + COLS.length + BOXES.length).toBe(27);
  });

  it('countPlaced counts only the copies that match the solution', () => {
    const s = initPlay(PUZZLE, SOLUTION, 'easy', false);
    const empty = PUZZLE.findIndex((v) => v === 0);
    const d = SOLUTION[empty];
    const wrongHere = PUZZLE.findIndex((v, c) => v === 0 && SOLUTION[c] !== d);
    const givens = PUZZLE.filter((v) => v === d).length;
    const once = playReducer(s, { type: 'enter', cell: wrongHere, digit: d });
    expect(countDigit(once.values, d)).toBe(givens + 1);
    expect(countPlaced(once, d)).toBe(givens);
    expect(countPlaced(playReducer(once, { type: 'enter', cell: empty, digit: d }), d)).toBe(givens + 1);
  });
});
