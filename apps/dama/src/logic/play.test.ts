import { describe, expect, it } from 'vitest';
import { initPlay, playReducer } from './play';
import { legalMoves } from './moves';
import { newGame } from './game';

const first = (p: ReturnType<typeof initPlay>) => legalMoves(p.game.board, p.game.toMove)[0]!;

describe('playReducer', () => {
  it('plays a move and remembers the last one', () => {
    const p = initPlay('hu8', 'easy');
    const m = first(p);
    const n = playReducer(p, { type: 'move', move: m, at: p.game.history.length });
    expect(n.game.toMove).toBe('black');
    expect(n.last).toEqual({ from: m.from, to: m.path[m.path.length - 1] });
  });
  it('ignores a stale move (history changed since) and moves after the game ended', () => {
    const p = initPlay('hu8', 'easy');
    const n = playReducer(p, { type: 'move', move: first(p), at: p.game.history.length });
    expect(playReducer(n, { type: 'ai', move: first(n), at: p.game.history.length })).toBe(n);
    const ended = playReducer(n, { type: 'resign' });
    expect(playReducer(ended, { type: 'ai', move: first(n), at: n.game.history.length })).toBe(ended);
  });
  it('undo (easy only) returns to before the human move, AI reply included', () => {
    let p = initPlay('hu8', 'easy');
    const start = p.game;
    p = playReducer(p, { type: 'move', move: first(p), at: 1 });
    p = playReducer(p, { type: 'ai', move: first(p), at: 2 });
    expect(p.game.history.length).toBe(3);
    p = playReducer(p, { type: 'undo' });
    expect(p.game).toEqual(start);
    expect(playReducer(p, { type: 'undo' })).toBe(p);
    const hard = playReducer(initPlay('hu8', 'hard'), { type: 'move', move: first(initPlay('hu8', 'hard')), at: 1 });
    expect(playReducer(hard, { type: 'undo' })).toBe(hard);
  });
  it('resign: vs the AI white (the human) loses; two players: the side to move loses', () => {
    expect(playReducer(initPlay('hu8', 'medium'), { type: 'resign' }).game.result).toEqual({ winner: 'black', reason: 'resigned' });
    let p = initPlay('hu8', 'pvp');
    p = playReducer(p, { type: 'move', move: first(p), at: 1 });
    expect(playReducer(p, { type: 'resign' }).game.result).toEqual({ winner: 'white', reason: 'resigned' });
  });
  it('agree ends in an agreed draw; new starts a fresh game', () => {
    const p = initPlay('intl10', 'hard');
    expect(playReducer(p, { type: 'agree' }).game.result).toEqual({ winner: null, reason: 'agreed' });
    const n = playReducer(p, { type: 'new', variant: 'hu8', opponent: 'easy' });
    expect(n).toMatchObject({ variant: 'hu8', opponent: 'easy', last: null, past: [] });
    expect(n.game).toEqual(newGame('hu8'));
  });
});
