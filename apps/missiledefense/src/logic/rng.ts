/** Seeded mulberry32. `state()` is a plain integer, so a save can resume the exact sequence. */
export interface Rng {
  /** Next number in [0, 1). */
  next(): number;
  /** Integer in [0, n). */
  int(n: number): number;
  /** Serialisable internal state; pass to `makeRngFrom` to resume. */
  state(): number;
}

export function makeRngFrom(state: number): Rng {
  let a = state >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n), state: () => a };
}

export function makeRng(seed: number): Rng {
  return makeRngFrom(seed);
}
