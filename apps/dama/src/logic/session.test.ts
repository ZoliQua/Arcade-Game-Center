import { describe, expect, it } from 'vitest';
import { applyMove, newGame } from './game';
import { legalMoves } from './moves';
import { isDamaSession, SESSION_SCHEMA, toSession } from './session';

function played(n: number) {
  let g = newGame('hu8');
  for (let i = 0; i < n; i++) g = applyMove(g, legalMoves(g.board, g.toMove)[0]!);
  return g;
}

describe('Dáma session', () => {
  it('round-trips through JSON', () => {
    const s = toSession('intl10', 'medium', newGame('intl10'), 42);
    const back = JSON.parse(JSON.stringify(s)) as unknown;
    expect(isDamaSession(back)).toBe(true);
    expect(back).toEqual(s);
    expect(s).toMatchObject({ v: 1, variant: 'intl10', opponent: 'medium', seconds: 42 });
    expect(SESSION_SCHEMA).toBe(1);
  });
  it('accepts a game in progress for every opponent', () => {
    for (const opp of ['pvp', 'easy', 'medium', 'hard'] as const) {
      expect(isDamaSession(toSession('hu8', opp, played(5), 3))).toBe(true);
    }
  });
  it('rejects broken data', () => {
    const ok = toSession('hu8', 'easy', played(2), 3);
    const bad: unknown[] = [
      null,
      42,
      { ...ok, v: 2 },
      { ...ok, variant: 'x' },
      { ...ok, opponent: 'insane' },
      { ...ok, seconds: -1 },
      { ...ok, state: null },
      { ...ok, state: { ...ok.state, toMove: 'red' } },
      { ...ok, state: { ...ok.state, board: { ...ok.state.board, squares: ok.state.board.squares.slice(1) } } },
      { ...ok, state: { ...ok.state, board: { ...ok.state.board, variant: 'intl10' } } },
      { ...ok, state: { ...ok.state, history: [] } },
      { ...ok, state: { ...ok.state, history: ['nonsense'] } },
      { ...ok, state: { ...ok.state, quietKingMoves: 'a' } },
      { ...ok, state: { ...ok.state, result: { winner: 'green', reason: 'noMoves' } } },
      { ...ok, state: { ...ok.state, board: { ...ok.state.board, squares: ok.state.board.squares.map(() => ({ side: 'x' })) } } },
    ];
    for (const b of bad) expect(isDamaSession(b), JSON.stringify(b)?.slice(0, 80)).toBe(false);
  });
  it('rejects a save whose last history key does not match the position', () => {
    const ok = toSession('hu8', 'easy', played(2), 3);
    expect(isDamaSession({ ...ok, state: { ...ok.state, toMove: ok.state.toMove === 'white' ? 'black' : 'white' } })).toBe(false);
  });
});
