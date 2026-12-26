import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { ReversiDemo, DEMO_MOVE_MS } from './ReversiDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-24T09:30:00Z'));
});
afterEach(() => vi.useRealTimers());

const snapshot = (c: HTMLElement) =>
  Array.from(c.querySelectorAll<HTMLElement>('[data-sq]'))
    .map((el) => el.dataset.disc ?? '.')
    .join('');
const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const round = (c: HTMLElement) => Number(root(c).dataset.round);
const plies = (c: HTMLElement) => Number(root(c).dataset.plies);
const tick = () => act(() => void vi.advanceTimersByTime(DEMO_MOVE_MS));

describe('<ReversiDemo />', () => {
  it('plays by itself on the real engine, restarts after the result and writes nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<ReversiDemo />);
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(container.querySelectorAll('[data-sq]')).toHaveLength(64);
    const first = snapshot(container);
    tick();
    expect(plies(container)).toBe(1);
    expect(snapshot(container)).not.toBe(first);
    // One move per 600 ms; far more moves later a game has ended and round 2 has started.
    for (let i = 0; i < 400 && round(container) === 0; i += 1) tick();
    expect(round(container)).toBe(1);
    expect(plies(container)).toBeLessThanOrEqual(1);
    expect(readStats('reversi').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('opens every round differently: random plies, then the (deterministic) medium AI', () => {
    const { container } = render(<ReversiDemo />);
    const openings = new Set<string>();
    let seen = -1;
    for (let i = 0; i < 1200 && openings.size < 4; i += 1) {
      tick();
      if (plies(container) === 5 && round(container) !== seen) {
        seen = round(container);
        openings.add(snapshot(container));
      }
    }
    expect(openings.size).toBeGreaterThanOrEqual(3);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<ReversiDemo />);
    expect(container.querySelectorAll('[data-testid="reversi-disc-tooth"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-testid="reversi-disc-decayed"]')).toHaveLength(2);
  });

  it('freezes when inactive and goes on when active again', () => {
    const { container, rerender } = render(<ReversiDemo active={false} />);
    const first = snapshot(container);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(snapshot(container)).toBe(first);
    rerender(<ReversiDemo active />);
    tick();
    expect(snapshot(container)).not.toBe(first);
  });
});
