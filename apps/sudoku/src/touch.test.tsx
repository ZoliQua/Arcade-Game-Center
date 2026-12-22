import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { SudokuGame } from './SudokuGame';
import { EMPTY_CELLS, SOLUTION } from './test/fixture';
import { setCoarsePointer } from './test/touchEnv';
import { cell, key } from './test/ui';

vi.mock('./logic/generator', async () => {
  const f = await import('./test/fixture');
  return { generate: () => ({ puzzle: [...f.PUZZLE], solution: [...f.SOLUTION] }) };
});

const [A] = EMPTY_CELLS;
const tap = (el: Element) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.click(el);
  });
const pad = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function started(coarse: boolean) {
  setCoarsePointer(coarse);
  const view = render(<SudokuGame />);
  act(() => key(' '));
  return view;
}

describe('Sudoku touch controls', () => {
  it('the number pad enters the selected digit', () => {
    const { container } = started(true);
    tap(cell(container, A));
    tap(pad(`Digit ${SOLUTION[A]}`));
    expect(cell(container, A).dataset.value).toBe(String(SOLUTION[A]));
    tap(pad('Erase'));
    expect(cell(container, A).dataset.value).toBe('0');
  });

  it('the note toggle works by touch and shows its state as text, not colour alone', () => {
    const { container } = started(true);
    tap(cell(container, A));
    const toggle = pad('Notes mode');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.querySelector('[data-testid="notes-state"]')?.textContent).toBe('Off');
    expect(toggle.dataset.active).toBeUndefined();
    tap(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.querySelector('[data-testid="notes-state"]')?.textContent).toBe('On');
    expect(toggle.dataset.active).toBe('true');
    tap(pad('Digit 2'));
    tap(pad('Digit 6'));
    expect(cell(container, A).dataset.notes).toBe('26');
    expect(cell(container, A).dataset.value).toBe('0');
  });

  it('the note toggle is on a mouse device too, and N and the button stay in step', () => {
    const { container } = started(false);
    act(() => void fireEvent.click(cell(container, A)));
    const toggle = pad('Notes mode');
    expect(toggle.getAttribute('aria-keyshortcuts')).toBe('N');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    act(() => key('n'));
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.querySelector('[data-testid="notes-state"]')?.textContent).toBe('On');
    act(() => void fireEvent.click(toggle));
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(pad('Digit 1')).toBeTruthy();
  });

  it('with the mistake check on, the pad greys out a digit once all nine are placed', () => {
    const { container } = started(true);
    tap(screen.getByRole('button', { name: 'Check mistakes' }));
    for (const c of EMPTY_CELLS.filter((c) => SOLUTION[c] === 1)) {
      tap(cell(container, c));
      tap(pad('Digit 1'));
    }
    expect((pad('Digit 1') as HTMLButtonElement).disabled).toBe(true);
  });

  it('the board sits in a tap frame', () => {
    started(true);
    expect(screen.getByTestId('sudoku-frame').classList.contains('arc-board-tap')).toBe(true);
  });
});
