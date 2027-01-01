import { describe, expect, it } from 'vitest';
import { roll } from './dice';
import { makeRngFrom } from './rng';
import { ROWS, sheetTotal, type Sheet } from './sheet';
import {
  aiStep,
  initPlay,
  newPlayState,
  pickRow,
  playReducer,
  rollDice,
  toggleHold,
  turnNumber,
  type PlayState,
} from './play';

const full = (v = 1): Sheet => Object.fromEntries(ROWS.map((r) => [r, v])) as Sheet;

describe('rollDice', () => {
  it('rolls all five on the first roll and counts down to zero, then refuses', () => {
    let s = newPlayState('solo', 7);
    expect(s.dice).toBeNull();
    expect(s.rollsLeft).toBe(3);
    s = rollDice(s);
    expect(s.dice).toHaveLength(5);
    expect(s.rollsLeft).toBe(2);
    s = rollDice(rollDice(s));
    expect(s.rollsLeft).toBe(0);
    expect(rollDice(s)).toBe(s);
  });

  it('advances the seeded state: the same seed gives the same rolls', () => {
    const a = rollDice(newPlayState('solo', 99));
    const b = rollDice(newPlayState('solo', 99));
    expect(a.dice).toEqual(b.dice);
    expect(a.rngState).toBe(b.rngState);
    expect(a.rngState).not.toBe(99);
    // The next roll is what the rng state says it is.
    const rng = makeRngFrom(a.rngState);
    expect(rollDice(a).dice).toEqual(roll(a.dice, a.held, rng));
  });

  it('keeps the held dice', () => {
    let s = rollDice(newPlayState('solo', 3));
    s = toggleHold(s, 1);
    s = toggleHold(s, 4);
    const before = s.dice!;
    s = rollDice(s);
    expect(s.dice![1]).toBe(before[1]);
    expect(s.dice![4]).toBe(before[4]);
    expect(s.held).toEqual([false, true, false, false, true]);
  });
});

describe('toggleHold', () => {
  it('is refused before the first roll, after the last and out of range', () => {
    const s = newPlayState('solo', 1);
    expect(toggleHold(s, 0)).toBe(s);
    const r = rollDice(s);
    expect(toggleHold(r, 5)).toBe(r);
    expect(toggleHold(toggleHold(r, 2), 2).held).toEqual(r.held);
    const last = rollDice(rollDice(r));
    expect(toggleHold(last, 0)).toBe(last);
  });
});

describe('pickRow', () => {
  it('needs a roll and an empty row; then a new turn starts', () => {
    const s = newPlayState('solo', 5);
    expect(pickRow(s, 'chance')).toBe(s);
    const r = rollDice(s);
    const p = pickRow(r, 'chance');
    expect(p.sheets.human.chance).toBe(r.dice!.reduce<number>((a, b) => a + b, 0));
    expect(p.dice).toBeNull();
    expect(p.rollsLeft).toBe(3);
    expect(p.held).toEqual([false, false, false, false, false]);
    expect(p.turn).toBe('human');
    const again = rollDice(p);
    expect(pickRow(again, 'chance')).toBe(again);
  });

  it('vs AI passes the turn to the AI and back', () => {
    let s = rollDice(newPlayState('hard', 5));
    s = pickRow(s, 'ones');
    expect(s.turn).toBe('ai');
    expect(turnNumber(s)).toBe(1);
    s = pickRow(rollDice(s), 'twos');
    expect(s.turn).toBe('human');
    expect(s.sheets.ai.twos).toBeDefined();
    expect(turnNumber(s)).toBe(2);
  });

  it('a solo game is over after 13 picks', () => {
    let s = newPlayState('solo', 11);
    for (const row of ROWS) {
      expect(s.over).toBe(false);
      s = pickRow(rollDice(s), row);
    }
    expect(s.over).toBe(true);
    expect(rollDice(s)).toBe(s);
  });

  it('vs AI ends when both sheets are complete', () => {
    const ai = full();
    delete ai.chance;
    const s: PlayState = { ...newPlayState('easy', 1), turn: 'ai', sheets: { human: full(), ai } };
    const done = pickRow(rollDice(s), 'chance');
    expect(done.over).toBe(true);
  });
});

describe('playReducer', () => {
  it('ignores human actions on the AI turn and stale AI actions', () => {
    let p = initPlay(newPlayState('medium', 2));
    p = playReducer(p, { type: 'roll' });
    p = playReducer(p, { type: 'pick', row: 'chance' });
    expect(p.state.turn).toBe('ai');
    expect(playReducer(p, { type: 'roll' })).toBe(p);
    expect(playReducer(p, { type: 'aiRoll', rev: p.rev - 1 })).toBe(p);
    const q = playReducer(p, { type: 'aiRoll', rev: p.rev });
    expect(q.state.dice).not.toBeNull();
    expect(q.rev).toBe(p.rev + 1);
  });

  it('records which dice tumbled', () => {
    let p = initPlay(newPlayState('solo', 4));
    p = playReducer(p, { type: 'roll' });
    expect(p.rolled).toEqual([true, true, true, true, true]);
    p = playReducer(p, { type: 'hold', index: 0 });
    p = playReducer(p, { type: 'roll' });
    expect(p.rolled).toEqual([false, true, true, true, true]);
  });

  it('finish ends the game and blocks further actions', () => {
    let p = initPlay(rollDice(newPlayState('solo', 4)));
    p = playReducer(p, { type: 'finish' });
    expect(p.finished).toBe(true);
    expect(playReducer(p, { type: 'pick', row: 'ones' })).toBe(p);
  });

  it('the AI step plan: roll, hold, roll, hold, roll, pick', () => {
    let p = initPlay({ ...newPlayState('hard', 8), turn: 'ai' });
    const kinds: string[] = [];
    for (let i = 0; i < 10 && p.state.turn === 'ai'; i++) {
      const step = aiStep(p);
      if (!step) break;
      kinds.push(step.type);
      p = playReducer(p, step);
    }
    expect(kinds[0]).toBe('aiRoll');
    expect(kinds[kinds.length - 1]).toBe('aiPick');
    expect(kinds.filter((k) => k === 'aiRoll').length).toBeLessThanOrEqual(3);
    expect(p.state.turn).toBe('human');
    expect(sheetTotal(p.state.sheets.ai)).toBeGreaterThanOrEqual(0);
    expect(Object.keys(p.state.sheets.ai)).toHaveLength(1);
  });

  it('the AI step is deterministic for a given state', () => {
    const p = playReducer(initPlay({ ...newPlayState('easy', 8), turn: 'ai' }), { type: 'aiRoll', rev: 0 });
    expect(aiStep(p)).toEqual(aiStep(p));
  });
});
