import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { ReversiGame } from './ReversiGame';
import { play } from './logic/game';
import { reversiScore } from './logic/scoring';
import { SESSION_SCHEMA } from './logic/session';
import { cell, key, lastMoveFixture, movePassesFixture, OPENING, passFixture, passThenEndFixture, randomGame, saveGame } from './test/reversi';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const stats = () => document.querySelector('.arc-stats')?.textContent ?? '';
const banner = () => screen.getByTestId('reversi-pass').textContent ?? '';
const tap = (el: Element) => act(() => void fireEvent.click(el));
const moves = () => Number(/Moves\s*(\d+)/.exec(stats())?.[1]);

function started(opponent: 'Easy' | 'Medium' | 'Hard' | 'Two players' = 'Easy') {
  const view = render(<ReversiGame />);
  click(opponent);
  act(() => key(' '));
  return view;
}

describe('Reversi game', () => {
  it('shows a Start card, then plays', () => {
    render(<ReversiGame />);
    expect(screen.getByRole('dialog', { name: 'Reversi' })).toBeTruthy();
    click('Easy');
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stats()).toMatch(/Your turn/);
  });

  it('marks the legal moves with dots and says so in the name', () => {
    const { container } = started();
    const dots = [...container.querySelectorAll('[data-legal]')];
    expect(dots).toHaveLength(4);
    for (const [r, c] of OPENING) {
      expect(cell(container, r, c).dataset.legal).toBe('true');
      expect(cell(container, r, c).querySelector('span[aria-hidden="true"]')).toBeTruthy();
      expect(cell(container, r, c).getAttribute('aria-label')).toContain('legal move');
    }
  });

  it('a click on a dot places the disc, flips, and the AI answers', () => {
    const { container } = started();
    tap(cell(container, 2, 3));
    expect(cell(container, 2, 3).dataset.disc).toBe('dark');
    expect(cell(container, 3, 3).dataset.disc).toBe('dark'); // flipped
    expect(stats()).toMatch(/AI is thinking/);
    expect(moves()).toBe(1);
    expect(container.querySelectorAll('[data-flip]').length).toBeGreaterThan(0);
    act(() => void vi.advanceTimersByTime(1500));
    expect(stats()).toMatch(/Your turn/);
    expect(moves()).toBe(2);
    // The last move (the AI's) carries the corner brackets.
    expect(container.querySelectorAll('[data-last]')).toHaveLength(1);
  });

  it('clicking an illegal square does nothing', () => {
    const { container } = started();
    tap(cell(container, 0, 0));
    tap(cell(container, 3, 3)); // occupied
    expect(cell(container, 0, 0).dataset.disc).toBeUndefined();
    expect(moves()).toBe(0);
    act(() => void vi.advanceTimersByTime(3000));
    expect(moves()).toBe(0);
    expect(stats()).toMatch(/Your turn/);
  });

  it('no dots while the AI is to move; clicks are ignored then', () => {
    const { container } = started();
    tap(cell(container, 2, 3));
    expect(container.querySelectorAll('[data-legal]')).toHaveLength(0);
    tap(cell(container, 3, 2));
    expect(moves()).toBe(1);
  });

  it('dark discs carry a ring pattern, light discs are solid', () => {
    const { container } = started();
    const dark = container.querySelector('[data-testid="disc-dark"]')!;
    const light = container.querySelector('[data-testid="disc-light"]')!;
    expect(dark.querySelectorAll('circle').length).toBeGreaterThan(light.querySelectorAll('circle').length);
    expect(dark.querySelector('[stroke-dasharray]')).toBeTruthy();
    expect(light.querySelector('[stroke-dasharray]')).toBeNull();
  });

  it('shows the disc counts in the stat panel', () => {
    started();
    expect(stats()).toMatch(/Discs\s*Dark: 2–Light: 2/);
  });

  it('playing light lets the AI open', () => {
    render(<ReversiGame />);
    click('Easy');
    click('Light');
    act(() => key(' '));
    expect(stats()).toMatch(/AI is thinking/);
    act(() => void vi.advanceTimersByTime(1500));
    expect(stats()).toMatch(/Your turn/);
    expect(moves()).toBe(1);
  });

  it('undo (easy) takes back the human move and the AI reply', () => {
    const { container } = started();
    tap(cell(container, 2, 3));
    act(() => void vi.advanceTimersByTime(1500));
    expect(moves()).toBe(2);
    click('Undo');
    expect(moves()).toBe(0);
    expect(cell(container, 2, 3).dataset.disc).toBeUndefined();
  });

  it('undo exists only against the easy AI', () => {
    started('Medium');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('two players alternate with no AI', () => {
    const { container } = started('Two players');
    tap(cell(container, 2, 3));
    expect(stats()).toMatch(/Light to move/);
    act(() => void vi.advanceTimersByTime(3000));
    expect(moves()).toBe(1);
    expect(screen.queryByRole('button', { name: 'Light (moves first)' })).toBeNull();
  });

  it('arrows move the cursor and Space plays', () => {
    const { container } = started();
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    expect(document.activeElement?.getAttribute('data-sq')).toBe('27');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowUp' }));
    act(() => void fireEvent.keyDown(window, { key: 'ArrowUp' }));
    act(() => void fireEvent.keyDown(window, { key: 'ArrowUp' }));
    expect(document.activeElement?.getAttribute('data-sq')).toBe('3');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    act(() => key(' ')); // 11: not legal
    expect(moves()).toBe(0);
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' })); // 19
    act(() => key(' '));
    expect(cell(container, 2, 3).dataset.disc).toBe('dark');
  });

  it('shows the result card with the score and ranks it once', () => {
    const onGameOver = vi.fn();
    const { state, sq } = lastMoveFixture();
    saveGame('easy', state.toMove, state);
    const { container } = render(<ReversiGame onGameOver={onGameOver} />);
    act(() => key('p'));
    tap(cell(container, Math.floor(sq / 8), sq % 8));
    act(() => void vi.advanceTimersByTime(1000));
    const r = play(state, sq).result!;
    const mine = state.toMove === 'dark' ? r.dark : r.light;
    const theirs = state.toMove === 'dark' ? r.light : r.dark;
    const win = r.winner === state.toMove;
    const score = reversiScore({ outcome: win ? 'win' : 'loss', difficulty: 'easy', mine, theirs });
    expect(screen.getByRole('dialog', { name: win ? 'You win!' : 'The AI wins' })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain(`Final count: dark ${r.dark}, light ${r.light}.`);
    expect(stats()).toMatch(new RegExp(`Score\\s*${score}`));
    expect(loadSession('reversi', SESSION_SCHEMA)).toBeNull();
    if (score > 0) expect(onGameOver).toHaveBeenCalledWith(score, expect.anything());
  });
});

describe('Reversi saved games and passes', () => {
  it('a saved game with the AI to move resumes and the AI moves exactly once', () => {
    const aiMove = passFixture('dark'); // light (the AI) to move
    expect(aiMove.toMove).toBe('light');
    saveGame('easy', 'dark', aiMove);
    const before = aiMove.history.length;
    render(<ReversiGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    act(() => void vi.advanceTimersByTime(5000)); // paused: nothing moves
    expect(moves()).toBe(before);
    click('Resume');
    act(() => void vi.advanceTimersByTime(300));
    expect(moves()).toBe(before);
    act(() => void vi.advanceTimersByTime(5000));
    expect(moves()).toBe(before + 1);
    expect(stats()).toMatch(/Your turn/);
  });

  it('a plain mid-game save with the AI to move resumes the same way', () => {
    const g = randomGame(3, 9);
    expect(g.toMove).toBe('light');
    expect(g.passed).toBeNull();
    saveGame('easy', 'dark', g);
    render(<ReversiGame />);
    click('Resume');
    act(() => void vi.advanceTimersByTime(8000));
    expect(moves()).toBe(g.history.length + 1);
  });

  it('the same under StrictMode', () => {
    const aiMove = passFixture('dark');
    saveGame('medium', 'dark', aiMove);
    render(
      <StrictMode>
        <ReversiGame />
      </StrictMode>,
    );
    click('Resume');
    act(() => void vi.advanceTimersByTime(8000));
    expect(moves()).toBe(aiMove.history.length + 1);
  });

  it('a human pass hands the turn to the AI once and shows the banner', () => {
    const fixture = passFixture('dark');
    expect(fixture.toMove).toBe('light');
    saveGame('easy', 'dark', fixture);
    render(<ReversiGame />);
    click('Resume');
    expect(banner()).toBe(''); // a saved position is not a new pass
    expect(stats()).toMatch(/AI is thinking/);
    act(() => void vi.advanceTimersByTime(5000));
    expect(moves()).toBe(fixture.history.length + 1);
    expect(stats()).toMatch(/Your turn/);
    expect(banner()).toBe(''); // gone after 1.5 s
  });

  it('an AI pass keeps the human on move and shows the banner', () => {
    const fixture = passFixture('light');
    expect(fixture.toMove).toBe('dark');
    saveGame('hard', 'dark', fixture);
    const { container } = render(<ReversiGame />);
    click('Resume');
    expect(banner()).toBe('');
    expect(stats()).toMatch(/Your turn/);
    act(() => void vi.advanceTimersByTime(3000));
    expect(moves()).toBe(fixture.history.length);
    expect(container.querySelectorAll('[data-legal]').length).toBeGreaterThan(0);
  });

  it('shows the pass banner once per new pass, not again after a pause or a resume', () => {
    const { state, sq } = movePassesFixture('light');
    expect(state.toMove).toBe('dark');
    saveGame('hard', 'dark', state);
    const { container } = render(<ReversiGame />);
    click('Resume');
    const r = Math.floor(sq / 8);
    const c = sq % 8;
    tap(cell(container, r, c));
    expect(banner()).toBe('Light passes: no legal move.');
    act(() => void vi.advanceTimersByTime(1600));
    expect(banner()).toBe('');
    act(() => key('p')); // pause
    act(() => key('p')); // resume
    expect(banner()).toBe('');
    // A save of that very position resumes without a stale banner too.
    act(() => key('p'));
    act(() => void vi.advanceTimersByTime(2500));
    cleanup();
    render(<ReversiGame />);
    click('Resume');
    expect(banner()).toBe('');
  });

  it('autosaves after the first move and drops the save on a fresh game', () => {
    const { container } = started();
    expect(loadSession('reversi', SESSION_SCHEMA)).toBeNull();
    tap(cell(container, 2, 3));
    act(() => void vi.advanceTimersByTime(2500));
    expect(loadSession('reversi', SESSION_SCHEMA)).not.toBeNull();
  });

  it('a malformed save is ignored: a fresh game', () => {
    localStorage.setItem('arcade.session.reversi', '{"nonsense":true}');
    render(<ReversiGame />);
    expect(screen.getByRole('dialog', { name: 'Reversi' })).toBeTruthy();
  });

  it('embedded hides the title', () => {
    render(<ReversiGame embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});

describe('Reversi game over', () => {
  it('names the result under the board at once, not the previous pass banner', () => {
    const { state, first, second } = passThenEndFixture();
    saveGame('pvp', 'dark', state);
    const { container } = render(<ReversiGame />);
    click('Resume');
    tap(cell(container, Math.floor(first / 8), first % 8));
    expect(banner()).toMatch(/passes: no legal move\./);
    act(() => void vi.advanceTimersByTime(300));
    tap(cell(container, Math.floor(second / 8), second % 8));
    // No timer has run since the last move: the card is not up yet, the status already says who won.
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(banner()).toMatch(/^(Dark|Light) wins!$/);
  });

  // Review Polish: the status line and then the result card both announced the result.
  it('announces the result once: through the card, not the status line', () => {
    const { state, first, second } = passThenEndFixture();
    saveGame('pvp', 'dark', state);
    const { container } = render(<ReversiGame />);
    click('Resume');
    tap(cell(container, Math.floor(first / 8), first % 8));
    const live = screen.getByTestId('reversi-live');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toMatch(/passes: no legal move\./); // the pass banner is still announced
    act(() => void vi.advanceTimersByTime(300));
    tap(cell(container, Math.floor(second / 8), second % 8));
    const line = screen.getByTestId('reversi-result-line');
    expect(line.textContent).toMatch(/^(Dark|Light) wins!$/);
    expect(line.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    expect(live.textContent).toBe('');
    act(() => void vi.advanceTimersByTime(5000));
    const card = screen.getByRole('dialog', { name: line.textContent! });
    expect(card.getAttribute('aria-live')).toBe('polite');
    // The result is in exactly one live region.
    const announcing = [...document.querySelectorAll('[aria-live]')].filter((el) => el.textContent?.includes(line.textContent!));
    expect(announcing).toEqual([card]);
  });

  it('records a two-player game from the first player, whatever colour was left over', () => {
    for (const leftover of ['dark', 'light'] as const) {
      cleanup();
      localStorage.clear();
      const { state, sq } = lastMoveFixture();
      const winner = play(state, sq).result!.winner;
      saveGame('pvp', leftover, state);
      const onRunEnd = vi.fn();
      const { container } = render(<ReversiGame onRunEnd={onRunEnd} />);
      click('Resume');
      tap(cell(container, Math.floor(sq / 8), sq % 8));
      expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: winner === 'dark' ? 'win' : 'loss', ranked: false }));
    }
  });

  it.each([
    ['en', 'Dark: ', 'Light: '],
    ['hu', 'Sötét: ', 'Világos: '],
    ['de', 'Dunkel: ', 'Hell: '],
  ] as const)('reads the side names with the disc counts (%s)', (lang, dark, light) => {
    applyLang(lang);
    render(<ReversiGame />);
    act(() => key(' '));
    const discs = [...document.querySelectorAll('.arc-stat')].find((el) => el.querySelector('[data-side]'))!;
    expect(discs.querySelector('dd')!.textContent).toBe(`${dark}2–${light}2`);
    // The icons stay hidden from assistive tech.
    expect(discs.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
