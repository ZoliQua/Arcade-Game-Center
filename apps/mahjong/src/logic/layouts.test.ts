import { describe, expect, it } from 'vitest';
import { LAYOUTS, layoutById } from './layouts';

const ids = ['turtle', 'pyramid', 'fortress', 'bridge', 'cross'];

describe('LAYOUTS', () => {
  it('lists all five ids in order', () => {
    expect(LAYOUTS.map((l) => l.id)).toEqual(ids);
    for (const id of ids) expect(layoutById(id as 'turtle').id).toBe(id);
  });

  it('has the intended sizes', () => {
    const n = Object.fromEntries(LAYOUTS.map((l) => [l.id, l.slots.length]));
    expect(n.turtle).toBe(144);
    expect(n.pyramid).toBe(144);
    expect(n.fortress).toBeGreaterThanOrEqual(100);
    expect(n.bridge).toBeLessThanOrEqual(72);
    expect(n.cross).toBeLessThanOrEqual(72);
  });

  for (const l of LAYOUTS) {
    describe(l.id, () => {
      it('has an even slot count and a par scaled to its size', () => {
        expect(l.slots.length % 2).toBe(0);
        expect(l.par).toBe(Math.round(l.slots.length * 2.5));
      });
      it('has no two overlapping slots on the same layer and no negative coordinates', () => {
        for (let i = 0; i < l.slots.length; i++) {
          const a = l.slots[i]!;
          expect(a.x).toBeGreaterThanOrEqual(0);
          expect(a.y).toBeGreaterThanOrEqual(0);
          for (let j = i + 1; j < l.slots.length; j++) {
            const b = l.slots[j]!;
            const overlap = a.z === b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
            expect(overlap, `${l.id} slots ${i} and ${j}`).toBe(false);
          }
        }
      });
    });
  }

  it('keeps bridge and cross at most 10 tiles wide', () => {
    for (const id of ['bridge', 'cross'] as const) {
      const width = Math.max(...layoutById(id).slots.map((s) => s.x + 2));
      expect(width).toBeLessThanOrEqual(20);
    }
  });
});
