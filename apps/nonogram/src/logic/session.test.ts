import { describe, expect, it } from 'vitest';
import { FILLED, SOLUTION } from '../test/fixture';
import { initPlay, playReducer } from './play';
import { fromSession, isNonogramSession, toSession } from './session';

const played = () => playReducer(initPlay('heart', 100, true), { type: 'stroke', cells: [FILLED[0], FILLED[1]], tool: 'fill', solution: SOLUTION });

describe('nonogram session', () => {
  it('round-trips marks without the history', () => {
    const s = played();
    const saved = JSON.parse(JSON.stringify(toSession(s, 77)));
    expect(isNonogramSession(saved)).toBe(true);
    expect(saved.play.history).toBeUndefined();
    expect(fromSession(saved)).toEqual({ ...s, history: [] });
    expect(saved.seconds).toBe(77);
  });
  it('rejects broken saves', () => {
    const ok = JSON.parse(JSON.stringify(toSession(played(), 5)));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bad = (mutate: (s: any) => void) => {
      const copy = JSON.parse(JSON.stringify(ok));
      mutate(copy);
      return isNonogramSession(copy);
    };
    expect(bad(() => {})).toBe(true);
    expect(bad((s) => (s.v = 2))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.play.pictureId = 'nope'))).toBe(false);
    expect(bad((s) => s.play.marks.pop())).toBe(false);
    expect(bad((s) => (s.play.marks[3] = 3))).toBe(false);
    expect(bad((s) => (s.play.hints = -1))).toBe(false);
    expect(bad((s) => (s.play.mistakeCheck = 'y'))).toBe(false);
    expect(isNonogramSession(null)).toBe(false);
  });
});
