import { readFileSync } from 'node:fs';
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
  applyDental(false, { silent: true });
  vi.useRealTimers();
});

const [A, B] = EMPTY_CELLS;
const grid = () => screen.getByRole('group', { name: 'Sudoku grid' });
const click = (el: Element) => act(() => void fireEvent.click(el));

function started() {
  const view = render(<SudokuGame />);
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws the box molars as a faint hairline watermark, under the digits', () => {
    applyDental(true);
    render(<SudokuGame />);
    for (const m of screen.getAllByTestId('sudoku-molar')) expect(Number(m.style.opacity)).toBeLessThanOrEqual(0.18);
    for (const j of screen.getAllByTestId('sudoku-molar-joint')) expect(j.getAttribute('style')).toContain('left');
    const css = readFileSync('src/SudokuGame.module.css', 'utf8');
    expect(css).toMatch(/\.molars svg path\s*\{\s*stroke-width:\s*1(\.\d+)?;/);
    expect(css).toMatch(/\.molars\s*\{[^}]*z-index:\s*-1/);
  });

  it('marks the grid and puts a molar in every 3×3 box, behind the digits', () => {
    applyDental(true);
    const { container } = started();
    expect(grid().getAttribute('data-dental')).toBe('on');
    const molars = screen.getAllByTestId('sudoku-molar');
    expect(molars).toHaveLength(9);
    // Decorative: hidden from assistive tech and never in the way of a tap.
    const layer = molars[0]!.parentElement!;
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(layer.style.pointerEvents).toBe('none');
    expect(molars.every((m) => m.querySelector('svg[viewBox="0 0 100 100"]'))).toBe(true);
    // The molars are not inside any cell: tapping still reaches the cell.
    expect(container.querySelectorAll('[data-cell] svg')).toHaveLength(0);
    click(cell(container, A!));
    expect(cell(container, A!).dataset.selected).toBe('true');
  });

  it('keeps digits as plain text and the cell labels unchanged', () => {
    applyDental(true);
    const { container } = started();
    for (let c = 0; c < 81; c++) {
      const text = cell(container, c).textContent ?? '';
      if (PUZZLE[c] !== 0) expect(text).toBe(String(PUZZLE[c]));
    }
    expect(cell(container, 0).getAttribute('aria-label')).toBe('Row 1, column 1, digit 5, given');
    act(() => void fireEvent.click(cell(container, A!)));
    act(() => key(String(SOLUTION[A!])));
    expect(cell(container, A!).textContent).toBe(String(SOLUTION[A!]));
    expect(cell(container, A!).querySelector('svg')).toBeNull();
  });

  it('with dental mode off there is no marker and no molar', () => {
    started();
    expect(grid().getAttribute('data-dental')).toBeNull();
    expect(screen.queryAllByTestId('sudoku-molar')).toHaveLength(0);
  });

  it('toggling dental mode mid-game keeps digits, notes, selection and the clock', () => {
    const { container } = started();
    click(cell(container, A!));
    act(() => key(String(SOLUTION[A!])));
    click(cell(container, B!));
    act(() => key('n'));
    act(() => key('4'));
    act(() => void vi.advanceTimersByTime(3100));
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toContain('00:03');

    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(grid().getAttribute('data-dental')).toBe('on');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
    expect(cell(container, B!).dataset.notes).toBe('4');
    expect(cell(container, B!).dataset.selected).toBe('true');
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');
    // Notes mode survives too: the next digit is still a note.
    act(() => key('7'));
    expect(cell(container, B!).dataset.notes).toBe('47');

    act(() => applyDental(false));
    expect(grid().getAttribute('data-dental')).toBeNull();
    expect(cell(container, A!).dataset.value).toBe(String(SOLUTION[A!]));
  });

  it('describes the dental skin in the rules', () => {
    applyDental(true);
    render(<SudokuGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: /Rules/ })));
    expect(screen.getByRole('dialog', { name: /rules/ }).textContent).toContain('molar');
  });
});
