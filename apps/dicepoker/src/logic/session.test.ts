import { describe, expect, it } from 'vitest';
import { newPlayState, pickRow, rollDice, toggleHold } from './play';
import { isDicePokerSession, toSession } from './session';

const midTurn = () => toggleHold(rollDice(rollDice(newPlayState('medium', 12345))), 2);

describe('session shape', () => {
  it('accepts a real game, mid-turn and between turns', () => {
    expect(isDicePokerSession(toSession(midTurn(), 30))).toBe(true);
    const next = pickRow(rollDice(newPlayState('hard', 9)), 'chance');
    expect(isDicePokerSession(toSession(next, 3))).toBe(true);
    expect(isDicePokerSession(JSON.parse(JSON.stringify(toSession(midTurn(), 1))))).toBe(true);
  });

  it.each([
    ['wrong version', (s: Record<string, unknown>) => ({ ...s, v: 2 })],
    ['bad seconds', (s: Record<string, unknown>) => ({ ...s, seconds: -1 })],
    ['bad mode', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), mode: 'pvp' } })],
    ['dice of six', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), dice: [1, 2, 3, 4, 5, 6] } })],
    ['face 7', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), dice: [1, 2, 3, 4, 7] } })],
    ['rolls 4', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), rollsLeft: 4 } })],
    ['dice but 3 rolls left', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), rollsLeft: 3 } })],
    ['held of four', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), held: [true, false, false, false] } })],
    ['impossible row value', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), sheets: { human: { twos: 3 }, ai: {} } } })],
    ['unknown row', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), sheets: { human: { sevens: 7 }, ai: {} } } })],
    ['AI turn out of order', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), turn: 'ai' } })],
    ['rng state not an integer', (s: Record<string, unknown>) => ({ ...s, play: { ...(s.play as object), rngState: 1.5 } })],
  ])('rejects %s', (_name, mutate) => {
    const good = JSON.parse(JSON.stringify(toSession(midTurn(), 5))) as Record<string, unknown>;
    expect(isDicePokerSession(mutate(good))).toBe(false);
  });

  it('a solo game never has an AI sheet or an AI turn', () => {
    const s = toSession(pickRow(rollDice(newPlayState('solo', 1)), 'chance'), 1);
    expect(isDicePokerSession({ ...s, play: { ...s.play, sheets: { human: s.play.sheets.human, ai: { chance: 20 } } } })).toBe(false);
  });
});
