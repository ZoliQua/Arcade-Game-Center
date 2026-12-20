import { describe, expect, it } from 'vitest';
import { FILLED, EMPTY, SOLUTION } from '../test/fixture';
import { HISTORY_CAP, initPlay, playReducer, strokeMarks, type PlayState } from './play';

const fresh = (check = false) => initPlay('heart', 100, check);
const act = (s: PlayState, a: Parameters<typeof playReducer>[1]) => playReducer(s, a);
const stroke = (s: PlayState, cells: number[], tool: 'fill' | 'cross') => act(s, { type: 'stroke', cells, tool, solution: SOLUTION });

describe('strokes', () => {
  it('the first cell decides: empty start fills the whole stroke, crosses included', () => {
    let s = stroke(fresh(), [0, 1], 'cross');
    expect(s.marks.slice(0, 2)).toEqual([2, 2]);
    s = stroke(s, [1, 2, 3], 'fill'); // first cell is a cross -> fill (not clear)
    expect(s.marks.slice(0, 4)).toEqual([2, 1, 1, 1]);
  });
  it('REVIEW FOCUS: dragging over mixed cells applies the first cell action to all; one undo reverts all', () => {
    let s = stroke(fresh(), [11, 12], 'fill'); // 11 and 12 filled
    s = stroke(s, [10, 11, 12, 13], 'fill'); // first (10) empty -> fill all
    expect(s.marks.slice(10, 14)).toEqual([1, 1, 1, 1]);
    const filledBefore = s;
    s = stroke(s, [11, 10, 12, 13], 'fill'); // first (11) filled -> clear all
    expect(s.marks.slice(10, 14)).toEqual([0, 0, 0, 0]);
    s = act(s, { type: 'undo' });
    expect(s.marks).toEqual(filledBefore.marks);
    s = act(s, { type: 'undo' });
    expect(s.marks.slice(10, 14)).toEqual([0, 1, 1, 0]);
    expect(s.history).toHaveLength(1);
  });
  it('clearing only removes the tool\'s own mark', () => {
    let s = stroke(fresh(), [0], 'fill');
    s = stroke(s, [1], 'cross');
    s = stroke(s, [0, 1], 'fill'); // first is filled -> clear fills only; the cross stays
    expect(s.marks.slice(0, 2)).toEqual([0, 2]);
  });
  it('a stroke that changes nothing is not an undo step', () => {
    const s = stroke(fresh(), [0], 'cross');
    const same = stroke(stroke(s, [0], 'cross'), [], 'fill');
    expect(same.history).toHaveLength(2); // clear counted, empty stroke not
    expect(stroke(fresh(), [], 'fill').history).toHaveLength(0);
  });
  it('strokeMarks is pure', () => {
    const m = fresh().marks;
    expect(strokeMarks(m, [3], 'fill')[3]).toBe(1);
    expect(m[3]).toBe(0);
  });
  it('caps the history', () => {
    let s = fresh();
    for (let i = 0; i < HISTORY_CAP + 20; i++) s = stroke(s, [EMPTY[i % 2]], 'cross');
    expect(s.history.length).toBe(HISTORY_CAP);
  });
});

describe('solving and mistakes', () => {
  it('solved when the filled set equals the picture, crosses ignored', () => {
    let s = stroke(fresh(), EMPTY.slice(0, 5), 'cross');
    for (const c of FILLED.slice(0, -1)) s = stroke(s, [c], 'fill');
    expect(s.solved).toBe(false);
    s = stroke(s, [FILLED[FILLED.length - 1]], 'fill');
    expect(s.solved).toBe(true);
  });
  it('an extra fill prevents solving; removing it solves', () => {
    let s = stroke(fresh(), [EMPTY[0]], 'fill');
    s = stroke(s, FILLED, 'fill');
    expect(s.solved).toBe(false);
    s = stroke(s, [EMPTY[0]], 'fill');
    expect(s.solved).toBe(true);
  });
  it('wrong fills count as mistakes only with the check on; wrong crosses never', () => {
    const off = stroke(fresh(false), [EMPTY[0]], 'fill');
    expect(off.mistakes).toBe(0);
    let on = stroke(fresh(true), [EMPTY[0], EMPTY[1]], 'fill');
    expect(on.mistakes).toBe(2);
    on = stroke(on, [FILLED[0]], 'cross'); // crossing a cell that should be filled
    expect(on.mistakes).toBe(2);
    on = stroke(on, [FILLED[1]], 'fill');
    expect(on.mistakes).toBe(2);
    on = act(on, { type: 'undo' });
    expect(on.mistakes).toBe(2); // undo gives no refund
  });
  it('checkOn charges every wrong filled cell (crosses are free) and turns the check on', () => {
    let s = stroke(fresh(), [EMPTY[0], EMPTY[1], FILLED[0]], 'fill');
    s = stroke(s, [EMPTY[2]], 'cross');
    expect(s.mistakes).toBe(0);
    const on = act(s, { type: 'checkOn', solution: SOLUTION });
    expect(on.mistakeCheck).toBe(true);
    expect(on.mistakes).toBe(2);
    expect(on.marks).toBe(s.marks);
    expect(on.history).toBe(s.history);
    expect(act(on, { type: 'checkOn', solution: SOLUTION })).toBe(on); // already on
    const off = act(on, { type: 'setMistakeCheck', on: false });
    expect(off.mistakes).toBe(2); // off is free
    expect(act(off, { type: 'checkOn', solution: SOLUTION }).mistakes).toBe(4); // on again charges again
  });
  it('setMistakeCheck toggles', () => {
    expect(act(fresh(), { type: 'setMistakeCheck', on: true }).mistakeCheck).toBe(true);
  });
  it('nothing happens after solving', () => {
    let s = stroke(fresh(), FILLED, 'fill');
    expect(s.solved).toBe(true);
    s = stroke(s, [EMPTY[0]], 'fill');
    expect(s.marks[EMPTY[0]]).toBe(0);
  });
});

describe('hint', () => {
  it('fixes a wrong fill first (it becomes a cross), costing one hint', () => {
    let s = stroke(fresh(), [EMPTY[3]], 'fill');
    s = act(s, { type: 'hint', solution: SOLUTION });
    expect(s.marks[EMPTY[3]]).toBe(2);
    expect(s.marks[FILLED[0]]).toBe(0);
    expect(s.hints).toBe(1);
  });
  it('otherwise fills the first undecided filled cell (also over a cross)', () => {
    let s = stroke(fresh(), [FILLED[0]], 'cross');
    s = act(s, { type: 'hint', solution: SOLUTION });
    expect(s.marks[FILLED[0]]).toBe(1);
    expect(s.hints).toBe(1);
    s = act(s, { type: 'hint', solution: SOLUTION });
    expect(s.marks[FILLED[1]]).toBe(1);
    s = act(s, { type: 'undo' });
    expect(s.marks[FILLED[1]]).toBe(0);
  });
  it('is a no-op when the picture is complete or solved', () => {
    const s = stroke(fresh(), FILLED, 'fill');
    expect(act(s, { type: 'hint', solution: SOLUTION })).toBe(s);
  });
});
