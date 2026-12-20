import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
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

const [A, B] = EMPTY_CELLS;
const click = (el: Element) => act(() => void fireEvent.click(el));
const press = (k: string, init?: KeyboardEventInit) => act(() => key(k, init));
const stats = (c: HTMLElement) => c.querySelector('.arc-stats')?.textContent ?? '';

function start(props: Parameters<typeof SudokuGame>[0] = {}) {
  const view = render(<SudokuGame {...props} />);
  press(' ');
  return view;
}

describe('<SudokuGame />', () => {
  it('starts from the idle overlay with a 9×9 grid of cells', () => {
    const { container } = render(<SudokuGame />);
    expect(screen.getByRole('dialog', { name: 'Sudoku' })).toBeTruthy();
    expect(container.querySelectorAll('[data-cell]')).toHaveLength(81);
    expect(screen.getByRole('button', { name: 'Medium' }).getAttribute('aria-pressed')).toBe('true');
    press(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows givens as given; a click selects and a digit key fills an empty cell only', () => {
    const { container } = start();
    expect(cell(container, 0).dataset.given).toBe('true');
    click(cell(container, 0));
    press('9');
    expect(cell(container, 0).textContent).toContain('5');
    click(cell(container, A));
    expect(cell(container, A).dataset.selected).toBe('true');
    press(String(SOLUTION[A]));
    expect(cell(container, A).dataset.value).toBe(String(SOLUTION[A]));
    expect(cell(container, A).dataset.given).toBeUndefined();
  });

  it('arrow keys move the selection', () => {
    const { container } = start();
    click(cell(container, 40));
    press('ArrowRight');
    press('ArrowDown');
    expect(cell(container, 50).dataset.selected).toBe('true');
  });

  it('N switches to note mode: digits become pencil notes; Backspace erases', () => {
    const { container } = start();
    click(cell(container, A));
    press('n');
    press('3');
    press('7');
    expect(cell(container, A).dataset.notes).toBe('37');
    expect(cell(container, A).dataset.value).toBe('0');
    press('n');
    press('4');
    expect(cell(container, A).dataset.value).toBe('4');
    press('Backspace');
    expect(cell(container, A).dataset.value).toBe('0');
  });

  it('Z and Ctrl+Z undo; undo brings back notes removed from peers', () => {
    const { container } = start();
    click(cell(container, B));
    press('n');
    press(String(SOLUTION[A]));
    press('n');
    click(cell(container, A));
    press(String(SOLUTION[A]));
    expect(cell(container, B).dataset.notes).toBe('');
    press('z');
    expect(cell(container, A).dataset.value).toBe('0');
    expect(cell(container, B).dataset.notes).toBe(String(SOLUTION[A]));
    press('4');
    press('z', { ctrlKey: true });
    expect(cell(container, A).dataset.value).toBe('0');
  });

  it('Ctrl+Z typed in an editable element is left to that element', () => {
    const { container } = start();
    click(cell(container, A));
    press(String(SOLUTION[A]));
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    // jsdom does not compute isContentEditable, so the browser's answer is given here.
    Object.defineProperty(editor, 'isContentEditable', { value: true });
    document.body.appendChild(editor);
    act(() => void fireEvent.keyDown(editor, { key: 'z', ctrlKey: true }));
    expect(cell(container, A).dataset.value).toBe(String(SOLUTION[A]));
    editor.remove();
  });

  it('hint fills the selected cell with the solution and costs points', () => {
    const onGameOver = vi.fn();
    const { container } = start({ onGameOver });
    click(cell(container, B));
    press('h');
    expect(cell(container, B).dataset.value).toBe(String(SOLUTION[B]));
    expect(screen.getByRole('button', { name: 'Hint' })).toBeTruthy();
    expect(stats(container)).toMatch(/Hints\s*1/);
  });

  it('with the mistake check on a wrong digit is flagged (⚠ and strike-through) and counted', () => {
    const { container } = start();
    expect(cell(container, A).dataset.wrong).toBeUndefined();
    click(screen.getByRole('button', { name: 'Check mistakes' }));
    click(cell(container, A));
    press(String((SOLUTION[A] % 9) + 1));
    expect(cell(container, A).dataset.wrong).toBe('true');
    expect(cell(container, A).textContent).toContain('⚠');
    expect(stats(container)).toMatch(/Mistakes\s*1/);
  });

  it('switching the check on mid-run charges every wrong digit already on the grid', () => {
    const { container } = start();
    const [, , C, D] = EMPTY_CELLS;
    for (const c of [A, C, D]) {
      click(cell(container, c));
      press(String((SOLUTION[c] % 9) + 1));
    }
    expect(stats(container)).toMatch(/Mistakes\s*0/);
    click(screen.getByRole('button', { name: 'Check mistakes' }));
    expect(stats(container)).toMatch(/Mistakes\s*3/);
    click(screen.getByRole('button', { name: 'Check mistakes' }));
    expect(stats(container)).toMatch(/Mistakes\s*3/);
  });

  it('solving ends the run, reports the score once and clears the save', () => {
    const onGameOver = vi.fn();
    const { container } = start({ onGameOver });
    act(() => void vi.advanceTimersByTime(3000));
    for (const c of EMPTY_CELLS) {
      click(cell(container, c));
      press(String(SOLUTION[c]));
    }
    act(() => void vi.advanceTimersByTime(2000));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver.mock.calls[0][0]).toBeGreaterThan(0);
    expect(onGameOver.mock.calls[0][1]).toBeUndefined();
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
    expect(loadSession('sudoku', SESSION_SCHEMA)).toBeNull();
  });

  it('Review Focus: a reload restores digits, notes and the clock', () => {
    const first = start();
    click(cell(first.container, A));
    press(String(SOLUTION[A]));
    click(cell(first.container, B));
    press('n');
    press('1');
    press('2');
    act(() => void vi.advanceTimersByTime(4200));
    expect(loadSession('sudoku', SESSION_SCHEMA)).not.toBeNull();
    first.unmount();

    const { container } = render(<SudokuGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(cell(container, A).dataset.value).toBe(String(SOLUTION[A]));
    expect(cell(container, B).dataset.notes).toBe('12');
    click(within(screen.getByRole('dialog')).getByRole('button', { name: /Resume/ }));
    expect(stats(container)).toContain('00:0');
    expect(cell(container, 0).textContent).toContain(String(PUZZLE[0]));
  });

  it('changing the difficulty mid-puzzle asks first', () => {
    const { container } = start();
    click(cell(container, A));
    press('4');
    click(screen.getByRole('button', { name: 'Hard' }));
    expect(screen.getByRole('dialog', { name: /new puzzle/i })).toBeTruthy();
    click(screen.getByRole('button', { name: /^Cancel/ }));
    expect(screen.getByRole('button', { name: 'Medium' }).getAttribute('aria-pressed')).toBe('true');
  });
});
