import type { Face } from './tiles';

/** Position in half-tile units: a tile spans x..x+1 and y..y+1 (x, y step by 1; a tile is 2 wide). */
export type Slot = { x: number; y: number; z: number };
export type Tile = { id: number; slot: Slot; face: Face };

/** Free = nothing on top (z+1 within one half-tile) and not blocked on both the left and the right. */
export function isFree(tiles: readonly Tile[], tile: Tile): boolean {
  return slotIsFree(tiles.map((t) => t.slot), tile.slot);
}

/** Same rule on bare slots (`others` may include the slot itself: it never blocks itself). */
export function slotIsFree(others: readonly Slot[], s: Slot): boolean {
  let left = false;
  let right = false;
  for (const o of others) {
    const dy = Math.abs(o.y - s.y);
    if (o.z === s.z + 1 && Math.abs(o.x - s.x) < 2 && dy < 2) return false;
    if (o.z === s.z && dy < 2) {
      if (o.x === s.x - 2) left = true;
      else if (o.x === s.x + 2) right = true;
    }
  }
  return !(left && right);
}

const KEY_OFF = 4;
const KEY_SPAN = 4096;
const keyOf = (x: number, y: number, z: number): number =>
  ((z + KEY_OFF) * KEY_SPAN + (y + KEY_OFF)) * KEY_SPAN + (x + KEY_OFF);

/** Occupied slots with O(1) freeness checks; used by the dealer and the solver. */
export class Occupancy {
  private readonly set = new Set<number>();
  add(s: Slot): void {
    this.set.add(keyOf(s.x, s.y, s.z));
  }
  remove(s: Slot): void {
    this.set.delete(keyOf(s.x, s.y, s.z));
  }
  has(x: number, y: number, z: number): boolean {
    return this.set.has(keyOf(x, y, z));
  }
  /** Same rule as `isFree`. Slots lie on whole half-tile units, so neighbours sit at exact offsets. */
  isFree(s: Slot): boolean {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) if (this.has(s.x + dx, s.y + dy, s.z + 1)) return false;
    }
    let left = false;
    let right = false;
    for (let dy = -1; dy <= 1 && !(left && right); dy++) {
      if (this.has(s.x - 2, s.y + dy, s.z)) left = true;
      if (this.has(s.x + 2, s.y + dy, s.z)) right = true;
    }
    return !(left && right);
  }
}
