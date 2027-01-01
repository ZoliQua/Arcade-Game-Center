export type SiteIndex = 0 | 1 | 2;

/** A falling enemy missile; `splitAt` is the y at which it splits (null = never). */
export type Missile = {
  id: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Units per tick. */
  speed: number;
  splitAt: number | null;
};

export type Interceptor = { id: number; site: SiteIndex; x: number; y: number; tx: number; ty: number };

/** An expanding blast; `age` counts ticks since it appeared. */
export type Burst = { x: number; y: number; r: number; age: number };

export type Phase = 'playing' | 'wave-clear' | 'over';

export type GameState = {
  tick: number;
  wave: number;
  phase: Phase;
  missiles: Missile[];
  interceptors: Interceptor[];
  bursts: Burst[];
  /** Standing cities, left to right. */
  cities: boolean[];
  /** Interceptors left per site. */
  ammo: [number, number, number];
  sitesAlive: boolean[];
  score: number;
  /** Missiles that enter the field once `tick` reaches `at`. */
  spawnQueue: { at: number; missile: Missile }[];
  /** Serialisable PRNG state (see rng.ts). */
  rngState: number;
  bonusCitiesEarned: number;
  /** Next free id for missiles/interceptors (kept in the state so ids replay exactly). */
  nextId: number;
  /** True once `finishWave` has paid the end-of-wave bonus; cleared by `startWave`. */
  bonusBanked: boolean;
};
