import type { Slot } from './board';

export type LayoutId = 'turtle' | 'pyramid' | 'fortress' | 'bridge' | 'cross';
export type Layout = { id: LayoutId; slots: Slot[]; par: number /* seconds */ };

/** Slots of a w x h block of whole tiles whose top-left tile starts at (x0, y0) in half-tile units. */
function block(x0: number, y0: number, w: number, h: number, z: number): Slot[] {
  const out: Slot[] = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out.push({ x: x0 + 2 * c, y: y0 + 2 * r, z });
  return out;
}

/** One row of `n` tiles starting at x0. */
const row = (x0: number, y: number, n: number, z: number): Slot[] => block(x0, y, n, 1, z);

/** Seconds per tile used for the par time. */
const PAR_PER_TILE = 2.5;
const make = (id: LayoutId, slots: Slot[]): Layout => ({ id, slots, par: Math.round(slots.length * PAR_PER_TILE) });

/** Classic turtle: 87 base tiles with a left tip and a two-tile right tail, then 6x6, 4x4, 2x2 and a cap. */
const turtle = make('turtle', [
  ...row(2, 0, 12, 0),
  ...row(6, 2, 8, 0),
  ...row(4, 4, 10, 0),
  ...row(2, 6, 12, 0),
  ...row(2, 8, 12, 0),
  ...row(4, 10, 10, 0),
  ...row(6, 12, 8, 0),
  ...row(2, 14, 12, 0),
  { x: 0, y: 7, z: 0 },
  { x: 26, y: 7, z: 0 },
  { x: 28, y: 7, z: 0 },
  ...block(8, 2, 6, 6, 1),
  ...block(10, 4, 4, 4, 2),
  ...block(12, 6, 2, 2, 3),
  { x: 13, y: 7, z: 4 },
]);

/** Stepped pyramid: 10x8, 8x6 and 4x4 blocks. */
const pyramid = make('pyramid', [...block(0, 0, 10, 8, 0), ...block(2, 2, 8, 6, 1), ...block(6, 4, 4, 4, 2)]);

/** Fortress: a 12x8 courtyard floor, a ring of walls and four corner towers. */
const fortress = make('fortress', [
  ...block(0, 0, 12, 8, 0),
  ...block(2, 2, 10, 6, 1).filter((s) => s.x === 2 || s.x === 20 || s.y === 2 || s.y === 12),
  ...[2, 20].flatMap((x) => [2, 12].map((y) => ({ x, y, z: 2 }))),
]);

/** Bridge (10 tiles wide): two piers, a deck, and a rail on top. */
const bridge = make('bridge', [
  ...block(0, 0, 2, 6, 0),
  ...block(16, 0, 2, 6, 0),
  ...block(4, 4, 6, 2, 0),
  ...block(0, 4, 10, 2, 1),
  { x: 0, y: 0, z: 1 },
  { x: 18, y: 0, z: 1 },
  ...row(4, 5, 6, 2),
]);

/** Cross (10 tiles wide): a plus shape with a two-level centre. */
const cross = make('cross', [
  ...block(6, 0, 4, 10, 0),
  ...block(0, 6, 3, 2, 0),
  ...block(14, 6, 3, 2, 0),
  ...block(6, 6, 4, 2, 1),
  { x: 8, y: 7, z: 2 },
  { x: 10, y: 7, z: 2 },
]);

export const LAYOUTS: Layout[] = [turtle, pyramid, fortress, bridge, cross];

export function layoutById(id: LayoutId): Layout {
  const l = LAYOUTS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown layout ${id}`);
  return l;
}
