import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DEMO_NOTES_MS, DEMO_RESTART_MS, DEMO_STEP_MS, SudokuDemo } from './SudokuDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const cells = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-cell]'));
const filled = (c: HTMLElement) => cells(c).filter((el) => el.dataset.value !== '0').length;
const snapshot = (c: HTMLElement) => cells(c).map((el) => `${el.dataset.value}/${el.dataset.notes}`).join(',');
/** In small acts: a timer's effect re-arms the next one only after React flushes. */
const advance = (ms: number) => {
  for (let t = 0; t < ms; t += 50) act(() => void vi.advanceTimersByTime(Math.min(50, ms - t)));
};
/** One placement at a time until the grid is full (an easy puzzle has at most 60 empty cells). */
function solveToEnd(c: HTMLElement) {
  for (let i = 0; i < 70 && filled(c) < 81; i++) advance(DEMO_STEP_MS);
}
const round = (c: HTMLElement) => Number(c.querySelector<HTMLElement>('[data-round]')!.dataset.round);

describe('<SudokuDemo />', () => {
  it('is decorative: hidden, no buttons, nothing focusable', () => {
    const { container } = render(<SudokuDemo />);
    expect(container.querySelector('.arc-demo')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(cells(container)).toHaveLength(81);
  });

  it('shows the pencil notes briefly, then places one digit per step until solved', () => {
    const { container } = render(<SudokuDemo />);
    const start = filled(container);
    expect(cells(container).some((el) => el.dataset.notes !== '')).toBe(true);
    advance(DEMO_NOTES_MS);
    expect(cells(container).every((el) => el.dataset.notes === '')).toBe(true);
    expect(filled(container)).toBe(start);
    advance(DEMO_STEP_MS);
    expect(filled(container)).toBe(start + 1);
    // The newest digit is marked by a shape, not only by colour.
    expect(container.querySelectorAll('[data-fresh="true"]')).toHaveLength(1);
    advance(DEMO_STEP_MS * 2);
    expect(filled(container)).toBe(start + 3);
    // Every filled digit agrees with a real sudoku: no row repeats a digit.
    for (let r = 0; r < 9; r++) {
      const row = cells(container).slice(r * 9, r * 9 + 9).map((el) => el.dataset.value).filter((v) => v !== '0');
      expect(new Set(row).size).toBe(row.length);
    }
    solveToEnd(container);
    expect(filled(container)).toBe(81);
  });

  it('then starts the next puzzle, writes nothing and records no stats', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<SudokuDemo />);
    expect(round(container)).toBe(0);
    advance(DEMO_NOTES_MS);
    solveToEnd(container);
    expect(filled(container)).toBe(81);
    advance(DEMO_RESTART_MS);
    expect(round(container)).toBe(1);
    expect(filled(container)).toBeLessThan(81);
    expect(readStats('sudoku').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<SudokuDemo />);
    expect(container.querySelector('[data-dental="on"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="sudoku-molar"]')).toHaveLength(9);
  });

  it('freezes when inactive', () => {
    const { container } = render(<SudokuDemo active={false} />);
    const first = snapshot(container);
    advance(10_000);
    expect(snapshot(container)).toBe(first);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('freezes when it turns inactive mid-run and carries on when active again', () => {
    const { container, rerender } = render(<SudokuDemo />);
    advance(DEMO_NOTES_MS + DEMO_STEP_MS * 2);
    const mid = snapshot(container);
    rerender(<SudokuDemo active={false} />);
    expect(vi.getTimerCount()).toBe(0);
    advance(10_000);
    expect(snapshot(container)).toBe(mid);
    rerender(<SudokuDemo active />);
    advance(DEMO_STEP_MS);
    expect(snapshot(container)).not.toBe(mid);
  });

  it('cleans its timer up on unmount', () => {
    const { unmount } = render(<SudokuDemo />);
    advance(DEMO_NOTES_MS);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
