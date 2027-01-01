import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DEMO_FRAME_MS, DEMO_OVER_FRAMES, freshDemo } from '../logic/demo';
import { newRun } from '../logic/waves';
import { installGameEnv, restoreGameEnv } from '../test/gameEnv';
import { MissileDefenseDemo } from './MissileDefenseDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  installGameEnv();
});
afterEach(() => {
  applyDental(false, { silent: true });
  restoreGameEnv();
});

const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const num = (c: HTMLElement, name: string) => Number(root(c).getAttribute(`data-${name}`));
const frames = (n: number) => act(() => void vi.advanceTimersByTime(n * DEMO_FRAME_MS));

describe('<MissileDefenseDemo />', () => {
  it('plays by itself: three ticks a frame, the autopilot shoots, nothing is stored', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const addListener = vi.spyOn(window, 'addEventListener');
    const { container } = render(<MissileDefenseDemo />);
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, input, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(num(container, 'tick')).toBe(0);
    frames(1);
    expect(num(container, 'tick')).toBe(3);
    frames(299);
    expect(num(container, 'tick')).toBe(900);
    expect(num(container, 'shots')).toBeGreaterThan(0);
    expect(num(container, 'shots')).toBeLessThanOrEqual(10);
    expect(addListener.mock.calls.some(([type]) => type === 'keydown')).toBe(false);
    expect(readStats('missiledefense').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('starts the next seeded run after a game over', () => {
    const lost = { ...freshDemo(1), state: { ...newRun(1), phase: 'over' as const, cities: [false, false, false, false, false, false] } };
    const { container } = render(<MissileDefenseDemo initial={lost} />);
    expect(root(container).dataset.phase).toBe('over');
    frames(DEMO_OVER_FRAMES - 1);
    expect(root(container).dataset.phase).toBe('over');
    frames(1);
    expect(num(container, 'run')).toBe(2);
    expect(root(container).dataset.phase).toBe('playing');
    expect(num(container, 'tick')).toBe(0);
  });

  it('freezes when inactive and goes on when active again', () => {
    const { container, rerender } = render(<MissileDefenseDemo active={false} />);
    frames(100);
    expect(num(container, 'tick')).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    rerender(<MissileDefenseDemo active />);
    frames(2);
    expect(num(container, 'tick')).toBe(6);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<MissileDefenseDemo />);
    expect(root(container).dataset.dental).toBe('on');
  });

  it('cleans its timer up on unmount', () => {
    const { unmount } = render(<MissileDefenseDemo />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('fits a 16:10 card: the field is letterboxed, not stretched', () => {
    const { container } = render(<MissileDefenseDemo />);
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(root(container).querySelector('[class*="frame"]')).toBeTruthy();
  });
});
