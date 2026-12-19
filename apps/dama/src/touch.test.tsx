import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { DamaGame } from './DamaGame';
import { cell, key } from './test/dama';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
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
  const view = render(<DamaGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('Dáma board geometry', () => {
  it.each([
    ['8×8 Hungarian', 8],
    ['10×10 International', 10],
  ])('%s declares %i equal rows and columns, so empty rows stay square', (name, n) => {
    const { container } = render(<DamaGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name })));
    const board = container.querySelector<HTMLElement>('[data-size]')!;
    expect(board.style.gridTemplateRows).toBe(`repeat(${n}, 1fr)`);
    expect(board.style.getPropertyValue('--dama-n')).toBe(String(n));
    expect(board.children).toHaveLength(n * n);
  });
});

describe('Dáma touch controls', () => {
  it('the board sits in a tap frame', () => {
    const { container } = render(<DamaGame />);
    expect(screen.getByTestId('dama-frame').classList.contains('arc-board-tap')).toBe(true);
    expect(screen.getByTestId('dama-frame').contains(container.querySelector('[data-size]'))).toBe(true);
  });

  it('tap a piece, then a dot, moves it', () => {
    const { container } = started();
    tap(cell(container, 5, 0));
    expect(cell(container, 4, 1).dataset.target).toBe('true');
    tap(cell(container, 4, 1));
    expect(cell(container, 4, 1).dataset.piece).toBe('white');
  });

  it('a tap on a light-side dead square or an enemy piece only clears the selection', () => {
    const { container } = started();
    tap(cell(container, 5, 0));
    tap(cell(container, 2, 1));
    expect(cell(container, 5, 0).dataset.selected).toBeUndefined();
    expect(cell(container, 4, 1).dataset.target).toBeUndefined();
  });

  it('dragging a piece onto a dot moves it', () => {
    const { container } = started();
    const from = cell(container, 5, 2);
    const to = cell(container, 4, 3);
    act(() => {
      fireEvent.pointerDown(from, { pointerId: 1, pointerType: 'touch', button: 0 });
      fireEvent.pointerUp(to, { pointerId: 1, pointerType: 'touch', button: 0 });
    });
    expect(to.dataset.piece).toBe('white');
    expect(from.dataset.piece).toBeUndefined();
  });

  it('a drag onto a square that is no target moves nothing', () => {
    const { container } = started();
    const from = cell(container, 5, 2);
    act(() => {
      fireEvent.pointerDown(from, { pointerId: 1, pointerType: 'touch', button: 0 });
      fireEvent.pointerUp(cell(container, 3, 4), { pointerId: 1, pointerType: 'touch', button: 0 });
    });
    expect(from.dataset.piece).toBe('white');
    expect(cell(container, 3, 4).dataset.piece).toBeUndefined();
  });

  it('the 10×10 board asks for at least 34 px a square', () => {
    const { container } = render(<DamaGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: '10×10 International' })));
    expect(container.querySelector('[data-size="10"]')).toBeTruthy();
    // The minimum width (cells × 34 px) lives in the board CSS: `min-width: calc(var(--dama-n) * 34px)`.
    expect((container.querySelector('[data-size="10"]') as HTMLElement).style.getPropertyValue('--dama-n')).toBe('10');
  });

  it('shows touch help instead of the key list', () => {
    render(<DamaGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a piece, then a dot');
    expect(screen.queryByText('Move the cursor')).toBeNull();
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<DamaGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
