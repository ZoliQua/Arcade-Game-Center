import { describe, expect, it } from 'vitest';
import { newPlay, select, hint } from './play';
import { isMahjongSession, toSession } from './session';

const played = () => {
  let s = newPlay('cross', 3);
  const [a, b] = hint(s)!;
  s = select(select(s, a), b);
  const [c] = hint(s)!;
  return { ...s, selected: c, hints: 1, shuffles: 0 };
};

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('mahjong session', () => {
  it('drops the history and the selection', () => {
    const s = played();
    expect(s.history.length).toBe(1);
    const saved = toSession(s, 42);
    expect(saved.v).toBe(1);
    expect(saved.seconds).toBe(42);
    expect(saved.play).not.toHaveProperty('history');
    expect(saved.play).not.toHaveProperty('selected');
    expect(saved.play.removed).toEqual(s.removed);
    expect(saved.play.tiles).toEqual(s.tiles);
  });

  it('survives a JSON round trip', () => {
    const saved = JSON.parse(JSON.stringify(toSession(played(), 10)));
    expect(isMahjongSession(saved)).toBe(true);
  });

  it('rejects other shapes', () => {
    const ok = JSON.parse(JSON.stringify(toSession(played(), 10)));
    type Loose = { v: number; seconds: number; play: Record<string, any> };
    const bad = (mutate: (s: Loose) => void) => {
      const c = JSON.parse(JSON.stringify(ok));
      mutate(c);
      return isMahjongSession(c);
    };
    expect(isMahjongSession(null)).toBe(false);
    expect(isMahjongSession({})).toBe(false);
    expect(bad((s) => (s.v = 2))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.play.layoutId = 'nope'))).toBe(false);
    expect(bad((s) => s.play.tiles.pop())).toBe(false);
    expect(bad((s) => (s.play.removed = [0]))).toBe(false); // odd count
    expect(bad((s) => (s.play.removed = [0, 0]))).toBe(false);
    expect(bad((s) => (s.play.removed = [0, 9999]))).toBe(false);
    expect(bad((s) => (s.play.pairs = 5))).toBe(false);
    expect(bad((s) => (s.play.hints = -1))).toBe(false);
    expect(bad((s) => (s.play.tiles[0].face = { kind: 'wind', dir: 'Q' }))).toBe(false);
    expect(bad((s) => (s.play.tiles[1].slot.x = 0.5))).toBe(false);
    expect(bad((s) => (s.play.tiles[1].id = 0))).toBe(false);
    // Ids must equal their index (the UI looks tiles up as tiles[id]): a swapped pair is rejected.
    expect(
      bad((s) => {
        const [a, b] = [s.play.tiles[0], s.play.tiles[1]];
        s.play.tiles[0] = b;
        s.play.tiles[1] = a;
      }),
    ).toBe(false);
    expect(bad(() => undefined)).toBe(true);
  });
});
