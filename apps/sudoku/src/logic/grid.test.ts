import { describe, expect, it } from 'vitest';
import {
  BOXES,
  COLS,
  PEERS,
  ROWS,
  UNITS,
  boxOf,
  colOf,
  countGivens,
  formatGrid,
  isSolvedGrid,
  isValidGrid,
  parseGrid,
  rowOf,
} from './grid';

const PUZZLE = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

describe('grid', () => {
  it('maps cells to row, column and box', () => {
    expect([rowOf(0), colOf(0), boxOf(0)]).toEqual([0, 0, 0]);
    expect([rowOf(40), colOf(40), boxOf(40)]).toEqual([4, 4, 4]);
    expect([rowOf(80), colOf(80), boxOf(80)]).toEqual([8, 8, 8]);
    expect([rowOf(23), colOf(23), boxOf(23)]).toEqual([2, 5, 1]);
  });

  it('has 27 units of 9 distinct cells and 20 peers per cell', () => {
    expect(UNITS).toHaveLength(27);
    expect(ROWS[1]).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(COLS[2]).toEqual([2, 11, 20, 29, 38, 47, 56, 65, 74]);
    expect(BOXES[4]).toEqual([30, 31, 32, 39, 40, 41, 48, 49, 50]);
    for (const u of UNITS) expect(new Set(u).size).toBe(9);
    for (let c = 0; c < 81; c++) {
      expect(PEERS[c]).toHaveLength(20);
      expect(PEERS[c]).not.toContain(c);
    }
  });

  it('parses and formats 81-character strings with 0 or . for empty', () => {
    const g = parseGrid(PUZZLE);
    expect(g).toHaveLength(81);
    expect(g.slice(0, 5)).toEqual([5, 3, 0, 0, 7]);
    expect(parseGrid(PUZZLE.replace(/0/g, '.'))).toEqual(g);
    expect(formatGrid(g)).toBe(PUZZLE.replace(/0/g, '.'));
    expect(() => parseGrid('123')).toThrow();
    expect(() => parseGrid('x'.repeat(81))).toThrow();
  });

  it('counts givens and validates', () => {
    expect(countGivens(parseGrid(PUZZLE))).toBe(30);
    expect(isValidGrid(parseGrid(PUZZLE))).toBe(true);
    const dup = parseGrid(PUZZLE);
    dup[2] = 5; // second 5 in row 0
    expect(isValidGrid(dup)).toBe(false);
    expect(isValidGrid([1, 2, 3])).toBe(false);
    expect(isSolvedGrid(parseGrid(SOLUTION))).toBe(true);
    expect(isSolvedGrid(parseGrid(PUZZLE))).toBe(false);
  });
});
