import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DEMO_PAIR_MS, MahjongDemo } from './MahjongDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-25T09:30:00Z'));
});
afterEach(() => vi.useRealTimers());

const root = (c: HTMLElement) => c.querySelector<HTMLElement>('.arc-demo')!;
const left = (c: HTMLElement) => Number(root(c).dataset.tiles);
const round = (c: HTMLElement) => Number(root(c).dataset.round);
const tick = () => act(() => void vi.advanceTimersByTime(DEMO_PAIR_MS));

describe('<MahjongDemo />', () => {
  it('uses the bridge layout and takes one free pair per 700 ms', () => {
    const { container } = render(<MahjongDemo />);
    expect(DEMO_PAIR_MS).toBe(700);
    expect(root(container).getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    const total = left(container);
    expect(total).toBe(root(container).querySelectorAll('[data-tile]').length);
    expect(root(container).dataset.layout).toBe('bridge');
    act(() => void vi.advanceTimersByTime(DEMO_PAIR_MS - 1));
    expect(left(container)).toBe(total);
    act(() => void vi.advanceTimersByTime(1));
    expect(left(container)).toBe(total - 2);
    expect(root(container).querySelectorAll('[data-tile]')).toHaveLength(total - 2);
    tick();
    expect(left(container)).toBe(total - 4);
  });

  it('removes only free matching pairs and, once cleared, redeals and goes on, writing nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<MahjongDemo />);
    const total = left(container);
    for (let i = 0; i < total / 2 + 8 && round(container) === 0; i += 1) {
      const before = left(container);
      tick();
      if (round(container) === 0) expect(left(container)).toBe(before - 2);
    }
    expect(round(container)).toBe(1);
    expect(left(container)).toBeGreaterThan(total - 4);
    expect(readStats('mahjong').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('never gets stuck: a pair is always available or the board is redealt', () => {
    const { container } = render(<MahjongDemo />);
    let rounds = 0;
    for (let i = 0; i < 400 && rounds < 3; i += 1) {
      tick();
      rounds = round(container);
    }
    expect(rounds).toBeGreaterThanOrEqual(3);
  });

  it('follows dental mode', () => {
    applyDental(true, { silent: true });
    const { container } = render(<MahjongDemo />);
    const arts = Array.from(container.querySelectorAll<SVGElement>('svg[data-art]')).map((s) => s.dataset.art!);
    expect(arts.length).toBeGreaterThan(10);
    for (const a of arts) expect(a).toMatch(/^(incisor|molar|canine)-|^d-/);
  });

  it('freezes when inactive and goes on when active again', () => {
    const { container, rerender } = render(<MahjongDemo active={false} />);
    const first = left(container);
    act(() => void vi.advanceTimersByTime(10_000));
    expect(left(container)).toBe(first);
    rerender(<MahjongDemo active />);
    tick();
    expect(left(container)).toBe(first - 2);
  });
});
