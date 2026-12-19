import { describe, expect, it } from 'vitest';
import { cluesOf } from '../logic/clues';
import { lineSolve } from '../logic/lineSolver';
import { DENTAL_PICTURES } from './dental';
import { NORMAL_PICTURES } from './normal';
import { SIZES, type Picture } from './types';

const SETS: [string, Picture[]][] = [
  ['normal', NORMAL_PICTURES],
  ['dental', DENTAL_PICTURES],
];

describe.each(SETS)('%s pictures', (_name, set) => {
  it('has at least 12 pictures of every size', () => {
    for (const size of SIZES) expect(set.filter((p) => p.size === size).length).toBeGreaterThanOrEqual(12);
  });

  it('has unique ids and distinct pictures', () => {
    expect(new Set(set.map((p) => p.id)).size).toBe(set.length);
    expect(new Set(set.map((p) => p.rows.join('/'))).size).toBe(set.length);
  });

  it.each(set.map((p) => [p.id, p] as const))('%s is well formed and line-solvable', (_id, p) => {
    expect(SIZES).toContain(p.size);
    expect(p.rows).toHaveLength(p.size);
    for (const row of p.rows) expect(row).toMatch(new RegExp(`^[#.]{${p.size}}$`));
    for (const lang of ['en', 'hu', 'de'] as const) expect(p.names[lang].trim()).not.toBe('');
    const filled = p.rows.join('').split('').filter((c) => c === '#').length / (p.size * p.size);
    expect(filled).toBeGreaterThan(0.25);
    expect(filled).toBeLessThan(0.8);
    const solved = lineSolve(cluesOf(p.rows), p.size);
    expect(solved?.map((r) => r.map((c) => (c ? '#' : '.')).join(''))).toEqual(p.rows);
  });
});

it('ids do not clash between the two sets', () => {
  const ids = [...NORMAL_PICTURES, ...DENTAL_PICTURES].map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
});
