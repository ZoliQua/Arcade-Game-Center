import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { ReversiGame } from './ReversiGame';
import { cell, key } from './test/reversi';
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
  const view = render(<ReversiGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('Reversi touch controls', () => {
  it('the board sits in a tap frame and has 64 squares', () => {
    const { container } = render(<ReversiGame />);
    expect(screen.getByTestId('reversi-frame').classList.contains('arc-board-tap')).toBe(true);
    expect(screen.getByTestId('reversi-frame').contains(screen.getByTestId('reversi-board'))).toBe(true);
    expect(container.querySelectorAll('[data-sq]')).toHaveLength(64);
  });

  it('a tap on a dot plays it', () => {
    const { container } = started();
    tap(cell(container, 2, 3));
    expect(cell(container, 2, 3).dataset.disc).toBe('dark');
    expect(cell(container, 3, 3).dataset.disc).toBe('dark');
  });

  it('a tap on an illegal square plays nothing', () => {
    const { container } = started();
    tap(cell(container, 0, 0));
    expect(cell(container, 0, 0).dataset.disc).toBeUndefined();
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*0/);
  });

  it('shows touch help instead of the key list', () => {
    render(<ReversiGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a dot');
    expect(screen.queryByText('Move the cursor')).toBeNull();
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<ReversiGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
