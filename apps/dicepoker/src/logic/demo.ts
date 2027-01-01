import { chooseHold, chooseRow } from './ai';
import { roll, type Dice } from './dice';
import { makeRngFrom } from './rng';
import { write, type Sheet } from './sheet';

/** One action (a roll, a hold or a write) every 700 ms. */
export const DEMO_ACTION_MS = 700;
/** A finished sheet stays on screen this long before the next one starts. */
export const DEMO_RESTART_MS = 2400;

export type DemoState = {
  dice: Dice | null;
  held: boolean[];
  /** 3 = a fresh turn (nothing rolled yet this turn). */
  rollsLeft: 0 | 1 | 2 | 3;
  /** The medium AI has shown its hold for the current dice. */
  holdShown: boolean;
  sheet: Sheet;
  rng: number;
};

const NO_HOLD = [false, false, false, false, false];

export const freshDemo = (seed: number): DemoState => ({ dice: null, held: NO_HOLD, rollsLeft: 3, holdShown: false, sheet: {}, rng: seed >>> 0 });

/** The next visible action of the medium AI playing a solo sheet: roll, show its hold, roll, show its hold, roll, write. */
export function demoStep(s: DemoState): DemoState {
  const rng = makeRngFrom(s.rng);
  const next = (patch: Partial<DemoState>): DemoState => ({ ...s, ...patch, rng: rng.state() });
  const write_ = (dice: Dice): DemoState => next({ sheet: write(s.sheet, chooseRow(dice, s.sheet, 'medium', rng), dice), rollsLeft: 3, holdShown: false, held: NO_HOLD });
  if (s.rollsLeft === 3 || s.dice === null) {
    return next({ dice: roll(null, NO_HOLD, rng), held: NO_HOLD, rollsLeft: 2, holdShown: false });
  }
  if (s.rollsLeft === 0) return write_(s.dice);
  if (!s.holdShown) return next({ held: chooseHold(s.dice, s.rollsLeft, s.sheet, 'medium', rng), holdShown: true });
  if (s.held.every(Boolean)) return write_(s.dice);
  return next({ dice: roll(s.dice, s.held, rng), rollsLeft: (s.rollsLeft - 1) as 0 | 1, holdShown: false });
}
