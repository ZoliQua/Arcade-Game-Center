import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DamaDemo, DEMO_MOVE_MS } from './DamaDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const snapshot = (c: HTMLElement) =>
  Array.from(c.querySelectorAll<HTMLElement>('[data-sq]'))
    .map((el) => el.dataset.piece ?? '.')
    .join(',');

describe('<DamaDemo />', () => {
  it('plays by itself on the real engine, starts new games and writes nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<DamaDemo />);
    expect(container.querySelector('.arc-demo')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    const first = snapshot(container);
    expect(container.querySelectorAll('[data-sq]')).toHaveLength(32);
    act(() => void vi.advanceTimersByTime(DEMO_MOVE_MS * 3));
    expect(snapshot(container)).not.toBe(first);
    // Many moves later a game has ended and the next round (the other rule set) has started.
    let sawRestart = false;
    for (let i = 0; i < 3000 && !sawRestart; i += 1) {
      act(() => void vi.advanceTimersByTime(DEMO_MOVE_MS));
      sawRestart = container.querySelectorAll('[data-sq]').length === 50;
    }
    expect(sawRestart).toBe(true);
    expect(readStats('dama').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<DamaDemo />);
    expect(container.querySelectorAll('[data-testid="dama-piece-tooth"]')).toHaveLength(12);
  });

  it('freezes when inactive', () => {
    const { container } = render(<DamaDemo active={false} />);
    const first = snapshot(container);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(snapshot(container)).toBe(first);
  });
});
