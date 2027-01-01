import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MillGame } from './MillGame';
import { key, lastMoveFixture, point, saveGame } from './test/mill';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(true);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tap = (el: Element) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.click(el);
  });

function started() {
  const view = render(<MillGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('Mill touch controls', () => {
  it('the board sits in a tap frame and has 24 points', () => {
    const { container } = render(<MillGame />);
    expect(screen.getByTestId('mill-frame').classList.contains('arc-board-tap')).toBe(true);
    expect(screen.getByTestId('mill-frame').contains(screen.getByTestId('mill-board'))).toBe(true);
    expect(container.querySelectorAll('[data-point]')).toHaveLength(24);
  });

  it('a tap on a point places a piece', () => {
    const { container } = started();
    tap(point(container, 5));
    expect(point(container, 5).dataset.piece).toBe('light');
  });

  it('a tap on an occupied point plays nothing', () => {
    const { container } = started();
    tap(point(container, 5));
    tap(point(container, 5));
    expect(point(container, 5).dataset.piece).toBe('light');
    expect(container.querySelectorAll('[data-piece]')).toHaveLength(1);
  });

  it('taps select, move and remove', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resume' })));
    tap(point(container, 3));
    tap(point(container, 2));
    tap(point(container, 20));
    expect(point(container, 20).dataset.piece).toBeUndefined();
  });

  it('shows touch help instead of the key list', () => {
    render(<MillGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a point');
    expect(screen.queryByText('Move along the lines')).toBeNull();
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<MillGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
