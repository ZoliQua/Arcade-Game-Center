import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
import { answerOf, click, enter, pinRandom, renderGame, rowText, stats, typeWord, wait, word } from './test/wordguess';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  pinRandom();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** One solved word (80 points in three tries), then a word half typed. */
async function twoWordsIn(props: Parameters<typeof renderGame>[0] = {}) {
  await renderGame(props);
  click('Start');
  typeWord('slate');
  enter();
  typeWord('nacre');
  enter();
  typeWord(word(answerOf('en')));
  enter();
  wait(900);
  click('Next word');
  typeWord('mo');
}

describe('Word Guess finish early', () => {
  it('is hidden before the run starts and visible while it runs', async () => {
    await renderGame();
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    click('Start');
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });

  it('ends the run and ranks the total once, answer shown, save dropped', async () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    await twoWordsIn({ onGameOver, onRunEnd });
    wait(2500);
    expect(loadSession('wordguess', SESSION_SCHEMA)).not.toBeNull();
    click('Finish');
    const confirm = screen.getByRole('alertdialog');
    expect(confirm.textContent).toContain('Finish the game? 80 points go on the leaderboard.');
    act(() => void fireEvent.click(within(confirm).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(80, { finished: true });
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'finished', score: 80, ranked: true }));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    expect(screen.getByTestId('wordguess-notice').textContent).toBe(`The word was ${word(answerOf('en', 1)).toUpperCase()}.`);
    expect(screen.queryByRole('button', { name: 'Finish' })).toBeNull();
    expect(stats()).toMatch(/Score\s*80/);
    wait(3000);
    expect(loadSession('wordguess', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('with nothing solved it still ranks 0', async () => {
    const onGameOver = vi.fn();
    await renderGame({ onGameOver });
    click('Start');
    typeWord('cr');
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    expect(onGameOver).toHaveBeenCalledWith(0, { finished: true });
  });

  it('Cancel changes nothing, and typing is locked while the confirm is open', async () => {
    const onGameOver = vi.fn();
    await twoWordsIn({ onGameOver });
    click('Finish');
    typeWord('u');
    expect(rowText(0)).toBe('MO');
    click('Cancel');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onGameOver).not.toHaveBeenCalled();
    typeWord('u');
    expect(rowText(0)).toBe('MOU');
  });

  it('play again after finishing starts a fresh run', async () => {
    await twoWordsIn();
    click('Finish');
    act(() => void fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Finish' })));
    click('New run');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stats()).toMatch(/Score\s*0/);
    expect(rowText(0)).toBe('');
  });
});
