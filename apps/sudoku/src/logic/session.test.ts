import { describe, expect, it } from 'vitest';
import { PUZZLE, SOLUTION } from '../test/fixture';
import { initPlay, playReducer } from './play';
import { fromSession, isSudokuSession, toSession } from './session';

const played = () => {
  let s = initPlay(PUZZLE, SOLUTION, 'easy', true);
  s = playReducer(s, { type: 'toggleNote', cell: 3, digit: 6 });
  return playReducer(s, { type: 'enter', cell: 2, digit: 4 });
};

describe('sudoku session', () => {
  it('round-trips values and notes, without the history', () => {
    const s = played();
    const saved = JSON.parse(JSON.stringify(toSession(77, s, 125)));
    expect(isSudokuSession(saved)).toBe(true);
    expect(saved.play.history).toBeUndefined();
    const back = fromSession(saved);
    expect(back).toEqual({ ...s, history: [] });
    expect(saved.seed).toBe(77);
  });

  it('keeps an in-progress save whose wrong digit clashes with a given (check off)', () => {
    let s = initPlay(PUZZLE, SOLUTION, 'easy', false);
    // Cell 2 shares row 0 with the given 5 in cell 0: a clash, as play allows.
    s = playReducer(s, { type: 'enter', cell: 2, digit: 5 });
    expect(s.values[2]).toBe(5);
    const saved = JSON.parse(JSON.stringify(toSession(9, s, 42)));
    expect(isSudokuSession(saved)).toBe(true);
    expect(fromSession(saved)).toEqual({ ...s, history: [] });
  });

  it('round-trips a save holding two clashing entered digits', () => {
    let s = initPlay(PUZZLE, SOLUTION, 'easy', false);
    s = playReducer(s, { type: 'enter', cell: 2, digit: 1 });
    s = playReducer(s, { type: 'enter', cell: 3, digit: 1 });
    const saved = JSON.parse(JSON.stringify(toSession(3, s, 7)));
    expect(isSudokuSession(saved)).toBe(true);
    expect(fromSession(saved).values).toEqual(s.values);
  });

  it('rejects broken saves', () => {
    const ok = JSON.parse(JSON.stringify(toSession(1, played(), 5)));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bad = (mutate: (s: any) => void) => {
      const copy = JSON.parse(JSON.stringify(ok));
      mutate(copy);
      return isSudokuSession(copy);
    };
    expect(bad(() => {})).toBe(true);
    expect(bad((s) => (s.play.values[0] = 1))).toBe(false); // a given was overwritten
    expect(bad((s) => (s.play.notes[5] = 600))).toBe(false);
    expect(bad((s) => (s.play.values[2] = 10))).toBe(false);
    expect(bad((s) => (s.play.values[2] = 1.5))).toBe(false);
    expect(bad((s) => s.play.values.pop())).toBe(false);
    expect(bad((s) => (s.play.difficulty = 'insane'))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.play.solution[2] = 0))).toBe(false);
    expect(bad((s) => delete s.seed)).toBe(false);
    expect(isSudokuSession(null)).toBe(false);
  });
});
