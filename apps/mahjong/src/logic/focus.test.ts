import { describe, expect, it } from 'vitest';
import type { Tile } from './board';
import { moveFocus, nearestTile } from './focus';

const t = (id: number, x: number, y: number, z = 0): Tile => ({ id, slot: { x, y, z }, face: { kind: 'wind', dir: 'N' } });

// Three free tiles in a row and one below the middle one.
const free = [t(0, 0, 0), t(1, 4, 0), t(2, 8, 0), t(3, 4, 6)];

describe('moveFocus', () => {
  it('moves to the nearest free tile in the pressed direction', () => {
    expect(moveFocus(free, 0, 'right')).toBe(1);
    expect(moveFocus(free, 1, 'right')).toBe(2);
    expect(moveFocus(free, 2, 'left')).toBe(1);
    expect(moveFocus(free, 1, 'down')).toBe(3);
    expect(moveFocus(free, 3, 'up')).toBe(1);
  });

  it('stays where it is when nothing lies that way', () => {
    expect(moveFocus(free, 0, 'left')).toBe(0);
    expect(moveFocus(free, 0, 'up')).toBe(0);
    expect(moveFocus(free, 3, 'down')).toBe(3);
  });

  it('prefers the tile in line over one far to the side', () => {
    const rows = [t(0, 0, 0), t(1, 4, 0), t(2, 4, 8)];
    expect(moveFocus(rows, 0, 'right')).toBe(1);
  });

  it('an unknown start id keeps it', () => {
    expect(moveFocus(free, 99, 'right')).toBe(99);
  });
});

describe('nearestTile', () => {
  it('picks the free tile closest to a slot', () => {
    expect(nearestTile(free, { x: 7, y: 1, z: 0 })).toBe(2);
    expect(nearestTile(free, { x: 4, y: 5, z: 3 })).toBe(3);
  });

  it('is null when no tile is free', () => {
    expect(nearestTile([], { x: 0, y: 0, z: 0 })).toBeNull();
  });
});
