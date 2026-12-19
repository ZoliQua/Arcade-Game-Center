import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
import { readSolved } from './logic/solved';
import { NonogramGame } from './NonogramGame';
import { FILLED } from './test/fixture';
import { cell, key, stat, tap } from './test/ui';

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

function startedWithMark(props: Parameters<typeof NonogramGame>[0] = {}) {
  const view = render(<NonogramGame {...props} />);
  act(() => key(' '));
  act(() => tap(cell(view.container, FILLED[0])));
  return view;
}

describe('Nonogram finish early', () => {
  it('is hidden before the picture starts and visible while it runs', () => {
    render(<NonogramGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('an unsolved picture ranks 0 once with finished: true, shows the card and drops the save', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithMark({ onGameOver, onRunEnd });
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('nonogram', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    const confirm = screen.getByRole('alertdialog');
    expect(confirm.textContent).toContain('Finish the game? 0 points go on the leaderboard.');
    act(() => void fireEvent.click(within(confirm).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0, ranked: true }));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    expect(readSolved()).toEqual({});
    act(() => void vi.advanceTimersByTime(3000));
    expect(loadSession('nonogram', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('Cancel changes nothing, and the clock stops while the confirm is open', () => {
    const onGameOver = vi.fn();
    const { container } = startedWithMark({ onGameOver });
    act(() => void vi.advanceTimersByTime(2100));
    click('Finish');
    act(() => void vi.advanceTimersByTime(5000));
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    expect(stat(container, 'Time')).toBe('00:02');
  });
});
