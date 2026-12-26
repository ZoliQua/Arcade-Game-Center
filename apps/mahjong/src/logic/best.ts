import { readJSON, writeJSON } from '../arcade';
import { LAYOUTS, type LayoutId } from './layouts';

export const BEST_KEY = 'arcade.mahjong.best';

export type BestMap = Record<LayoutId, number>;

const empty = (): BestMap => Object.fromEntries(LAYOUTS.map((l) => [l.id, 0])) as BestMap;

/** The best score per layout; anything unreadable counts as 0. */
export function readBest(): BestMap {
  const raw = readJSON<unknown>(BEST_KEY, null);
  const out = empty();
  if (typeof raw !== 'object' || raw === null) return out;
  for (const l of LAYOUTS) {
    const v = (raw as Record<string, unknown>)[l.id];
    if (typeof v === 'number' && Number.isInteger(v) && v > 0) out[l.id] = v;
  }
  return out;
}

/** Keeps the higher score for the layout; true when `score` is a new best. */
export function recordBest(id: LayoutId, score: number): boolean {
  const best = readBest();
  if (!(score > best[id])) return false;
  best[id] = Math.floor(score);
  writeJSON(BEST_KEY, best);
  return true;
}
