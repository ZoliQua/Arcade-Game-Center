import { describe, expect, it } from 'vitest';
import { stateOf } from '../test/boards';
import { actionsOf, chooseAction, chooseRemoval, type AiAction } from './ai';
import { evaluate, WIN } from './evaluate';
import { legalMoves, newGame, play, remove, removable, type GameState } from './game';
import { seededRng } from './rng';

const LEVELS = ['easy', 'medium', 'hard'] as const;
const NO_RANDOM = () => 0.9;

/** Applies an action through the engine; throws if the engine rejects any part of it. */
function apply(state: GameState, action: AiAction): GameState {
  const after = play(state, action.move);
  if (after.pendingRemoval) {
    if (action.remove === null) throw new Error('A removal was required');
    expect(removable(after)).toContain(action.remove);
    return remove(after, action.remove);
  }
  expect(action.remove).toBeNull();
  return after;
}

/** Every action the engine allows: each legal move, times each removal when it closes a mill. */
function engineActions(state: GameState): string[] {
  const out: string[] = [];
  for (const move of legalMoves(state)) {
    const after = play(state, move);
    if (after.pendingRemoval) for (const r of removable(after)) out.push(`${move.from}>${move.to}x${r}`);
    else out.push(`${move.from}>${move.to}x${null}`);
  }
  return out.sort();
}

const keyOf = (a: AiAction) => `${a.move.from}>${a.move.to}x${a.remove}`;

/** Seeded random playout of `plies` turns (or until the game ends). */
function playout(plies: number, seed: number): GameState {
  const rng = seededRng(seed);
  let s = newGame();
  for (let i = 0; i < plies && !s.result; i++) {
    const actions = actionsOf(s);
    s = apply(s, actions[Math.floor(rng() * actions.length)]);
  }
  return s;
}

/** Light 0, 1, 3, 20 against dark 8, 10, 12, 14, 22: sliding 3 -> 2 closes the top outer side. */
const millInOne = () => stateOf('LL.L....' + 'D.D.D.D.' + '....L.D.', 'light');
/** Dark 1 and 17 with 8 next to the empty 9: light must slide 10 -> 9 to stop the cross mill. */
const slideBlock = () => stateOf('.D..LDL.' + 'D.L.....' + '.D..L...', 'light');
/** Placing: dark 8 and 9 threaten 10; light (0, 21) has nothing of its own. */
const placeBlock = () => stateOf('L.......' + 'DD......' + '.....L..', 'light', { light: 7, dark: 7 });
/** Three against three, both flying. */
const flyVsFly = () => stateOf('L...L...' + '..D...D.' + '.L..D...', 'light');

describe('actionsOf', () => {
  it('matches the engine (moves times removals) along random games', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = seededRng(seed);
      let s = newGame();
      for (let i = 0; i < 120 && !s.result; i++) {
        const actions = actionsOf(s);
        expect(actions.map(keyOf).sort()).toEqual(engineActions(s));
        s = apply(s, actions[Math.floor(rng() * actions.length)]);
      }
    }
  });
});

describe('chooseAction', () => {
  it.each(LEVELS)('%s always returns an action the engine accepts', (level) => {
    const rng = seededRng(5);
    let s = newGame();
    for (let ply = 0; ply < 160 && !s.result; ply++) s = apply(s, chooseAction(s, level, rng, 25));
  });

  it.each(LEVELS)('%s completes a mill when one move away', (level) => {
    const s = millInOne();
    const action = chooseAction(s, level, NO_RANDOM);
    expect(action.move).toEqual({ from: 3, to: 2 });
    expect(removable(play(s, action.move))).toContain(action.remove);
  });

  it.each(['medium', 'hard'] as const)('%s blocks an open two while placing', (level) => {
    expect(chooseAction(placeBlock(), level, NO_RANDOM).move).toEqual({ from: null, to: 10 });
  });

  it.each(['medium', 'hard'] as const)('%s blocks an open two by sliding', (level) => {
    expect(chooseAction(slideBlock(), level, NO_RANDOM).move).toEqual({ from: 10, to: 9 });
  });

  it('hard stops searching at the budget (injected clock)', () => {
    const s = flyVsFly();
    let t = 0;
    let calls = 0;
    // Each clock read moves time on 1 ms: the search must stop once 400 ms have passed.
    const clock = () => {
      calls++;
      return (t += 1);
    };
    const action = chooseAction(s, 'hard', NO_RANDOM, 400, clock);
    expect(calls).toBeLessThan(1000);
    apply(s, action);
  });

  it('hard returns in reasonable real time from a fly-vs-fly position', () => {
    const s = flyVsFly();
    const t0 = performance.now();
    const action = chooseAction(s, 'hard', NO_RANDOM, 400);
    // The budget is 400 ms; the loose bound leaves room for slow CI machines.
    expect(performance.now() - t0).toBeLessThan(1500);
    apply(s, action);
  });

  it('still returns a legal action when the clock is already past the deadline', () => {
    let t = 0;
    const late = () => (t += 10_000);
    for (const s of [newGame(), flyVsFly(), playout(30, 3)]) {
      if (s.result) continue;
      apply(s, chooseAction(s, 'hard', NO_RANDOM, 1, late));
    }
  });

  it.each(LEVELS)('%s gives the same action for the same rng', (level) => {
    for (const s of [newGame(), playout(10, 2), playout(24, 4)]) {
      if (s.result) continue;
      const a = chooseAction(s, level, seededRng(9), 10_000, () => 0);
      const b = chooseAction(s, level, seededRng(9), 10_000, () => 0);
      expect(b).toEqual(a);
    }
  });

  it('does not mutate the given state', () => {
    const s = playout(30, 6);
    const copy = structuredClone(s);
    chooseAction(s, 'hard', NO_RANDOM, 30);
    expect(s).toEqual(copy);
  });

  it('refuses a finished game or a pending removal', () => {
    const pending = play(stateOf('LL.L....' + 'D.D.D.D.' + '....L.D.', 'light'), { from: 3, to: 2 });
    expect(pending.pendingRemoval).toBe(true);
    expect(() => chooseAction(pending, 'hard', NO_RANDOM)).toThrow();
    const over = { ...newGame(), result: { winner: 'light' as const, reason: 'pieces' as const } };
    expect(() => chooseAction(over, 'hard', NO_RANDOM)).toThrow();
  });
});

describe('chooseRemoval', () => {
  it.each(LEVELS)('%s picks a removable piece while a removal is pending', (level) => {
    const pending = play(millInOne(), { from: 3, to: 2 });
    const point = chooseRemoval(pending, level, seededRng(1), 50);
    expect(removable(pending)).toContain(point);
    remove(pending, point);
  });
});

describe('evaluate', () => {
  it('scores a result as ±10000 or 0', () => {
    const won = { ...newGame(), result: { winner: 'dark' as const, reason: 'blocked' as const } };
    expect(evaluate(won, 'dark')).toBe(WIN);
    expect(evaluate(won, 'light')).toBe(-WIN);
    expect(WIN).toBe(10000);
    const drawn = { ...newGame(), result: { winner: null, reason: 'repetition' as const } };
    expect(evaluate(drawn, 'light')).toBe(0);
  });

  it('is symmetric and prefers more pieces', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = playout(20 + seed * 3, seed);
      if (s.result) continue;
      expect(evaluate(s, 'light')).toBe(-evaluate(s, 'dark'));
    }
    const even = stateOf('L.L.L...' + '.D.D.D..' + '........');
    const ahead = stateOf('L.L.L...' + 'LD.D.D..' + '........');
    expect(evaluate(ahead, 'light')).toBeGreaterThan(evaluate(even, 'light'));
  });

  it('values a closed mill and an open two', () => {
    const none = stateOf('L...L...' + '.D...D..' + 'L....D..');
    const two = stateOf('LL..L...' + '.D...D..' + '.....D..');
    const mill = stateOf('LLL.....' + '.D...D..' + '.....D..');
    expect(evaluate(two, 'light')).toBeGreaterThan(evaluate(none, 'light'));
    expect(evaluate(mill, 'light')).toBeGreaterThan(evaluate(two, 'light'));
  });
});
