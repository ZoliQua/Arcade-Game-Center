import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { newRun } from './logic/waves';
import { MissileDefenseGame } from './MissileDefenseGame';
import { installGameEnv, cardClick, restoreGameEnv, saved, saveRun } from './test/gameEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  installGameEnv();
});
afterEach(() => restoreGameEnv());

const click = (name: string) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const confirmFinish = () =>
  act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));

describe('Missile defence finish early', () => {
  it('is hidden before the run starts and shown while it runs', () => {
    render(<MissileDefenseGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    cardClick('Start');
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('ranks the shown score once, shows the card and drops the save', () => {
    saveRun({ ...newRun(2), tick: 300, score: 875 });
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    render(<MissileDefenseGame onGameOver={onGameOver} onRunEnd={onRunEnd} />);
    cardClick('Resume');
    click('Finish');
    expect(screen.getByRole('alertdialog').textContent).toContain('875 points go on the leaderboard');
    confirmFinish();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(875, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 875 }));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    act(() => void vi.advanceTimersByTime(3000));
    expect(saved()).toBeUndefined();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('ranks 0 when finished before any kill', () => {
    const onGameOver = vi.fn();
    render(<MissileDefenseGame onGameOver={onGameOver} />);
    cardClick('Start');
    click('Finish');
    confirmFinish();
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
  });

  it('the run stands still while the confirm is open, Cancel changes nothing', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    act(() => void vi.advanceTimersByTime(300));
    click('Finish');
    act(() => void vi.advanceTimersByTime(1500));
    const tick = saved()?.tick;
    act(() => void vi.advanceTimersByTime(2000));
    expect(saved()?.tick).toBe(tick);
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    act(() => void vi.advanceTimersByTime(500));
    unmount();
    expect(saved()!.tick).toBeGreaterThan(tick!);
  });
});
