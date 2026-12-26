import { describe, expect, it } from 'vitest';
import { legalMoves } from './board';
import { newGame, play } from './game';
import { isReversiSession, SESSION_SCHEMA, toSession } from './session';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

function midGame() {
  let g = newGame();
  for (let i = 0; i < 6; i++) g = play(g, legalMoves(g.board, g.toMove)[0]);
  return g;
}

describe('Reversi session', () => {
  it('round-trips through JSON', () => {
    const s = toSession('medium', 'light', midGame(), 42);
    expect(SESSION_SCHEMA).toBe(1);
    expect(s.v).toBe(1);
    const back: unknown = JSON.parse(JSON.stringify(s));
    expect(isReversiSession(back)).toBe(true);
    expect(back).toEqual(s);
  });

  it('accepts a two-player save', () => {
    expect(isReversiSession(toSession('pvp', 'dark', midGame(), 0))).toBe(true);
  });

  it('caps the saved history at 60 boards', () => {
    const g = midGame();
    const long = { ...g, history: Array.from({ length: 80 }, () => g.board) };
    expect(toSession('easy', 'dark', long, 0).state.history).toHaveLength(60);
  });

  it('rejects a malformed save', () => {
    const good = JSON.parse(JSON.stringify(toSession('easy', 'dark', midGame(), 5))) as Json;
    const bad = (mut: (s: Json) => void) => {
      const s = JSON.parse(JSON.stringify(good)) as Json;
      mut(s);
      return isReversiSession(s);
    };
    expect(isReversiSession(null)).toBe(false);
    expect(isReversiSession('x')).toBe(false);
    expect(bad((s) => (s.v = 2))).toBe(false);
    expect(bad((s) => (s.opponent = 'expert'))).toBe(false);
    expect(bad((s) => (s.human = 'red'))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.seconds = 'x'))).toBe(false);
    expect(bad((s) => (s.state.board = s.state.board.slice(0, 63)))).toBe(false);
    expect(bad((s) => (s.state.board[0] = 'red'))).toBe(false);
    expect(bad((s) => (s.state.toMove = 'x'))).toBe(false);
    expect(bad((s) => (s.state.lastMove = 64))).toBe(false);
    expect(bad((s) => (s.state.history = [[1, 2]]))).toBe(false);
    expect(bad((s) => (s.state.history = Array.from({ length: 61 }, () => s.state.board)))).toBe(false);
    expect(bad((s) => (s.state.result = { winner: 'x', dark: 1, light: 1 }))).toBe(false);
  });

  it('rejects a position nobody can continue (no result, no legal move)', () => {
    const s = JSON.parse(JSON.stringify(toSession('easy', 'dark', midGame(), 5))) as Json;
    s.state.board = s.state.board.map(() => null);
    expect(isReversiSession(s)).toBe(false);
  });
});
