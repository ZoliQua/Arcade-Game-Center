import { describe, expect, it } from 'vitest';
import { stateOf } from '../test/boards';
import { legalMoves, newGame, play, removable, remove, type GameState } from './game';
import { seededRng } from './rng';
import { isMillSession, SESSION_SCHEMA, toSession } from './session';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

/** A few random plies from the start, removals included. */
function midGame(plies = 8, seed = 3): GameState {
  const rng = seededRng(seed);
  let g = newGame();
  for (let i = 0; i < plies && !g.result; i++) {
    if (g.pendingRemoval) {
      const r = removable(g);
      g = remove(g, r[Math.floor(rng() * r.length)]);
    } else {
      const m = legalMoves(g);
      g = play(g, m[Math.floor(rng() * m.length)]);
    }
  }
  return g;
}

const json = (v: unknown): Json => JSON.parse(JSON.stringify(v)) as Json;

describe('Mill session', () => {
  it('round-trips through JSON', () => {
    const s = toSession('medium', 'dark', midGame(), 42);
    expect(SESSION_SCHEMA).toBe(1);
    expect(s.v).toBe(1);
    const back: unknown = json(s);
    expect(isMillSession(back)).toBe(true);
    expect(back).toEqual(s);
  });

  it('round-trips a pending removal', () => {
    const s0 = stateOf('LL......' + 'D.D.....' + '........', 'light', { light: 3, dark: 4 });
    const pending = play(s0, { from: null, to: 2 });
    expect(pending.pendingRemoval).toBe(true);
    const back = json(toSession('easy', 'light', pending, 9));
    expect(isMillSession(back)).toBe(true);
    expect(back.state.pendingRemoval).toBe(true);
  });

  it('accepts a two-player save', () => {
    expect(isMillSession(toSession('pvp', 'light', midGame(), 0))).toBe(true);
  });

  it('caps the saved history at 60 states', () => {
    const g = midGame();
    const long = { ...g, history: Array.from({ length: 80 }, () => ({ ...g, history: [] })) };
    expect(toSession('easy', 'light', long, 0).state.history).toHaveLength(60);
  });

  it('rejects a malformed save', () => {
    const good = json(toSession('easy', 'light', midGame(), 5));
    const bad = (mut: (s: Json) => void) => {
      const s = json(good);
      mut(s);
      return isMillSession(s);
    };
    expect(isMillSession(good)).toBe(true);
    expect(isMillSession(null)).toBe(false);
    expect(isMillSession('x')).toBe(false);
    expect(bad((s) => (s.v = 2))).toBe(false);
    expect(bad((s) => (s.opponent = 'expert'))).toBe(false);
    expect(bad((s) => (s.human = 'red'))).toBe(false);
    expect(bad((s) => (s.seconds = -1))).toBe(false);
    expect(bad((s) => (s.seconds = 'x'))).toBe(false);
    expect(bad((s) => (s.state = null))).toBe(false);
    expect(bad((s) => (s.state.board = s.state.board.slice(0, 23)))).toBe(false);
    expect(bad((s) => (s.state.board[0] = 'red'))).toBe(false);
    expect(bad((s) => (s.state.toMove = 'x'))).toBe(false);
    expect(bad((s) => (s.state.inHand = { light: 10, dark: 0 }))).toBe(false);
    expect(bad((s) => (s.state.inHand = { light: 1 }))).toBe(false);
    expect(bad((s) => (s.state.pendingRemoval = 'yes'))).toBe(false);
    expect(bad((s) => (s.state.lastMove = { from: null, to: 24 }))).toBe(false);
    expect(bad((s) => (s.state.lastMove = 3))).toBe(false);
    expect(bad((s) => (s.state.millLine = [0, 1, 3]))).toBe(false);
    expect(bad((s) => (s.state.quietMoves = -1))).toBe(false);
    expect(bad((s) => (s.state.seen = { a: 'x' }))).toBe(false);
    expect(bad((s) => (s.state.history = [{ nonsense: true }]))).toBe(false);
    expect(bad((s) => (s.state.history = Array.from({ length: 61 }, () => ({ ...s.state, history: [] }))))).toBe(false);
    expect(bad((s) => (s.state.result = { winner: 'x', reason: 'pieces' }))).toBe(false);
    expect(bad((s) => (s.state.result = { winner: 'light', reason: 'luck' }))).toBe(false);
  });

  it('rejects more than nine pieces of a side', () => {
    const s = json(toSession('easy', 'light', midGame(), 5));
    s.state.board = s.state.board.map(() => 'light');
    s.state.inHand = { light: 0, dark: 9 };
    expect(isMillSession(s)).toBe(false);
  });

  it('rejects a running position nobody can continue', () => {
    // A removal pending with nothing of the opponent on the board to take.
    const nothing = { ...stateOf('LLL.....' + '........' + '........', 'light', { light: 6, dark: 9 }), pendingRemoval: true, millLine: [0, 1, 2] as [number, number, number] };
    expect(isMillSession(json(toSession('easy', 'light', nothing, 5)))).toBe(false);
    // The same with a dark piece to take is fine.
    const something = { ...nothing, board: stateOf('LLL.....' + 'D.......' + '........').board, inHand: { light: 6, dark: 8 } };
    expect(isMillSession(json(toSession('easy', 'light', something, 5)))).toBe(true);
  });
});
