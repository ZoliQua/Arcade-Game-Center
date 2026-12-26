import type { Slot, Tile } from './board';

export type Dir = 'up' | 'down' | 'left' | 'right';

/** A tile is drawn about 1.3 times as tall as it is wide, so a half-tile step down is a bit longer than one across. */
const ASPECT = 1.3;
const centre = (s: Slot) => ({ x: s.x + 1, y: (s.y + 1) * ASPECT });

/** The free tile nearest in the direction of an arrow key (roughly in line first), or the same id when none lies that way. */
export function moveFocus(free: readonly Tile[], fromId: number, dir: Dir): number {
  const from = free.find((t) => t.id === fromId);
  if (!from) return fromId;
  const c = centre(from.slot);
  let best = fromId;
  let bestCost = Infinity;
  for (const t of free) {
    if (t.id === fromId) continue;
    const p = centre(t.slot);
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    if (along <= 0.01) continue;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    const cost = along + 2.5 * across;
    if (cost < bestCost) {
      bestCost = cost;
      best = t.id;
    }
  }
  return best;
}

/** The id of the free tile whose centre is closest to `slot`, or null when there are none. */
export function nearestTile(free: readonly Tile[], slot: Slot): number | null {
  const c = centre(slot);
  let best: number | null = null;
  let bestD = Infinity;
  for (const t of free) {
    const p = centre(t.slot);
    const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = t.id;
    }
  }
  return best;
}
