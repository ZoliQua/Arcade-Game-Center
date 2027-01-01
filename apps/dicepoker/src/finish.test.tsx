import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { AI_STEP_MS } from './hooks/useAITurn';
import { SESSION_SCHEMA } from './logic/session';
import { aiSteps, key, pickButton, rolled, saveGame } from './test/dice';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (name: string) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const confirmFinish = () => act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));

describe('Dice poker finish early', () => {
  it('is hidden before the game starts and visible while it runs', () => {
    render(<DicePokerGame />);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => key(' '));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('ranks the current total once, says so, and drops the save', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    saveGame(rolled([1, 2, 3, 4, 6], { human: { sixes: 24, chance: 26 } }));
    render(<DicePokerGame onGameOver={onGameOver} onRunEnd={onRunEnd} />);
    click('Resume');
    act(() => void vi.advanceTimersByTime(1500));
    expect(loadSession('dicepoker', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    expect(screen.getByRole('alertdialog').textContent).toContain('Finish the game? 50 points go on the leaderboard.');
    confirmFinish();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(50, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 50, ranked: true }));
    const card = screen.getByRole('dialog', { name: 'Finished early' });
    expect(card.textContent).toContain('Your total so far counts.');
    expect(card.textContent).toContain('50 points');
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    act(() => void vi.advanceTimersByTime(3000));
    expect(loadSession('dicepoker', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('a fresh game finished at once ranks 0', () => {
    const onGameOver = vi.fn();
    render(<DicePokerGame onGameOver={onGameOver} />);
    act(() => key(' '));
    click('Finish');
    confirmFinish();
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
  });

  it('against the AI a lead earns no win bonus', () => {
    const onGameOver = vi.fn();
    saveGame(rolled([1, 2, 3, 4, 6], { mode: 'hard', human: { chance: 30 }, ai: { chance: 10 } }));
    render(<DicePokerGame onGameOver={onGameOver} />);
    click('Resume');
    click('Finish');
    confirmFinish();
    expect(onGameOver).toHaveBeenCalledWith(30, { finished: true });
  });

  it('Cancel changes nothing, and the AI waits while the confirm is open', () => {
    const onGameOver = vi.fn();
    saveGame(rolled([1, 2, 3, 4, 6], { mode: 'easy' }));
    const { container } = render(<DicePokerGame onGameOver={onGameOver} />);
    click('Resume');
    act(() => void fireEvent.click(pickButton(container, 'chance')!));
    click('Finish');
    aiSteps(10, AI_STEP_MS);
    expect(container.querySelectorAll('[data-col="ai"] [data-filled]')).toHaveLength(0);
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    aiSteps(10, AI_STEP_MS);
    expect(container.querySelectorAll('[data-row="chance"] [data-col="ai"] [data-filled], [data-col="ai"] [data-filled]').length).toBeGreaterThan(0);
  });
});
