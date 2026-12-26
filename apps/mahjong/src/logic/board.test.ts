import { describe, expect, it } from 'vitest';
import { isFree } from './board';
import type { Tile } from './board';

const face = { kind: 'wind', dir: 'N' } as const;
const t = (id: number, x: number, y: number, z = 0): Tile => ({ id, slot: { x, y, z }, face });

describe('isFree', () => {
  it('a lone tile is free', () => {
    const a = t(0, 0, 0);
    expect(isFree([a], a)).toBe(true);
  });
  it('a tile with another directly on top is blocked', () => {
    const a = t(0, 0, 0);
    expect(isFree([a, t(1, 0, 0, 1)], a)).toBe(false);
  });
  it('a half-offset tile above also blocks', () => {
    const a = t(0, 0, 0);
    expect(isFree([a, t(1, 1, 1, 1)], a)).toBe(false);
  });
  it('a tile two columns away above does not block', () => {
    const a = t(0, 0, 0);
    expect(isFree([a, t(1, 2, 0, 1)], a)).toBe(true);
  });
  it('a tile blocked on the left only is free', () => {
    const a = t(0, 2, 0);
    expect(isFree([a, t(1, 0, 0)], a)).toBe(true);
  });
  it('a tile blocked on the right only is free', () => {
    const a = t(0, 0, 0);
    expect(isFree([a, t(1, 2, 0)], a)).toBe(true);
  });
  it('a tile blocked on both sides is not free', () => {
    const a = t(0, 2, 0);
    expect(isFree([a, t(1, 0, 0), t(2, 4, 0)], a)).toBe(false);
  });
  it('half-row-offset neighbours still block a side', () => {
    const a = t(0, 2, 2);
    expect(isFree([a, t(1, 0, 1), t(2, 4, 3)], a)).toBe(false);
  });
  it('neighbours a full tile away in y do not block', () => {
    const a = t(0, 2, 2);
    expect(isFree([a, t(1, 0, 0), t(2, 4, 4)], a)).toBe(true);
  });
  it('neighbours on other layers do not block sideways', () => {
    const a = t(0, 2, 0, 1);
    expect(isFree([a, t(1, 0, 0), t(2, 4, 0)], a)).toBe(true);
  });
});
