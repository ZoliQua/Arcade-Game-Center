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
    expect(bad((s) => (s.play.difficulty = 'insane'))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.play.solution[2] = 0))).toBe(false);
    expect(bad((s) => delete s.seed)).toBe(false);
    expect(isSudokuSession(null)).toBe(false);
  });
});
