import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { DamaGame } from './DamaGame';
import { SESSION_SCHEMA } from './logic/session';
import { cell, key, saveGame } from './test/dama';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const stats = () => document.querySelector('.arc-stats')?.textContent ?? '';
const notice = () => document.querySelector('[role="status"][aria-live="polite"]:not(.arc-status)')?.textContent ?? '';
const tap = (el: Element) => act(() => void fireEvent.click(el));

function started(opponent: 'Easy' | 'Medium' | 'Hard' | 'Two players' = 'Easy') {
  const view = render(<DamaGame />);
  click(opponent);
  act(() => key(' '));
  return view;
}

describe('Dáma game', () => {
  it('shows a Start card, then plays', () => {
    render(<DamaGame />);
    expect(screen.getByRole('dialog', { name: 'Checkers' })).toBeTruthy();
    click('Easy');
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stats()).toMatch(/Your turn/);
  });

  it('selecting a piece shows its targets; moving it makes the AI answer', () => {
    const { container } = started();
    tap(cell(container, 5, 0));
    expect(cell(container, 5, 0).dataset.selected).toBe('true');
    expect(cell(container, 4, 1).dataset.target).toBe('true');
    expect(cell(container, 4, 1).getAttribute('aria-label')).toContain('can move here');
    tap(cell(container, 4, 1));
    expect(cell(container, 4, 1).dataset.piece).toBe('white');
    expect(cell(container, 5, 0).dataset.piece).toBeUndefined();
    expect(stats()).toMatch(/AI is thinking/);
    expect(stats()).toMatch(/Moves\s*1/);
    act(() => void vi.advanceTimersByTime(1500));
    expect(stats()).toMatch(/Your turn/);
    expect(stats()).toMatch(/Moves\s*2/);
    // The last move is marked on both of its squares.
    expect(container.querySelectorAll('[data-last]')).toHaveLength(2);
  });

  it('a forced capture blocks the other pieces and says why', () => {
    saveGame('hu8', 'easy', { white: [[5, 2], [6, 7]], black: [[4, 3]] });
    const { container } = render(<DamaGame />);
    act(() => key('p'));
    const forced = cell(container, 5, 2);
    expect(forced.dataset.must).toBe('true');
    expect(forced.textContent).toContain('!');
    expect(forced.getAttribute('aria-label')).toContain('must capture');
    expect(cell(container, 6, 7).dataset.must).toBeUndefined();
    tap(cell(container, 6, 7));
    expect(notice()).toBe('You must capture: pick a piece marked with !.');
    expect(cell(container, 6, 7).dataset.selected).toBeUndefined();
    tap(forced);
    expect(cell(container, 3, 4).dataset.target).toBe('true');
  });

  it('chooses a multi-jump with several routes square by square', () => {
    saveGame('hu8', 'pvp', { white: [[7, 4]], black: [[6, 3], [4, 1], [4, 3]] });
    const { container } = render(<DamaGame />);
    act(() => key('p'));
    tap(cell(container, 7, 4));
    expect(cell(container, 5, 2).dataset.target).toBe('true');
    expect(cell(container, 3, 0).dataset.target).toBeUndefined();
    tap(cell(container, 5, 2));
    expect(cell(container, 5, 2).dataset.step).toBe('true');
    expect(cell(container, 3, 0).dataset.target).toBe('true');
    expect(cell(container, 3, 4).dataset.target).toBe('true');
    tap(cell(container, 3, 4));
    expect(cell(container, 3, 4).dataset.piece).toBe('white');
    expect(cell(container, 6, 3).dataset.piece).toBeUndefined();
    expect(cell(container, 4, 3).dataset.piece).toBeUndefined();
    expect(cell(container, 4, 1).dataset.piece).toBe('black');
  });

  it('two players move both sides and nothing is ranked', () => {
    const onGameOver = vi.fn();
    const { container } = render(<DamaGame onGameOver={onGameOver} />);
    click('Two players');
    act(() => key(' '));
    expect(stats()).toMatch(/White to move/);
    tap(cell(container, 5, 0));
    tap(cell(container, 4, 1));
    expect(stats()).toMatch(/Black to move/);
    tap(cell(container, 2, 1));
    tap(cell(container, 3, 2));
    expect(cell(container, 3, 2).dataset.piece).toBe('black');
    expect(stats()).toMatch(/White to move/);
    act(() => void vi.advanceTimersByTime(3000));
    expect(stats()).toMatch(/Moves\s*2/);
    expect(onGameOver).not.toHaveBeenCalled();
  });

  it('switches to the 10×10 International board (with a confirm once a game is under way)', () => {
    const { container } = started();
    click('10×10 International');
    expect(container.querySelector('[data-size="10"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-sq]')).toHaveLength(50);
    act(() => key(' '));
    tap(cell(container, 6, 1));
    tap(cell(container, 5, 0));
    expect(cell(container, 5, 0).dataset.piece).toBe('white');
    click('8×8 Hungarian');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    click(/Keep playing/);
    expect(container.querySelector('[data-size="10"]')).toBeTruthy();
    click('8×8 Hungarian');
    click(/^Start over/);
    expect(container.querySelector('[data-size="8"]')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Checkers' })).toBeTruthy();
  });

  it('offers undo only against the easy AI, and it takes back the AI reply too', () => {
    const { container } = started('Easy');
    tap(cell(container, 5, 0));
    tap(cell(container, 4, 1));
    act(() => void vi.advanceTimersByTime(1500));
    click('Undo');
    expect(cell(container, 5, 0).dataset.piece).toBe('white');
    expect(cell(container, 4, 1).dataset.piece).toBeUndefined();
    expect(stats()).toMatch(/Moves\s*0/);
    click('Medium');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    click('Two players');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('the AI declines a draw in an even position and accepts it when it is lost', () => {
    started('Hard');
    click('Offer draw');
    expect(notice()).toBe('The AI declines the draw.');
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanupAll();

    saveGame('hu8', 'hard', { white: [[7, 0], [7, 2], [7, 4], [7, 6], [6, 1], [6, 3]], black: [[0, 1]] });
    render(<DamaGame />);
    act(() => key('p'));
    click('Offer draw');
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('dialog', { name: 'Draw' }).textContent).toContain('Draw by agreement.');
  });

  it('a win ranks points by the pieces left, and a loss is not reported', () => {
    saveGame('hu8', 'medium', { white: [[4, 3]], black: [[3, 4]] });
    const onGameOver = vi.fn();
    const { container } = render(<DamaGame onGameOver={onGameOver} />);
    act(() => key('p'));
    tap(cell(container, 4, 3));
    tap(cell(container, 2, 5));
    act(() => void vi.advanceTimersByTime(1000));
    // medium base 250 × (1 + 1/12) = 271
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(271);
    expect(screen.getByRole('dialog', { name: 'You win!' }).textContent).toContain('271 points');
    expect(loadSession('dama', SESSION_SCHEMA)).toBeNull();
  });

  it('Review focus: a saved game with the AI to move resumes and the AI moves exactly once', () => {
    saveGame('hu8', 'easy', { white: [[5, 2], [6, 7]], black: [[2, 1], [1, 2]] }, 'black');
    const { container } = render(
      <StrictMode>
        <DamaGame />
      </StrictMode>,
    );
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(stats()).toMatch(/Moves\s*1/);
    // Paused: the AI waits.
    act(() => void vi.advanceTimersByTime(3000));
    expect(stats()).toMatch(/Moves\s*1/);
    act(() => key('p'));
    act(() => void vi.advanceTimersByTime(1500));
    expect(stats()).toMatch(/Moves\s*2/);
    expect(stats()).toMatch(/Your turn/);
    act(() => void vi.advanceTimersByTime(10000));
    expect(stats()).toMatch(/Moves\s*2/);
    expect(container.querySelectorAll('[data-piece^="black"]')).toHaveLength(2);
  });

  it('a resume pauses the AI while the finish confirm is open', () => {
    saveGame('hu8', 'easy', { white: [[5, 2], [6, 7]], black: [[2, 1], [1, 2]] }, 'black');
    render(<DamaGame />);
    act(() => key('p'));
    click('Finish');
    act(() => void vi.advanceTimersByTime(5000));
    expect(stats()).toMatch(/Moves\s*1/);
  });

  it('keyboard: arrows move the cursor, Space picks, Escape drops the selection', () => {
    const { container } = started();
    expect(document.activeElement).not.toBe(cell(container, 5, 2));
    act(() => key('ArrowRight'));
    expect(document.activeElement).toBe(cell(container, 5, 2));
    act(() => key(' '));
    expect(cell(container, 5, 2).dataset.selected).toBe('true');
    act(() => key('Escape'));
    expect(cell(container, 5, 2).dataset.selected).toBeUndefined();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('autosaves a game under way and resumes it', () => {
    const { container, unmount } = started();
    tap(cell(container, 5, 0));
    tap(cell(container, 4, 1));
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('dama', SESSION_SCHEMA)).not.toBeNull();
    unmount();
    const again = render(<DamaGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(cell(again.container, 4, 1).dataset.piece).toBe('white');
  });

  it('hides the page title when embedded', () => {
    const { rerender } = render(<DamaGame />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    rerender(<DamaGame embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});

function cleanupAll() {
  document.body.innerHTML = '';
  localStorage.clear();
}
