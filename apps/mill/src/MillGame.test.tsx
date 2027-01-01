import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { MillGame } from './MillGame';
import { millScore } from './logic/scoring';
import { SESSION_SCHEMA } from './logic/session';
import { aiMillFixture, aiToMoveFixture, humanRemovalFixture, key, lastMoveFixture, point, saveGame } from './test/mill';

/** Calls of chooseRemoval made while React was rendering (its stack runs through a hook's render phase). */
const searchedInRender = vi.hoisted(() => [] as string[]);
vi.mock('./logic/ai', async (importOriginal) => {
  const real = await importOriginal<typeof import('./logic/ai')>();
  return {
    ...real,
    chooseRemoval: (...args: Parameters<typeof real.chooseRemoval>) => {
      if (/renderWithHooks|mountMemo|updateMemo/.test(new Error().stack ?? '')) searchedInRender.push('render');
      return real.chooseRemoval(...args);
    },
  };
});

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
const notice = () => screen.getByTestId('mill-notice').textContent ?? '';
const tap = (el: Element) => act(() => void fireEvent.click(el));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** The stat tile values: "In hand" and "On board", as "light–dark". */
const tile = (label: string) => {
  const el = [...document.querySelectorAll('.arc-stat')].find((s) => s.querySelector('dt')?.textContent === label);
  return el?.querySelector('dd')?.textContent?.replace(/Light: |Dark: /g, '') ?? '';
};
const pieces = (container: HTMLElement, side: 'light' | 'dark') => container.querySelectorAll(`[data-piece="${side}"]`).length;

function started(opponent: 'Easy' | 'Medium' | 'Hard' | 'Two players' = 'Easy') {
  const view = render(<MillGame />);
  click(opponent);
  act(() => key(' '));
  return view;
}

describe('Mill game', () => {
  it('shows a Start card, then plays', () => {
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Mill' })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain('You play light; light moves first.');
    click('Easy');
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stats()).toMatch(/Your turn/);
  });

  it('draws three squares and four connectors with 24 points', () => {
    const { container } = render(<MillGame />);
    const svg = screen.getByTestId('mill-board').querySelector('svg')!;
    expect(svg.querySelectorAll('rect')).toHaveLength(3);
    expect(svg.querySelectorAll(':scope > line')).toHaveLength(4);
    expect(container.querySelectorAll('[data-point]')).toHaveLength(24);
  });

  it('marks every free point with a dot while placing', () => {
    const { container } = started();
    expect(container.querySelectorAll('[data-legal]')).toHaveLength(24);
    expect(point(container, 0).querySelector('span[aria-hidden="true"]')).toBeTruthy();
    expect(point(container, 0).getAttribute('aria-label')).toBe('Point a7, empty, you can play here');
  });

  it('a tap on a point places a piece and the AI answers', () => {
    const { container } = started();
    tap(point(container, 0));
    expect(point(container, 0).dataset.piece).toBe('light');
    expect(stats()).toMatch(/AI is thinking/);
    expect(tile('In hand')).toBe('8–9');
    expect(container.querySelectorAll('[data-legal]')).toHaveLength(0);
    advance(1500);
    expect(stats()).toMatch(/Your turn/);
    expect(tile('In hand')).toBe('8–8');
    expect(tile('On board')).toBe('1–1');
    // The last move (the AI's) carries the corner brackets.
    expect(container.querySelectorAll('[data-last="to"]')).toHaveLength(1);
  });

  it('tapping an illegal point does nothing', () => {
    saveGame('easy', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    tap(point(container, 5)); // empty, but nothing is selected
    tap(point(container, 16)); // the opponent's piece
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-legal]')).toHaveLength(0);
    advance(3000);
    expect(pieces(container, 'light')).toBe(5);
    expect(pieces(container, 'dark')).toBe(3);
    expect(stats()).toMatch(/Your turn/);
  });

  it('while moving: a tap lifts a piece and dots its destinations; a dot moves it', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    tap(point(container, 3));
    expect(point(container, 3).dataset.selected).toBe('true');
    expect(point(container, 3).getAttribute('aria-label')).toContain('selected');
    expect([...container.querySelectorAll<HTMLElement>('[data-legal]')].map((el) => el.dataset.point).sort()).toEqual(['11', '2', '4']);
    tap(point(container, 3)); // a second tap puts it down again
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
    tap(point(container, 3));
    tap(point(container, 4));
    expect(point(container, 4).dataset.piece).toBe('light');
    expect(point(container, 3).dataset.piece).toBeUndefined();
    expect(point(container, 3).dataset.last).toBe('from');
    expect(point(container, 4).dataset.last).toBe('to');
    expect(stats()).toMatch(/Dark to move/);
  });

  it('a mill draws its line, shows the banner, and rings the pieces that may be taken', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    expect(screen.queryByTestId('mill-line')).toBeNull();
    tap(point(container, 3));
    tap(point(container, 2));
    expect(screen.getByTestId('mill-line')).toBeTruthy();
    expect(screen.getByTestId('mill-banner').textContent).toBe('Mill!');
    expect(notice()).toBe('Mill! Light: remove a piece');
    expect([...container.querySelectorAll<HTMLElement>('[data-removable]')].map((el) => el.dataset.point).sort()).toEqual(['16', '18', '20']);
    expect(point(container, 16).getAttribute('aria-label')).toContain('can be removed');
    advance(1600);
    expect(screen.queryByTestId('mill-banner')).toBeNull();
    expect(notice()).toBe('Light: remove a piece');
  });

  it('the AI closes a mill, then removes a piece as a second step, and the banner shows', () => {
    saveGame('medium', 'light', aiMillFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    expect(screen.queryByTestId('mill-banner')).toBeNull();
    advance(400);
    expect(point(container, 10).dataset.piece).toBe('dark');
    expect(screen.getByTestId('mill-banner').textContent).toBe('Mill!');
    expect(screen.getByTestId('mill-line')).toBeTruthy();
    expect(pieces(container, 'light')).toBe(3); // not yet taken
    // The piece the AI is about to take wears the dashed ring and the status line says so, before it disappears.
    const marked = container.querySelectorAll<HTMLElement>('[data-removable]');
    expect(marked).toHaveLength(1);
    const target = marked[0]!;
    expect(target.dataset.piece).toBe('light');
    expect(target.querySelector('[class*="ring"]')).toBeTruthy();
    expect(stats()).toContain('Computer removes a piece');
    advance(500);
    expect(point(container, Number(target.dataset.point)).dataset.piece).toBeUndefined(); // that very piece went
    expect(container.querySelectorAll('[data-removable]')).toHaveLength(0);
    expect(pieces(container, 'light')).toBe(2);
    expect(stats()).toMatch(/Your turn/);
    expect(tile('In hand')).toBe('6–6');
  });

  it('dark pieces carry a ring pattern, light pieces are solid', () => {
    saveGame('easy', 'light', lastMoveFixture());
    render(<MillGame />);
    const dark = document.querySelector('[data-testid="piece-dark"]')!;
    const light = document.querySelector('[data-testid="piece-light"]')!;
    expect(dark.querySelectorAll('circle').length).toBeGreaterThan(light.querySelectorAll('circle').length);
    expect(dark.querySelector('[stroke-dasharray]')).toBeTruthy();
    expect(light.querySelector('[stroke-dasharray]')).toBeNull();
  });

  it('playing dark lets the AI open', () => {
    render(<MillGame />);
    click('Easy');
    click('Dark');
    act(() => key(' '));
    expect(stats()).toMatch(/AI is thinking/);
    advance(1500);
    expect(stats()).toMatch(/Your turn/);
    expect(tile('In hand')).toBe('8–9');
  });

  it('undo (easy) takes back the human move and the AI reply', () => {
    const { container } = started();
    tap(point(container, 0));
    advance(1500);
    expect(tile('On board')).toBe('1–1');
    click('Undo');
    expect(tile('On board')).toBe('0–0');
    expect(point(container, 0).dataset.piece).toBeUndefined();
  });

  it('undo exists only against the easy AI', () => {
    started('Medium');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('two players alternate with no AI', () => {
    const { container } = started('Two players');
    tap(point(container, 0));
    expect(stats()).toMatch(/Dark to move/);
    advance(3000);
    expect(tile('On board')).toBe('1–0');
    tap(point(container, 1));
    expect(point(container, 1).dataset.piece).toBe('dark');
    expect(screen.queryByRole('button', { name: 'Light (moves first)' })).toBeNull();
  });

  it('arrows move the focus along the lines and Space places', () => {
    const { container } = started();
    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(document.activeElement?.getAttribute('data-point')).toBe('2');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight' })); // a corner: no line goes on
    expect(document.activeElement?.getAttribute('data-point')).toBe('2');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    expect(document.activeElement?.getAttribute('data-point')).toBe('3');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowLeft' }));
    expect(document.activeElement?.getAttribute('data-point')).toBe('11');
    act(() => key(' '));
    expect(point(container, 11).dataset.piece).toBe('light');
  });

  it('Enter selects and moves a piece', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    // From the home point (1) one step right is 2, one down is 3.
    act(() => void fireEvent.keyDown(window, { key: 'ArrowRight' }));
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    act(() => key('Enter'));
    expect(point(container, 3).dataset.selected).toBe('true');
    act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    act(() => key('Enter'));
    expect(point(container, 4).dataset.piece).toBe('light');
  });

  it('shows the result card with the score and ranks it once', () => {
    const onGameOver = vi.fn();
    saveGame('easy', 'light', lastMoveFixture());
    const { container } = render(<MillGame onGameOver={onGameOver} />);
    act(() => key('p'));
    tap(point(container, 3));
    tap(point(container, 2));
    tap(point(container, 16));
    advance(1000);
    const score = millScore({ outcome: 'win', difficulty: 'easy', kept: 5 });
    expect(score).toBe(167);
    expect(screen.getByRole('dialog', { name: 'You win!' })).toBeTruthy();
    expect(screen.getByRole('dialog').textContent).toContain('Dark is down to two pieces.');
    expect(screen.getByRole('dialog').textContent).toContain('167 points');
    expect(stats()).toMatch(/Score\s*167/);
    expect(loadSession('mill', SESSION_SCHEMA)).toBeNull();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(167);
  });
});

describe('Mill saved games', () => {
  it('a saved game with a pending human removal resumes with the dashed rings, and the same side removes', () => {
    saveGame('easy', 'light', humanRemovalFixture());
    const { container } = render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    click('Resume');
    expect(screen.queryByTestId('mill-banner')).toBeNull(); // a saved mill is not a new one
    expect(screen.getByTestId('mill-line')).toBeTruthy();
    expect([...container.querySelectorAll<HTMLElement>('[data-removable]')].map((el) => el.dataset.point).sort()).toEqual(['10', '20', '8']);
    expect(stats()).toMatch(/Remove a piece/);
    expect(notice()).toBe('Remove a piece');
    advance(5000); // the AI does not act for the human
    expect(pieces(container, 'dark')).toBe(3);
    tap(point(container, 0)); // own piece: nothing
    tap(point(container, 5)); // empty point: nothing
    expect(pieces(container, 'dark')).toBe(3);
    tap(point(container, 8));
    expect(point(container, 8).dataset.piece).toBeUndefined();
    expect(pieces(container, 'dark')).toBe(2);
    expect(stats()).toMatch(/AI is thinking/);
    advance(5000);
    expect(pieces(container, 'dark')).toBe(3); // the AI placed exactly once
    expect(tile('In hand')).toBe('6–5');
  });

  it('a saved game with the AI to move resumes and the AI moves exactly once', () => {
    saveGame('easy', 'light', aiToMoveFixture());
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    advance(5000); // paused: nothing moves
    expect(tile('In hand')).toBe('8–9');
    click('Resume');
    advance(300);
    expect(tile('In hand')).toBe('8–9');
    advance(5000);
    expect(tile('In hand')).toBe('8–8');
    expect(stats()).toMatch(/Your turn/);
  });

  it('the same under StrictMode', () => {
    saveGame('medium', 'light', aiToMoveFixture());
    render(
      <StrictMode>
        <MillGame />
      </StrictMode>,
    );
    click('Resume');
    advance(8000);
    expect(tile('In hand')).toBe('8–8');
  });

  it('a saved game with the AI removal pending: the AI removes once, then the human moves', () => {
    // The AI (dark) closed 8-9-10 and the page closed before it took a piece.
    const fixture = aiMillFixture();
    const pendingState = { ...fixture, board: fixture.board.map((c, i) => (i === 10 ? 'dark' : c)) as typeof fixture.board, inHand: { light: 6, dark: 6 }, pendingRemoval: true, millLine: [8, 9, 10] as [number, number, number] };
    saveGame('medium', 'light', pendingState);
    const { container } = render(<MillGame />);
    click('Resume');
    expect(screen.queryByTestId('mill-banner')).toBeNull();
    advance(5000);
    expect(pieces(container, 'light')).toBe(2);
    expect(stats()).toMatch(/Your turn/);
  });

  it('a restored AI removal is searched outside render, and the marked piece is the one that goes', () => {
    const fixture = aiMillFixture();
    const pendingState = { ...fixture, board: fixture.board.map((c, i) => (i === 10 ? 'dark' : c)) as typeof fixture.board, inHand: { light: 6, dark: 6 }, pendingRemoval: true, millLine: [8, 9, 10] as [number, number, number] };
    saveGame('medium', 'light', pendingState);
    const { container } = render(<MillGame />);
    searchedInRender.length = 0;
    click('Resume');
    expect(searchedInRender).toEqual([]);
    const marked = container.querySelectorAll<HTMLElement>('[data-removable]');
    expect(marked).toHaveLength(1);
    const target = Number(marked[0]!.dataset.point);
    expect(point(container, target).dataset.piece).toBe('light');
    advance(5000);
    expect(point(container, target).dataset.piece).toBeUndefined();
    expect(pieces(container, 'light')).toBe(2);
  });

  it('autosaves after the first move and drops the save on a fresh game', () => {
    const { container } = started();
    expect(loadSession('mill', SESSION_SCHEMA)).toBeNull();
    tap(point(container, 0));
    advance(2500);
    expect(loadSession('mill', SESSION_SCHEMA)).not.toBeNull();
  });

  it('a malformed save is ignored: a fresh game', () => {
    localStorage.setItem('arcade.session.mill', '{"nonsense":true}');
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: 'Mill' })).toBeTruthy();
  });

  it('embedded hides the title', () => {
    render(<MillGame embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});

describe('Mill game over', () => {
  it('names the result under the board at once, outside the live region; the card announces it once', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    click('Resume');
    tap(point(container, 3));
    tap(point(container, 2));
    const live = screen.getByTestId('mill-live');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toMatch(/Mill!/);
    tap(point(container, 18));
    // No timer has run since the last move: the card is not up yet, the status already says who won.
    expect(screen.queryByRole('dialog')).toBeNull();
    const line = screen.getByTestId('mill-result-line');
    expect(line.textContent).toBe('Light wins!');
    expect(line.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    expect(live.textContent).toBe('');
    expect(screen.queryByTestId('mill-banner')).toBeNull();
    advance(5000);
    const card = screen.getByRole('dialog', { name: 'Light wins!' });
    expect(card.getAttribute('aria-live')).toBe('polite');
    const announcing = [...document.querySelectorAll('[aria-live]')].filter((el) => el.textContent?.includes('Light wins!'));
    expect(announcing).toEqual([card]);
  });

  it('records a two-player game from the first player (light), whatever side was left over', () => {
    for (const leftover of ['dark', 'light'] as const) {
      cleanup();
      localStorage.clear();
      saveGame('pvp', leftover, lastMoveFixture());
      const onRunEnd = vi.fn();
      const { container } = render(<MillGame onRunEnd={onRunEnd} />);
      click('Resume');
      tap(point(container, 3));
      tap(point(container, 2));
      tap(point(container, 16));
      expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'win', ranked: false }));
    }
  });

  it.each([
    ['en', 'In hand', 'Light: ', 'Dark: ', 'Mill'],
    ['hu', 'Kézben', 'Világos: ', 'Sötét: ', 'Malom'],
    ['de', 'Hand', 'Hell: ', 'Dunkel: ', 'Mühle'],
  ] as const)('reads the side names with the piece counts and a per-language idle card (%s)', (lang, label, light, dark, title) => {
    applyLang(lang);
    render(<MillGame />);
    expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
    act(() => key(' '));
    const hand = [...document.querySelectorAll('.arc-stat')].find((el) => el.querySelector('dt')?.textContent === label)!;
    expect(hand.querySelector('dd')!.textContent).toBe(`${light}9–${dark}9`);
    // The icons stay hidden from assistive tech.
    expect(hand.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
