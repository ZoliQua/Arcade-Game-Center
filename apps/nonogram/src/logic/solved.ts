import { readJSON, writeJSON } from '../arcade';

export const SOLVED_KEY = 'arcade.nonogram.solved';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Best score per solved picture id; entries that are not non-negative numbers are dropped. */
export function readSolved(): Record<string, number> {
  const raw = readJSON<unknown>(SOLVED_KEY, {});
  const out: Record<string, number> = {};
  if (!isRecord(raw)) return out;
  for (const [id, score] of Object.entries(raw)) {
    if (typeof score === 'number' && Number.isFinite(score) && score >= 0) out[id] = score;
  }
  return out;
}

/** Records a solved picture, keeping the best score; returns the updated record. */
export function markSolved(id: string, score: number): Record<string, number> {
  const all = readSolved();
  all[id] = Math.max(all[id] ?? 0, Math.max(0, Math.floor(score)));
  writeJSON(SOLVED_KEY, all);
  return all;
}
