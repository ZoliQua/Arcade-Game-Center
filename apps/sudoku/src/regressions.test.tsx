import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { SudokuGame } from './SudokuGame';
import { EMPTY_CELLS, PUZZLE, SOLUTION } from './test/fixture';
import { cell, key } from './test/ui';

vi.mock('./logic/generator', async () => {
  const f = await import('./test/fixture');
  return { generate: () => ({ puzzle: [...f.PUZZLE], solution: [...f.SOLUTION] }) };
});

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (el: Element) => act(() => void fireEvent.click(el));
const press = (k: string) => act(() => key(k));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const padDigit = (d: number) => screen.getByRole('button', { name: `Digit ${d}` }) as HTMLButtonElement;
/** A mouse press focuses the control (browsers focus on pointer down), then the click. */
const mouseClick = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { button: 0 });
    fireEvent.click(el);
  });
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));

function start() {
  const view = render(<SudokuGame />);
  press(' ');
  return view;
}

describe('number pad', () => {
  it('a digit with nine copies on the grid stays enabled while one of them is wrong', () => {
    const { container } = start();
    // the one digit still missing most often: fill every copy of it but one, then put it once more in a wrong cell
    const d = SOLUTION[EMPTY_CELLS[0]];
    const homes = EMPTY_CELLS.filter((c) => SOLUTION[c] === d);
    const stranger = EMPTY_CELLS.find((c) => SOLUTION[c] !== d)!;
    for (const c of homes.slice(1)) {
      click(cell(container, c));
      press(String(d));
    }
    click(cell(container, stranger));
    press(String(d));
    expect(container.querySelectorAll(`[data-value="${d}"]`)).toHaveLength(9);
    expect(padDigit(d).disabled).toBe(false);
    click(cell(container, homes[0]));
    click(padDigit(d));
    expect(cell(container, homes[0]).dataset.value).toBe(String(d));
  });

  it('with the check off no digit is ever disabled (that would tell the ninth copy is right)', () => {
    const { container } = start();
    const d = PUZZLE.find((v) => v !== 0)!;
    for (const c of EMPTY_CELLS.filter((x) => SOLUTION[x] === d)) {
      click(cell(container, c));
      press(String(d));
    }
    expect(padDigit(d).disabled).toBe(false);
  });

  it('with the check on a digit is used up once all nine copies are right; in notes mode it never is', () => {
    const { container } = start();
    click(button('Check mistakes'));
    const d = PUZZLE.find((v) => v !== 0)!;
    for (const c of EMPTY_CELLS.filter((x) => SOLUTION[x] === d)) {
      click(cell(container, c));
      press(String(d));
    }
    expect(padDigit(d).disabled).toBe(true);
    press('n');
    expect(padDigit(d).disabled).toBe(false);
  });
});

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts and leaves the clicked mistake-check button alone', () => {
    render(<SudokuGame />);
    const check = button('Check mistakes');
    mouseClick(check);
    mouseClick(check); // back off; focus stays on it
    keyOn(check, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(check.getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).not.toBe(check);
  });

  it('a button reached with the keyboard keeps Space', () => {
    render(<SudokuGame />);
    const check = button('Check mistakes');
    act(() => check.focus());
    keyOn(check, ' ');
    expect(screen.getByRole('dialog', { name: 'Sudoku' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a grid cell', () => {
    const { container } = start();
    let last: HTMLElement = cell(container, 0);
    for (const c of EMPTY_CELLS) {
      last = cell(container, c);
      mouseClick(last);
      press(String(SOLUTION[c]));
    }
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
    keyOn(last, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, EMPTY_CELLS[0]).dataset.value).toBe('0');
  });

  it('Enter on the confirm card confirms after a click on a difficulty button', () => {
    const { container } = start();
    click(cell(container, EMPTY_CELLS[0]));
    press('4');
    const hard = button('Hard');
    mouseClick(hard);
    expect(screen.getByRole('dialog', { name: /new puzzle/i })).toBeTruthy();
    keyOn(hard, 'Enter');
    // confirmed: a new Hard puzzle waits on its start card
    expect(screen.queryByRole('dialog', { name: /new puzzle/i })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Sudoku' })).toBeTruthy();
    expect(button('Hard').getAttribute('aria-pressed')).toBe('true');
    expect(cell(container, EMPTY_CELLS[0]).dataset.value).toBe('0');
  });
});

/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  it('P then Space resumes while a cell has keyboard focus', () => {
    start();
    keyActive('ArrowRight'); // the cursor focuses a cell
    expect(document.activeElement?.hasAttribute('data-cell')).toBe(true);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-cell')).toBe(true);
  });

  // Enter on a keyboard-focused difficulty button opens "New puzzle?"; the next Enter confirms it (no re-click).
  it('Enter confirms the new-puzzle card opened with the keyboard from a difficulty button', () => {
    const { container } = start();
    click(cell(container, EMPTY_CELLS[0]));
    press('4');
    const hard = button('Hard');
    act(() => hard.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(hard, { key: 'Enter' });
      fireEvent.click(hard);
    });
    expect(screen.getByRole('dialog', { name: /new puzzle/i })).toBeTruthy();
    expect((hard as HTMLButtonElement).disabled).toBe(true);
    expect((button('Check mistakes') as HTMLButtonElement).disabled).toBe(true);
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: /new puzzle/i })).toBeNull();
    expect(button('Hard').getAttribute('aria-pressed')).toBe('true');
    expect(cell(container, EMPTY_CELLS[0]).dataset.value).toBe('0');
  });

  it('a setup button that had keyboard focus and is then clicked gives Space to the card', () => {
    render(<SudokuGame />);
    const check = button('Check mistakes');
    act(() => check.focus());
    act(() => {
      fireEvent.pointerDown(check, { button: 0 });
      fireEvent.pointerUp(check, { button: 0 });
      fireEvent.click(check);
    });
    keyOn(check, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(check.getAttribute('aria-pressed')).toBe('true');
  });
});
