import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession, readJSON } from './arcade';
import { BEST_KEY } from './logic/best';
import { SESSION_SCHEMA } from './logic/session';
import { MahjongGame } from './MahjongGame';
import { freePairInDom, key, saveGame, stateAfter } from './test/mahjong';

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

function startedWithPairs(pairs: number, props: Parameters<typeof MahjongGame>[0] = {}) {
  saveGame(stateAfter('cross', 1, pairs));
  const view = render(<MahjongGame {...props} />);
  click('Resume');
  return view;
}

describe('Mahjong finish early', () => {
  it('is hidden before the game starts and visible while it runs', () => {
    render(<MahjongGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('20 pairs then finish: 200 points are ranked once, the card says so and the save is dropped', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    startedWithPairs(20, { onGameOver, onRunEnd });
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('mahjong', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    const confirm = screen.getByRole('alertdialog');
    expect(confirm.textContent).toContain('Finish the game? 200 points go on the leaderboard.');
    act(() => void fireEvent.click(within(confirm).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(200, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 200, ranked: true }));
    const card = screen.getByRole('dialog', { name: 'Finished early' });
    expect(card.textContent).toContain('22 tiles left');
    expect(card.textContent).toContain('200 points');
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    expect(readJSON<Record<string, number>>(BEST_KEY, {})).toMatchObject({ cross: 200 });
    act(() => void vi.advanceTimersByTime(3000));
    expect(loadSession('mahjong', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('penalties come off: a hint and a shuffle before finishing', () => {
    const onGameOver = vi.fn();
    startedWithPairs(20, { onGameOver });
    act(() => key('h'));
    click('Shuffle (−100)');
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledWith(70, { finished: true });
  });

  it('finishing with no pairs ranks 0', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    render(<MahjongGame onGameOver={onGameOver} onRunEnd={onRunEnd} />);
    act(() => key(' '));
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 0 }));
    expect(readJSON(BEST_KEY, null)).toBeNull();
  });

  it('Cancel changes nothing', () => {
    const onGameOver = vi.fn();
    startedWithPairs(3, { onGameOver });
    click('Finish');
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the clock stops and the tiles are locked while the confirm is open', () => {
    const { container } = startedWithPairs(3);
    const before = document.querySelector('.arc-stats')?.textContent;
    click('Finish');
    act(() => void vi.advanceTimersByTime(5000));
    expect(document.querySelector('.arc-stats')?.textContent).toBe(before);
    tap(freePairInDom(container)[0]);
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
  });
});
