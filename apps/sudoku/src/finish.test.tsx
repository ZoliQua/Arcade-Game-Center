import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
import { SudokuGame } from './SudokuGame';
import { EMPTY_CELLS, SOLUTION } from './test/fixture';
import { cell, key } from './test/ui';

vi.mock('./logic/generator', async () => {
  const f = await import('./test/fixture');
  return { generate: () => ({ puzzle: [...f.PUZZLE], solution: [...f.SOLUTION]  }) };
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

const click = (name: string) => act(() => void fireEvent.click(screen.getByRole('button', { name })));

function startedWithDigit(props: Parameters<typeof SudokuGame>[0] = {}) {
  const view = render(<SudokuGame {...props} />);
  act(() => key(' '));
  act(() => void fireEvent.click(cell(view.container, EMPTY_CELLS[0])));
  act(() => key(String(SOLUTION[EMPTY_CELLS[0]])));
  return view;
}

describe('Sudoku finish early', () => {
  it('is hidden before the puzzle starts and visible while it runs', () => {
    render(<SudokuGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('an unsolved puzzle ranks 0 once with finished: true, shows the card and drops the save', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithDigit({ onGameOver, onRunEnd });
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('sudoku', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    const confirm = screen.getByRole('alertdialog');
    expect(confirm.textContent).toContain('Finish the game? 0 points go on the leaderboard.');
    act(() => void fireEvent.click(within(confirm).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0, ranked: true }));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => void vi.advanceTimersByTime(3000));
    expect(loadSession('sudoku', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('Cancel changes nothing, and the clock stops while the confirm is open', () => {
    const onGameOver = vi.fn();
    const { container } = startedWithDigit({ onGameOver });
    act(() => void vi.advanceTimersByTime(2100));
    click('Finish');
    act(() => void vi.advanceTimersByTime(5000));
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    expect(container.querySelector('.arc-stats')?.textContent).toContain('00:02');
  });
});
