import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DEMO_ACTION_MS, MillDemo } from './MillDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-30T09:30:00Z'));
});
afterEach(() => vi.useRealTimers());

const snapshot = (c: HTMLElement) =>
  Array.from(c.querySelectorAll<HTMLElement>('[data-point]'))
    .map((el) => el.dataset.piece?.[0] ?? '.')
    .join('');
const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const round = (c: HTMLElement) => Number(root(c).dataset.round);
const actions = (c: HTMLElement) => Number(root(c).dataset.actions);
const tick = () => act(() => void vi.advanceTimersByTime(DEMO_ACTION_MS));

describe('<MillDemo />', () => {
  it('plays 700 ms per action on the real engine, restarts after the result and writes nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<MillDemo />);
    expect(DEMO_ACTION_MS).toBe(700);
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(container.querySelectorAll('[data-point]')).toHaveLength(24);
    const first = snapshot(container);
    act(() => void vi.advanceTimersByTime(DEMO_ACTION_MS - 1));
    expect(actions(container)).toBe(0);
    act(() => void vi.advanceTimersByTime(1));
    expect(actions(container)).toBe(1);
    expect(snapshot(container)).not.toBe(first);
    for (let i = 0; i < 1500 && round(container) === 0; i += 1) tick();
    expect(round(container)).toBe(1);
    expect(actions(container)).toBeLessThanOrEqual(1);
    expect(readStats('mill').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('takes a removal as its own action after a mill', () => {
    const { container } = render(<MillDemo />);
    let sawRemoval = false;
    let last = container.querySelectorAll('[data-piece]').length;
    for (let i = 0; i < 400 && !sawRemoval; i += 1) {
      tick();
      const now = container.querySelectorAll('[data-piece]').length;
      if (now < last) sawRemoval = true;
      last = now;
    }
    expect(sawRemoval).toBe(true);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<MillDemo />);
    for (let i = 0; i < 4; i += 1) tick();
    expect(container.querySelectorAll('[data-testid="mill-piece-tooth"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-testid="mill-piece-decayed"]').length).toBeGreaterThan(0);
  });

  it('freezes when inactive and goes on when active again', () => {
    const { container, rerender } = render(<MillDemo active={false} />);
    const first = snapshot(container);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(snapshot(container)).toBe(first);
    expect(actions(container)).toBe(0);
    rerender(<MillDemo active />);
    tick();
    expect(snapshot(container)).not.toBe(first);
  });
});
