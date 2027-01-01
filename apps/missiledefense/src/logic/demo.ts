import { chooseShot } from './autopilot';
import { fire, step } from './game';
import { scoringFor } from './scoring';
import type { GameState } from './types';
import { finishWave, newRun, startWave } from './waves';

/** One demo frame is 50 ms of wall time and 3 simulation ticks (a real 60 Hz game at 20 frames a second). */
export const DEMO_FRAME_MS = 50;
export const DEMO_TICKS_PER_FRAME = 3;
/** The "wave cleared" and the "game over" pictures stay this many frames before the demo moves on. */
export const DEMO_CLEAR_FRAMES = 20;
export const DEMO_OVER_FRAMES = 30;
/** The demo starts over with the next seed once this wave is cleared, so the portal card loops in a few minutes. */
export const DEMO_LAST_WAVE = 5;
/**
 * The demo pilot holds fire until a missile has come down to this height, so the bursts happen in the open sky of the
 * landing card instead of at its top edge (the real game has no such rule).
 */
export const DEMO_ENGAGE_Y = 110;

const SCORING = scoringFor();

/** Everything the attract mode keeps between frames; plain data, so a frame is a pure function. */
export type DemoSim = {
  state: GameState;
  /** Ids of the missiles that already have an interceptor on the way (never in `GameState`). */
  targeted: ReadonlySet<number>;
  /** Interceptors fired in the current run. */
  shots: number;
  /** Frames spent on the current wave-clear / game-over picture. */
  hold: number;
  /** The run counter; the seed of run `n` is `n`. */
  run: number;
};

export function freshDemo(run: number): DemoSim {
  return { state: newRun(run), targeted: new Set(), shots: 0, hold: 0, run };
}

/** One demo frame: the autopilot shoots and the engine runs three ticks; after a wave or a loss it waits, then goes on. */
export function demoFrame(sim: DemoSim): DemoSim {
  const { state } = sim;
  if (state.phase === 'over') {
    return sim.hold + 1 >= DEMO_OVER_FRAMES ? freshDemo(sim.run + 1) : { ...sim, hold: sim.hold + 1 };
  }
  if (state.phase === 'wave-clear') {
    if (sim.hold + 1 >= DEMO_CLEAR_FRAMES) {
      if (state.wave >= DEMO_LAST_WAVE) return freshDemo(sim.run + 1);
      return { ...sim, state: startWave(finishWave(state), state.wave + 1), targeted: new Set(), hold: 0 };
    }
    return { ...sim, state: finishWave(state), hold: sim.hold + 1 };
  }
  let s = state;
  const targeted = new Set(sim.targeted);
  let shots = sim.shots;
  for (let i = 0; i < DEMO_TICKS_PER_FRAME && s.phase === 'playing'; i += 1) {
    // Missiles still above the engage line count as handled for this tick.
    const wait = new Set(targeted);
    for (const m of s.missiles) if (m.y < DEMO_ENGAGE_Y) wait.add(m.id);
    const shot = chooseShot(s, wait);
    if (shot) {
      const r = fire(s, shot.x, shot.y, shot.site);
      if (r.fired) {
        s = r.state;
        targeted.add(shot.id);
        shots += 1;
      }
    }
    s = step(s, SCORING);
  }
  // Forget missiles that are gone, so the set never outgrows the field.
  for (const id of targeted) if (!s.missiles.some((m) => m.id === id)) targeted.delete(id);
  return { ...sim, state: s, targeted, shots };
}
