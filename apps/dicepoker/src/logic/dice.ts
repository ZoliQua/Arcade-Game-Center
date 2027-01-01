import type { Rng } from './rng';

export type Face = 1 | 2 | 3 | 4 | 5 | 6;
export type Dice = [Face, Face, Face, Face, Face];

/** Rerolls only the unheld dice (all five when `dice` is null). Returns a new array. */
export function roll(dice: Dice | null, held: boolean[], rng: Pick<Rng, 'next'>): Dice {
  const out = [0, 0, 0, 0, 0] as number[];
  for (let i = 0; i < 5; i++) {
    out[i] = dice && held[i] ? dice[i] : 1 + Math.floor(rng.next() * 6);
  }
  return out as Dice;
}
