import { describe, expect, it } from 'vitest';
import { FULL_SET, faceId, matches, type Face } from './tiles';

describe('FULL_SET', () => {
  it('has 144 faces: 34 kinds x 4 plus 4 flowers and 4 seasons', () => {
    expect(FULL_SET).toHaveLength(144);
    const counts = new Map<string, number>();
    for (const f of FULL_SET) counts.set(faceId(f), (counts.get(faceId(f)) ?? 0) + 1);
    const flowers = FULL_SET.filter((f) => f.kind === 'flower' || f.kind === 'season');
    expect(flowers).toHaveLength(8);
    const regular = [...counts].filter(([id]) => !id.startsWith('flower') && !id.startsWith('season'));
    expect(regular).toHaveLength(34);
    for (const [, n] of regular) expect(n).toBe(4);
  });

  it('gives every flower and season its own unique faceId', () => {
    const ids = FULL_SET.filter((f) => f.kind === 'flower' || f.kind === 'season').map(faceId);
    expect(new Set(ids).size).toBe(8);
  });
});

describe('matches', () => {
  const flower = (n: 1 | 2 | 3 | 4): Face => ({ kind: 'flower', n });
  const season = (n: 1 | 2 | 3 | 4): Face => ({ kind: 'season', n });
  it('matches identical suit tiles only', () => {
    const a: Face = { kind: 'suit', suit: 'bars', rank: 3 };
    expect(matches(a, { ...a })).toBe(true);
    expect(matches(a, { kind: 'suit', suit: 'bars', rank: 4 })).toBe(false);
    expect(matches(a, { kind: 'suit', suit: 'stars', rank: 3 })).toBe(false);
  });
  it('matches any flower with any flower and any season with any season', () => {
    expect(matches(flower(1), flower(4))).toBe(true);
    expect(matches(season(2), season(3))).toBe(true);
    expect(matches(flower(1), season(1))).toBe(false);
  });
  it('matches winds and dragons by identity', () => {
    expect(matches({ kind: 'wind', dir: 'N' }, { kind: 'wind', dir: 'N' })).toBe(true);
    expect(matches({ kind: 'wind', dir: 'N' }, { kind: 'wind', dir: 'E' })).toBe(false);
    expect(matches({ kind: 'dragon', which: 'sun' }, { kind: 'dragon', which: 'moon' })).toBe(false);
  });
});
