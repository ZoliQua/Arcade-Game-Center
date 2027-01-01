import { describe, expect, it } from 'vitest';
import { stateOf } from '../test/boards';
import { legalMoves, newGame, phaseOf, piecesOf, play, remove, removable, resign, type GameState } from './game';

/** Light 0, 4, 17, 20 against dark 6, 10, 12, 23: nobody can form a mill by shuffling 0<->1 and 10<->9. */
const shuffleStart = () => stateOf('L...L.D.' + '..D.D...' + '.L..L..D', 'light');

/** Play a list of placements (alternating sides) from the opening position. */
function placeAll(points: number[]): GameState {
  let s = newGame();
  for (const to of points) s = play(s, { from: null, to });
  return s;
}

describe('opening', () => {
  it('starts with light to move, 9 in hand each and 24 placements', () => {
    const s = newGame();
    expect(s.toMove).toBe('light');
    expect(s.inHand).toEqual({ light: 9, dark: 9 });
    expect(s.board.every((c) => c === null)).toBe(true);
    expect(legalMoves(s)).toHaveLength(24);
    expect(phaseOf(s, 'light')).toBe('place');
    expect(piecesOf(s, 'dark')).toBe(9);
  });

  it('places a piece, hands over the turn and records the move', () => {
    const s = play(newGame(), { from: null, to: 4 });
    expect(s.board[4]).toBe('light');
    expect(s.inHand.light).toBe(8);
    expect(s.toMove).toBe('dark');
    expect(s.lastMove).toEqual({ from: null, to: 4 });
    expect(legalMoves(s)).toHaveLength(23);
  });

  it('does not mutate the previous state', () => {
    const s = newGame();
    play(s, { from: null, to: 4 });
    expect(s.board[4]).toBeNull();
    expect(s.inHand.light).toBe(9);
  });
});

describe('mills and removal', () => {
  it('sets pendingRemoval when the third piece of a line is placed', () => {
    // light 0,1 ; dark 8,10 ; light closes 0-1-2
    const s = placeAll([0, 8, 1, 10, 2]);
    expect(s.pendingRemoval).toBe(true);
    expect(s.millLine).toEqual([0, 1, 2]);
    expect(s.toMove).toBe('light');
    expect(legalMoves(s)).toEqual([]);
  });

  it('a mill with nothing of the opponent on the board passes the turn', () => {
    const s0 = stateOf('LL......' + '........' + '........', 'light', { light: 7, dark: 9 });
    const s1 = play(s0, { from: null, to: 2 });
    expect(s1.millLine).toEqual([0, 1, 2]);
    expect(s1.pendingRemoval).toBe(false);
    expect(s1.toMove).toBe('dark');
    expect(s1.result).toBeNull();
  });

  it('refuses a move while a removal is pending', () => {
    const s = placeAll([0, 8, 1, 10, 2]);
    expect(() => play(s, { from: null, to: 5 })).toThrow();
  });

  it('removes a piece, passes the turn and keeps the mill marker', () => {
    const s = remove(placeAll([0, 8, 1, 10, 2]), 8);
    expect(s.board[8]).toBeNull();
    expect(s.pendingRemoval).toBe(false);
    expect(s.toMove).toBe('dark');
    expect(piecesOf(s, 'dark')).toBe(8);
    expect(s.millLine).toEqual([0, 1, 2]);
  });

  it('excludes pieces in a mill from removable', () => {
    // dark owns the mill 8-9-10 and a loose piece on 20; light just closed 0-1-2
    const base = stateOf('LLL.....DDD.....' + '....D...', 'light', { light: 0, dark: 0 });
    const s = { ...base, pendingRemoval: true, millLine: [0, 1, 2] as [number, number, number] };
    expect(removable(s)).toEqual([20]);
  });

  it('returns every opponent piece when all of them are in mills', () => {
    const base = stateOf('LLL.....DDD.....' + '........', 'light');
    const s = { ...base, pendingRemoval: true };
    expect(removable(s).sort((a, b) => a - b)).toEqual([8, 9, 10]);
    expect(() => remove(s, 8)).not.toThrow();
  });

  it('refuses to remove a protected piece, an own piece or an empty point', () => {
    const base = stateOf('LLL.....DDD.....' + '....D...', 'light');
    const s = { ...base, pendingRemoval: true };
    expect(() => remove(s, 8)).toThrow();
    expect(() => remove(s, 0)).toThrow();
    expect(() => remove(s, 12)).toThrow();
    expect(() => remove(newGame(), 3)).toThrow();
  });

  it('gives only one removal when one move closes two mills', () => {
    // light 0,1 / 3,4 ... moving a piece to 2 closes 0-1-2 and 2-3-4 at once
    const s0 = stateOf('LL.LL...' + 'D.D.D.D.' + '........', 'light', { light: 1, dark: 0 });
    const s1 = play(s0, { from: null, to: 2 });
    expect(s1.pendingRemoval).toBe(true);
    const s2 = remove(s1, 8);
    expect(s2.pendingRemoval).toBe(false);
    expect(s2.toMove).toBe('dark');
    expect(piecesOf(s2, 'dark')).toBe(3);
  });

  it('does not treat a piece that merely sits in an old mill as a new mill', () => {
    // light already has 0-1-2; sliding 4->5 forms nothing
    const s0 = stateOf('LLL.L...' + 'D.D.D.D.' + '........', 'light');
    const s1 = play(s0, { from: 4, to: 5 });
    expect(s1.pendingRemoval).toBe(false);
  });
});

describe('sliding and flying', () => {
  it('slides only along lines to empty points', () => {
    const s = stateOf('L.......' + 'D.......' + '........', 'light', { dark: 0 });
    const moves = legalMoves(s).map((m) => `${m.from}-${m.to}`).sort();
    expect(moves).toEqual(['0-1', '0-7']);
    expect(() => play(s, { from: 0, to: 2 })).toThrow();
  });

  it('lets a side with three pieces fly to every empty point while the 4-piece opponent only slides', () => {
    const board = 'L.L..L..' + '.D.D.D.D' + '........';
    const s = stateOf(board, 'light');
    expect(phaseOf(s, 'light')).toBe('fly');
    expect(phaseOf(s, 'dark')).toBe('move');
    const lightMoves = legalMoves(s);
    expect(lightMoves).toHaveLength(3 * (24 - 7));
    expect(lightMoves).toContainEqual({ from: 0, to: 23 });

    const d = stateOf(board, 'dark');
    const darkMoves = legalMoves(d);
    expect(darkMoves).not.toContainEqual({ from: 9, to: 23 });
    for (const m of darkMoves) expect(d.board[m.to]).toBeNull();
    expect(darkMoves.every((m) => m.from !== null)).toBe(true);
  });

  it('can fly across the board and form a mill', () => {
    const s1 = stateOf('LL..L...' + '..D.D.D.' + '....D...', 'light');
    expect(phaseOf(s1, 'light')).toBe('fly');
    const s2 = play(s1, { from: 4, to: 2 });
    expect(s2.pendingRemoval).toBe(true);
  });

  it('keeps placing before moving: in-hand pieces mean the place phase even with 3 on board', () => {
    const s = stateOf('LLL.....' + '........' + '........', 'light', { light: 2 });
    expect(phaseOf(s, 'light')).toBe('place');
  });
});

describe('game end', () => {
  it('ends with reason pieces when a removal leaves the opponent with 2', () => {
    const s0 = stateOf('LL......' + 'D.D.D...' + '........', 'light', { light: 1 });
    const s1 = remove(play(s0, { from: null, to: 2 }), 8);
    expect(piecesOf(s1, 'dark')).toBe(2);
    expect(s1.result).toEqual({ winner: 'light', reason: 'pieces' });
    expect(legalMoves(s1)).toEqual([]);
    expect(() => play(s1, { from: null, to: 5 })).toThrow();
  });

  it('counts pieces in hand: 2 on board plus 1 in hand is still alive', () => {
    const s0 = stateOf('LL......' + 'D.D.D...' + '........', 'light', { light: 1, dark: 1 });
    const s1 = remove(play(s0, { from: null, to: 2 }), 8);
    expect(piecesOf(s1, 'dark')).toBe(3);
    expect(s1.result).toBeNull();
    const s2 = stateOf('LL......' + 'D.D.....' + '........', 'light', { light: 1, dark: 1 });
    const s3 = remove(play(s2, { from: null, to: 2 }), 8);
    expect(piecesOf(s3, 'dark')).toBe(2);
    expect(s3.result?.reason).toBe('pieces');
  });

  it('ends with reason blocked when the side to move has no slide and nothing in hand', () => {
    // dark holds the four outer corners; light closes the cage by sliding 9 -> 1
    const s0 = stateOf('D.DLDLDL' + '.L......' + '........', 'light');
    expect(s0.result).toBeNull();
    const s1 = play(s0, { from: 9, to: 1 });
    expect(s1.pendingRemoval).toBe(false);
    expect(s1.result).toEqual({ winner: 'light', reason: 'blocked' });
  });

  it('is not blocked while the side can fly', () => {
    // dark has three pieces (0, 2, 4), all boxed in on the ring; after light closes the cage dark flies on
    const s0 = stateOf('D.D.D.LL' + '.L......' + '...L....', 'light');
    const s1 = play(s0, { from: 9, to: 1 });
    expect(s1.result).toBeNull();
    expect(phaseOf(s1, 'dark')).toBe('fly');
    expect(legalMoves(s1).length).toBeGreaterThan(0);
  });

  it('does not report blocked while a side still has pieces to place', () => {
    const s = stateOf('D.DLDLDL' + 'L.......' + '........', 'light', { dark: 1 });
    const s1 = play(s, { from: 8, to: 9 });
    expect(s1.result).toBeNull();
    expect(legalMoves(s1).every((m) => m.from === null)).toBe(true);
  });

  it('draws on the third occurrence of a position in the move phase', () => {
    let s = shuffleStart();
    const cycle = [
      { from: 0, to: 1 },
      { from: 10, to: 9 },
      { from: 1, to: 0 },
      { from: 9, to: 10 },
    ];
    for (let i = 0; i < 8; i++) {
      s = play(s, cycle[i % 4]);
      expect(s.result).toBeNull();
    }
    s = play(s, cycle[0]);
    expect(s.result).toEqual({ winner: null, reason: 'repetition' });
  });

  it('does not count repeated positions while pieces remain in hand', () => {
    let s = stateOf('L...L...' + '..D.D...' + '........', 'light', { light: 3, dark: 3 });
    s = play(s, { from: null, to: 20 });
    expect(s.seen).toEqual({});
  });

  it('draws after 100 quiet plies and a mill resets the counter', () => {
    const drawn = play({ ...shuffleStart(), quietMoves: 99 }, { from: 0, to: 1 });
    expect(drawn.result).toEqual({ winner: null, reason: 'quiet' });

    const withMill = stateOf('LL..L...' + 'D.D.D.D.' + '........', 'light');
    const m = play({ ...withMill, quietMoves: 99 }, { from: 4, to: 2 });
    expect(m.pendingRemoval).toBe(true);
    expect(m.quietMoves).toBe(0);
    expect(m.result).toBeNull();
  });

  it('counts a slide as one quiet ply and a placement as none', () => {
    expect(play(shuffleStart(), { from: 0, to: 1 }).quietMoves).toBe(1);
    const p = stateOf('L.......' + 'D.......' + '........', 'light', { light: 2, dark: 2 });
    expect(play({ ...p, quietMoves: 5 }, { from: null, to: 20 }).quietMoves).toBe(0);
  });

  it('rejects illegal moves', () => {
    const s = newGame();
    expect(() => play(s, { from: 0, to: 1 })).toThrow(); // nothing to slide while pieces are in hand
    expect(() => play(s, { from: null, to: 24 })).toThrow();
    const placed = play(s, { from: null, to: 4 });
    expect(() => play(placed, { from: null, to: 4 })).toThrow(); // occupied
    const sl = stateOf('L.......' + 'D.......' + '........', 'light');
    expect(() => play(sl, { from: 8, to: 9 })).toThrow(); // not own piece
    expect(() => play(sl, { from: 0, to: 2 })).toThrow(); // not adjacent
    expect(() => play(sl, { from: 0, to: 8 })).toThrow(); // occupied
  });

  it('allows resigning', () => {
    const s = resign(newGame(), 'light');
    expect(s.result).toEqual({ winner: 'dark', reason: 'resign' });
  });

  it('resigning a finished game changes nothing', () => {
    const done: GameState = { ...newGame(), result: { winner: 'light', reason: 'pieces' } };
    expect(resign(done, 'light')).toBe(done);
  });
});

describe('history', () => {
  it('keeps the position before each move for undo, without nested history', () => {
    const a = newGame();
    const b = play(a, { from: null, to: 3 });
    expect(b.history).toHaveLength(1);
    expect(b.history[0].board).toEqual(a.board);
    expect(b.history[0].toMove).toBe('light');
    expect(b.history[0].history).toEqual([]);
  });

  it('is capped at 60 entries, dropping the oldest', () => {
    const s0 = newGame();
    const marker = { ...s0, quietMoves: 7, history: [] };
    const filler = { ...s0, history: [] };
    const full = { ...s0, history: [marker, ...Array.from({ length: 59 }, () => filler)] };
    const s1 = play(full, { from: null, to: 3 });
    expect(s1.history).toHaveLength(60);
    expect(s1.history[0].quietMoves).toBe(0);
    expect(s1.history[59].board).toEqual(s0.board);
    for (const h of s1.history) expect(h.history).toEqual([]);
  });
});
