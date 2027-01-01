import { describe, expect, it } from 'vitest';
import { stateOf } from '../test/boards';
import { ADJACENT, MILLS } from './board';
import { neighbourToward, pointName, POINT_XY } from './layout';
import { initPlay, playReducer, statsSide } from './play';

describe('layout', () => {
  it('names the corners in board notation', () => {
    expect(pointName(0)).toBe('a7');
    expect(pointName(4)).toBe('g1');
    expect(pointName(16)).toBe('c5');
  });

  it('puts every mill on one straight line', () => {
    for (const [a, b, c] of MILLS) {
      const [ax, ay] = POINT_XY[a];
      const [bx, by] = POINT_XY[b];
      const [cx, cy] = POINT_XY[c];
      expect((ax === bx && bx === cx) || (ay === by && by === cy)).toBe(true);
    }
  });

  it('arrows follow the lines to the neighbouring point', () => {
    expect(neighbourToward(0, 'right')).toBe(1);
    expect(neighbourToward(0, 'down')).toBe(7);
    expect(neighbourToward(0, 'up')).toBe(0);
    expect(neighbourToward(1, 'down')).toBe(9);
    expect(neighbourToward(9, 'down')).toBe(17);
    expect(neighbourToward(17, 'down')).toBe(17);
    for (let p = 0; p < 24; p++) {
      for (const dir of ['up', 'down', 'left', 'right'] as const) {
        const q = neighbourToward(p, dir);
        expect(q === p || ADJACENT[p].includes(q)).toBe(true);
      }
    }
  });
});

describe('playReducer', () => {
  it('ignores a move meant for an older revision', () => {
    const p = initPlay('easy', 'light');
    const next = playReducer(p, { type: 'move', move: { from: null, to: 0 }, rev: 0 });
    expect(next.rev).toBe(1);
    expect(playReducer(next, { type: 'ai', move: { from: null, to: 1 }, rev: 0 })).toBe(next);
  });

  it('lets the AI act only for its side and the human only for theirs', () => {
    const p = initPlay('medium', 'light');
    expect(playReducer(p, { type: 'ai', move: { from: null, to: 0 }, rev: 0 })).toBe(p);
    const q = initPlay('medium', 'dark');
    expect(playReducer(q, { type: 'move', move: { from: null, to: 0 }, rev: 0 })).toBe(q);
  });

  it('undo (easy) restores the position before the human move', () => {
    let p = initPlay('easy', 'light');
    p = playReducer(p, { type: 'move', move: { from: null, to: 0 }, rev: p.rev });
    p = playReducer(p, { type: 'ai', move: { from: null, to: 5 }, rev: p.rev });
    p = playReducer(p, { type: 'undo' });
    expect(p.game.board.every((c) => c === null)).toBe(true);
    expect(p.past).toHaveLength(0);
  });

  it('a removal must be pending, legal and by the right side', () => {
    const s = stateOf('LL......' + 'D.D.....' + '........', 'light', { light: 3, dark: 4 });
    let p = initPlay('pvp', 'light', s);
    p = playReducer(p, { type: 'move', move: { from: null, to: 2 }, rev: p.rev });
    expect(p.game.pendingRemoval).toBe(true);
    expect(playReducer(p, { type: 'remove', point: 0, rev: p.rev })).toBe(p);
    p = playReducer(p, { type: 'remove', point: 8, rev: p.rev });
    expect(p.game.board[8]).toBeNull();
    expect(p.game.toMove).toBe('dark');
  });

  it('a resignation loses for the human against the AI and for the side to move in two-player games', () => {
    expect(playReducer(initPlay('hard', 'dark'), { type: 'resign' }).game.result?.winner).toBe('light');
    expect(playReducer(initPlay('pvp', 'dark'), { type: 'resign' }).game.result?.winner).toBe('dark');
  });

  it('records two-player games from light, the first player', () => {
    expect(statsSide({ opponent: 'pvp', human: 'dark' })).toBe('light');
    expect(statsSide({ opponent: 'easy', human: 'dark' })).toBe('dark');
  });
});
