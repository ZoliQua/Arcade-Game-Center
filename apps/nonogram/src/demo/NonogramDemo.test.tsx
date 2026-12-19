import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, readStats } from '../arcade';
import { DENTAL_PICTURES } from '../pictures/dental';
import { NORMAL_PICTURES } from '../pictures/normal';
import { solutionOf } from '../pictures/sets';
import { DEMO_RESTART_MS, DEMO_STEP_MS, NonogramDemo } from './NonogramDemo';

beforeEach(() => {
  applyDental(false, { silent: true });
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const cells = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-cell]'));
const filled = (c: HTMLElement) => cells(c).filter((el) => el.dataset.mark === '1').length;
const done = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-phase]')!.dataset.phase === 'done';
const snapshot = (c: HTMLElement) => cells(c).map((el) => el.dataset.mark).join('');
const advance = (ms: number) => {
  for (let t = 0; t < ms; t += 50) act(() => void vi.advanceTimersByTime(Math.min(50, ms - t)));
};
const round = (c: HTMLElement) => Number(c.querySelector<HTMLElement>('[data-round]')!.dataset.round);
const pictureId = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-picture]')!.dataset.picture!;
const solutionFilled = (id: string) => solutionOf([...NORMAL_PICTURES, ...DENTAL_PICTURES].find((p) => p.id === id)!).filter((v) => v === 1).length;

describe('<NonogramDemo />', () => {
  it('is decorative: hidden, no buttons, nothing focusable, a 10 × 10 board with clues', () => {
    const { container } = render(<NonogramDemo />);
    expect(container.querySelector('.arc-demo')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('button, [tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(cells(container)).toHaveLength(100);
    expect(container.querySelectorAll('[data-clue-row]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-clue-col]')).toHaveLength(10);
    expect(filled(container)).toBe(0);
  });

  it('solves one line per step: marks only ever come from the picture, and it ends on the exact picture', () => {
    const { container } = render(<NonogramDemo />);
    const id = pictureId(container);
    const solution = solutionOf([...NORMAL_PICTURES, ...DENTAL_PICTURES].find((p) => p.id === id)!);
    advance(DEMO_STEP_MS);
    expect(filled(container)).toBeGreaterThanOrEqual(0);
    expect(container.querySelectorAll('[data-line="active"]').length).toBe(1);
    let last = snapshot(container);
    for (let i = 0; i < 80 && !done(container); i++) {
      advance(DEMO_STEP_MS);
      for (const el of cells(container)) {
        const i2 = Number(el.dataset.cell);
        if (el.dataset.mark === '1') expect(solution[i2], 'a filled cell is in the picture').toBe(1);
        if (el.dataset.mark === '2') expect(solution[i2], 'a cross is outside the picture').toBe(0);
      }
      last = snapshot(container);
    }
    expect(filled(container)).toBe(solutionFilled(id));
    cells(container).forEach((el) => expect(el.dataset.mark === '1').toBe(solution[Number(el.dataset.cell)] === 1));
    expect(last).toBe(snapshot(container));
  });

  it('is deterministic: two runs show the same frames', () => {
    const a = render(<NonogramDemo />);
    advance(DEMO_STEP_MS * 5);
    const first = snapshot(a.container);
    a.unmount();
    const b = render(<NonogramDemo />);
    advance(DEMO_STEP_MS * 5);
    expect(snapshot(b.container)).toBe(first);
  });

  it('steps every 400 ms', () => {
    expect(DEMO_STEP_MS).toBe(400);
    const { container } = render(<NonogramDemo />);
    advance(DEMO_STEP_MS - 50);
    expect(round(container)).toBe(0);
    expect(filled(container) + cells(container).filter((el) => el.dataset.mark === '2').length).toBe(0);
    advance(50);
    expect(filled(container) + cells(container).filter((el) => el.dataset.mark === '2').length).toBeGreaterThan(0);
  });

  it('then starts the next picture, writes nothing and records no stats', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { container } = render(<NonogramDemo />);
    const first = pictureId(container);
    const target = solutionFilled(first);
    for (let i = 0; i < 80 && !done(container); i++) advance(DEMO_STEP_MS);
    expect(filled(container)).toBe(target);
    advance(DEMO_RESTART_MS);
    expect(round(container)).toBe(1);
    expect(pictureId(container)).not.toBe(first);
    expect(filled(container)).toBe(0);
    expect(readStats('nonogram').plays).toBe(0);
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('follows dental mode: dental pictures and the dental palette', () => {
    applyDental(true, { silent: true });
    const { container } = render(<NonogramDemo />);
    expect(container.querySelector('[data-dental="on"]')).not.toBeNull();
    expect(DENTAL_PICTURES.some((p) => p.id === pictureId(container))).toBe(true);
  });

  it('freezes when inactive, and carries on when active again', () => {
    const { container, rerender } = render(<NonogramDemo active={false} />);
    const first = snapshot(container);
    advance(10_000);
    expect(snapshot(container)).toBe(first);
    expect(vi.getTimerCount()).toBe(0);
    rerender(<NonogramDemo active />);
    advance(DEMO_STEP_MS);
    expect(snapshot(container)).not.toBe(first);
    const mid = snapshot(container);
    rerender(<NonogramDemo active={false} />);
    expect(vi.getTimerCount()).toBe(0);
    advance(10_000);
    expect(snapshot(container)).toBe(mid);
  });

  it('cleans its timer up on unmount', () => {
    const { unmount } = render(<NonogramDemo />);
    advance(DEMO_STEP_MS);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
