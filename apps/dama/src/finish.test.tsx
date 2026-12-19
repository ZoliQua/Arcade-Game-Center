import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { DamaGame } from './DamaGame';
import { SESSION_SCHEMA } from './logic/session';
import { cell, key } from './test/dama';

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
const tap = (el: Element) => act(() => void fireEvent.click(el));

function startedWithMove(opponent: string, props: Parameters<typeof DamaGame>[0] = {}) {
  const view = render(<DamaGame {...props} />);
  click(opponent);
  act(() => key(' '));
  tap(cell(view.container, 5, 0));
  tap(cell(view.container, 4, 1));
  return view;
}

describe('Dáma finish early', () => {
  it('is hidden before the game starts and visible while it runs', () => {
    render(<DamaGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('resigns: 0 points are ranked once, the card says so and the save is dropped', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithMove('Easy', { onGameOver, onRunEnd });
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('dama', SESSION_SCHEMA)).not.toBeNull();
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
    expect(loadSession('dama', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('Cancel changes nothing', () => {
    const onGameOver = vi.fn();
    startedWithMove('Medium', { onGameOver });
    click('Finish');
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the AI does not move while the confirm is open', () => {
    startedWithMove('Easy');
    click('Finish');
    act(() => void vi.advanceTimersByTime(5000));
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*1/);
    click('Cancel');
    act(() => void vi.advanceTimersByTime(1500));
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*2/);
  });

  it('two players: ends the game unranked', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithMove('Two players', { onGameOver, onRunEnd });
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).not.toHaveBeenCalled();
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0, ranked: false }));
    // Black was to move and gave up.
    expect(screen.getByRole('dialog', { name: 'White wins!' })).toBeTruthy();
  });
});
