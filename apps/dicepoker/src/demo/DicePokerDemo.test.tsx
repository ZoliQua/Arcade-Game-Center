import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DicePokerDemo } from './DicePokerDemo';
import { DEMO_ACTION_MS, DEMO_RESTART_MS, demoStep } from '../logic/demo';
import { rowScore, ROWS, sheetTotal } from '../logic/sheet';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-31T09:30:00Z'));
});
afterEach(() => vi.useRealTimers());

const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const round = (c: HTMLElement) => Number(root(c).dataset.round);
const actions = (c: HTMLElement) => Number(root(c).dataset.actions);
const faces = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-die]')).map((d) => d.dataset.face ?? '-').join('');
const filled = (c: HTMLElement) => c.querySelectorAll('[data-row][data-filled]').length;
const tick = () => act(() => void vi.advanceTimersByTime(DEMO_ACTION_MS));

describe('<DicePokerDemo />', () => {
  it('plays 700 ms per action, finishes a sheet of 13 rows, restarts and writes nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<DicePokerDemo />);
    expect(DEMO_ACTION_MS).toBe(700);
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, input, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(container.querySelectorAll('[data-die]')).toHaveLength(5);
    expect(faces(container)).toBe('-----');
    act(() => void vi.advanceTimersByTime(DEMO_ACTION_MS - 1));
    expect(actions(container)).toBe(0);
    act(() => void vi.advanceTimersByTime(1));
    expect(actions(container)).toBe(1);
    expect(faces(container)).toMatch(/^[1-6]{5}$/);
    // The sheet fills up row by row and is then complete.
    let maxFilled = 0;
    for (let i = 0; i < 400 && round(container) === 0; i += 1) {
      tick();
      maxFilled = Math.max(maxFilled, filled(container));
      if (filled(container) === 13) act(() => void vi.advanceTimersByTime(DEMO_RESTART_MS));
    }
    expect(maxFilled).toBe(13);
    expect(round(container)).toBe(1);
    expect(filled(container)).toBe(0);
    expect(readStats('dicepoker').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('is the medium AI on the real engine: held dice keep their faces and writes follow the dice', () => {
    let s = { dice: null, held: [false, false, false, false, false], rollsLeft: 3 as 0 | 1 | 2 | 3, holdShown: false, sheet: {}, rng: 1234 } as Parameters<typeof demoStep>[0];
    let turns = 0;
    for (let i = 0; i < 400 && turns < 13; i += 1) {
      const next = demoStep(s);
      if (s.dice && s.holdShown && next.dice && next.rollsLeft < s.rollsLeft && next.rollsLeft < 3) {
        s.held.forEach((h, k) => h && expect(next.dice![k]).toBe(s.dice![k]));
      }
      if (Object.keys(next.sheet).length > Object.keys(s.sheet).length) {
        const row = ROWS.find((r) => next.sheet[r] !== undefined && s.sheet[r] === undefined)!;
        expect(next.sheet[row]).toBe(rowScore(row, s.dice!));
        turns += 1;
      }
      s = next;
    }
    expect(turns).toBe(13);
    expect(sheetTotal(s.sheet)).toBeGreaterThan(100);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<DicePokerDemo />);
    tick();
    expect(root(container).dataset.dental).toBe('true');
    expect(container.querySelectorAll('[data-testid="die-pip-tooth"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-testid="die-pip"]')).toHaveLength(0);
  });

  it('freezes when inactive and goes on when active again', () => {
    const { container, rerender } = render(<DicePokerDemo active={false} />);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(faces(container)).toBe('-----');
    expect(actions(container)).toBe(0);
    rerender(<DicePokerDemo active />);
    tick();
    expect(actions(container)).toBe(1);
    expect(faces(container)).not.toBe('-----');
  });

  it('cleans its timer up on unmount', () => {
    const { unmount } = render(<DicePokerDemo />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
