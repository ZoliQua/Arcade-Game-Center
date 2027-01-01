import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { MillGame } from './MillGame';
import { SESSION_SCHEMA } from './logic/session';
import { key, point } from './test/mill';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (name: string) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const tap = (el: Element) => act(() => void fireEvent.click(el));
const onBoard = () => document.querySelectorAll('[data-piece]').length;

function startedWithMove(opponent: string, props: Parameters<typeof MillGame>[0] = {}) {
  const view = render(<MillGame {...props} />);
  click(opponent);
  act(() => key(' '));
  tap(point(view.container, 0));
  return view;
}

describe('Mill finish early', () => {
  it('is hidden before the game starts and visible while it runs', () => {
    render(<MillGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('resigns: 0 points are ranked once, the card says so and the save is dropped', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithMove('Easy', { onGameOver, onRunEnd });
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('mill', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    const confirm = screen.getByRole('alertdialog');
    expect(confirm.textContent).toContain('Finish the game? 0 points go on the leaderboard.');
    act(() => void fireEvent.click(within(confirm).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0, ranked: true }));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain('The game was given up.');
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => void vi.advanceTimersByTime(3000));
    expect(loadSession('mill', SESSION_SCHEMA)).toBeNull();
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
    expect(onBoard()).toBe(1);
    click('Cancel');
    act(() => void vi.advanceTimersByTime(1500));
    expect(onBoard()).toBe(2);
  });

  it('two players: ends the game unranked, the side to move gave up', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithMove('Two players', { onGameOver, onRunEnd });
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).not.toHaveBeenCalled();
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0, ranked: false }));
    // Dark was to move and gave up.
    expect(screen.getByRole('dialog', { name: 'Light wins!' })).toBeTruthy();
  });
});
