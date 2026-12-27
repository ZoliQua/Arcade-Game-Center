import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession, readJSON } from './arcade';
import { BEST_KEY } from './logic/best';
import { freeIds, remaining } from './logic/play';
import { SESSION_SCHEMA } from './logic/session';
import { MahjongGame } from './MahjongGame';
import { blockedTile, freeNonMatch, freePairInDom, key, saveGame, stateAfter, stuckState, tileEls } from './test/mahjong';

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
const tap = (el: Element) => act(() => void fireEvent.click(el));
const tiles = () => Number(/Tiles\s*(\d+)/.exec(stats())?.[1]);
const score = () => Number(/Score\s*([\d,]+)/.exec(stats())?.[1]?.replace(/,/g, ''));

function started() {
  const view = render(<MahjongGame />);
  act(() => key(' '));
  return view;
}

/** A saved mid-game on the cross layout, resumed. */
function resumed(steps: number | 'last' = 5, props: Parameters<typeof MahjongGame>[0] = {}, seconds = 0) {
  saveGame(stateAfter('cross', 1, steps), seconds);
  const view = render(<MahjongGame {...props} />);
  click('Resume');
  return view;
}

describe('Mahjong game', () => {
  it('shows a Start card over the dealt board, then plays', () => {
    const { container } = render(<MahjongGame />);
    expect(screen.getByRole('dialog', { name: 'Mahjong Solitaire' })).toBeTruthy();
    expect(tileEls(container)).toHaveLength(144); // turtle is the default
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stats()).toMatch(/Playing/);
    expect(tiles()).toBe(144);
  });

  // Review Focus: the stat counts the free matching pairs now, so it must not read like moves made (or pairs taken).
  it('the stat that counts free matching pairs is called Open pairs, with short words for the phone strip', () => {
    const labels = () => Array.from(document.querySelectorAll('.arc-stat dt')).map((d) => d.textContent ?? '');
    const expected = { en: ['Score', 'Best', 'Tiles', 'Open pairs', 'Time'], hu: ['Pont', 'Rekord', 'Lapok', 'Szabad pár', 'Idő'], de: ['Punkte', 'Rekord', 'Steine', 'Freie Paare', 'Zeit'] };
    for (const lang of ['en', 'hu', 'de'] as const) {
      cleanup();
      applyLang(lang, { silent: true });
      render(<MahjongGame />);
      expect(labels()).toEqual(expected[lang]);
      expect(stats()).not.toMatch(/Moves|Lépések|Züge/);
      // At 375 px a strip column holds about 7 capitals per line (the open-pairs label wraps between its words).
      for (const word of labels().flatMap((l) => l.split(' '))) expect(word.length, `${lang} ${word}`).toBeLessThanOrEqual(7);
    }
  });

  // Review Focus: the score note states the real maximum of the chosen layout, not the 3000 portal cap.
  it('the score note states the layout\'s real maximum', () => {
    render(<MahjongGame />);
    expect(document.body.textContent).toContain('A perfect game on this layout pays 2,880 points.');
    expect(document.body.textContent).not.toMatch(/3,000/);
    act(() => void fireEvent.click(screen.getByRole('button', { name: /Bridge/ })));
    expect(document.body.textContent).toContain('A perfect game on this layout pays 1,280 points.');
  });

  it('embedded hides the title', () => {
    const { rerender } = render(<MahjongGame />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    rerender(<MahjongGame embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('every tile has a name with its face and whether it is free', () => {
    const { container } = started();
    for (const el of tileEls(container)) expect(el.getAttribute('aria-label')).toMatch(/, (free|blocked)$/);
    const free = tileEls(container).filter((el) => el.dataset.free);
    expect(free.length).toBeGreaterThan(4);
    expect(tileEls(container).length).toBeGreaterThan(free.length);
  });

  it('clicking a blocked tile does nothing', () => {
    const { container } = started();
    tap(blockedTile(container));
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
  });

  it('a free tile is lifted and outlined (selected), a second click deselects it', () => {
    const { container } = started();
    const [a] = freePairInDom(container);
    tap(a);
    expect(a.dataset.selected).toBe('true');
    expect(a.getAttribute('aria-pressed')).toBe('true');
    expect(a.getAttribute('aria-label')).toContain('selected');
    tap(a);
    expect(a.dataset.selected).toBeUndefined();
  });

  it('two free matching tiles are removed, 10 points per pair', () => {
    const { container } = started();
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    expect(container.contains(a)).toBe(false);
    expect(container.contains(b)).toBe(false);
    expect(tiles()).toBe(142);
    expect(score()).toBe(10);
  });

  it('a free tile that does not match moves the selection', () => {
    const { container } = started();
    const [a] = freePairInDom(container);
    const other = freeNonMatch(container, a);
    tap(a);
    tap(other);
    expect(a.dataset.selected).toBeUndefined();
    expect(other.dataset.selected).toBe('true');
    expect(tiles()).toBe(144);
  });

  it('undo (button and Z) puts the pair back', () => {
    const { container } = started();
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    expect(tiles()).toBe(142);
    click('Undo');
    expect(tiles()).toBe(144);
    expect(score()).toBe(0);
    expect(container.querySelector(`[data-tile="${a.dataset.tile}"]`)).toBeTruthy();
    const [c, d] = freePairInDom(container);
    tap(c);
    tap(d);
    act(() => key('z'));
    expect(tiles()).toBe(144);
    expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('disabled')).toBe(true);
  });

  it('the hint outlines a free matching pair and costs 30 once, not per press', () => {
    const { container } = resumed(5); // 50 points
    expect(score()).toBe(50);
    act(() => key('h'));
    const hinted = container.querySelectorAll('[data-hint]');
    expect(hinted).toHaveLength(2);
    expect([...hinted].every((el) => (el as HTMLElement).dataset.free)).toBe(true);
    expect(hinted[0]!.getAttribute('aria-label')).toContain('hint');
    expect(score()).toBe(20);
    act(() => key('h'));
    expect(score()).toBe(20);
    // Taking the hinted pair removes the hint.
    tap(hinted[0]!);
    tap(hinted[1]!);
    expect(container.querySelectorAll('[data-hint]')).toHaveLength(0);
    expect(score()).toBe(30);
  });

  it('"Show free tiles" outlines exactly the free tiles and remembers the choice', () => {
    const { container, unmount } = started();
    expect(container.querySelectorAll('[data-outline]')).toHaveLength(0);
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Show free tiles/ })));
    const outlined = container.querySelectorAll('[data-outline]');
    expect(outlined.length).toBe(container.querySelectorAll('[data-free]').length);
    expect(outlined.length).toBeGreaterThan(0);
    unmount();
    const again = render(<MahjongGame />);
    expect(again.container.querySelectorAll('[data-outline]').length).toBeGreaterThan(0);
  });

  it('shuffle keeps the faces, clears the undo history and costs 100', () => {
    const state = stateAfter('cross', 1, 20); // 200 points
    saveGame(state);
    const { container } = render(<MahjongGame />);
    click('Resume');
    expect(score()).toBe(200);
    const before = tileEls(container).map((el) => el.dataset.face).sort();
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('disabled')).toBe(false);
    click(/Shuffle/);
    expect(score()).toBe(110);
    expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('disabled')).toBe(true);
    const after = tileEls(container).map((el) => el.dataset.face).sort();
    expect(after).toHaveLength(before.length - 2);
    expect(tiles()).toBe(before.length - 2);
  });

  it('the S key shuffles too', () => {
    resumed(20);
    act(() => key('s'));
    expect(score()).toBe(100);
  });

  it('No more moves: a banner offers Shuffle or End, and the shuffle leaves a clearable board', () => {
    saveGame(stuckState());
    const { container } = render(<MahjongGame />);
    click('Resume');
    const banner = screen.getByTestId('mahjong-stuck');
    expect(banner.textContent).toContain('No more moves.');
    expect(banner.querySelectorAll('button')).toHaveLength(2);
    // The upper tile sits on the lower one; after the shuffle both lie side by side on layer 0.
    act(() => void fireEvent.click(banner.querySelector('button')!));
    expect(screen.queryByTestId('mahjong-stuck')).toBeNull();
    expect(tileEls(container).map((el) => el.dataset.z)).toEqual(['0', '0']);
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    expect(tiles()).toBe(0);
  });

  it('No more moves: End game finishes with the pairs so far', () => {
    const onGameOver = vi.fn();
    saveGame(stuckState());
    render(<MahjongGame onGameOver={onGameOver} />);
    click('Resume');
    act(() => void fireEvent.click(within(screen.getByTestId('mahjong-stuck')).getByRole('button', { name: 'End game' })));
    expect(screen.getByRole('dialog', { name: 'Finished early' })).toBeTruthy();
    expect(onGameOver).toHaveBeenCalledWith(300, { finished: true }); // 30 pairs
  });

  it('clearing the board ends the game: result card, onGameOver and the best of the layout', () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    const { container } = resumed('last', { onGameOver, onRunEnd }, 155);
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    expect(tiles()).toBe(0);
    expect(score()).toBe(310 + 310 + 620); // cross at par
    expect(onGameOver).toHaveBeenCalledWith(1240);
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'win', score: 1240, ranked: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => void vi.advanceTimersByTime(900));
    const card = screen.getByRole('dialog', { name: 'Board cleared!' });
    expect(card.textContent).toContain('1,240 points: a new best for this layout!');
    expect(readJSON<Record<string, number>>(BEST_KEY, {})).toMatchObject({ cross: 1240 });
    expect(loadSession('mahjong', SESSION_SCHEMA)).toBeNull();
  });

  it('a lower score on the same layout is not a new best', () => {
    localStorage.setItem(BEST_KEY, JSON.stringify({ cross: 5000 }));
    const { container } = resumed('last', {}, 155);
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    act(() => void vi.advanceTimersByTime(900));
    expect(screen.getByRole('dialog', { name: 'Board cleared!' }).textContent).toContain('Best: 5,000');
  });

  it('arrow keys move over the free tiles; Space selects the cursor tile', () => {
    const { container } = started();
    act(() => key('ArrowRight'));
    const active = document.activeElement as HTMLElement;
    expect(active.dataset.tile).toBeTruthy();
    expect(active.dataset.free).toBe('true');
    act(() => key('ArrowLeft'));
    act(() => key('ArrowDown'));
    expect((document.activeElement as HTMLElement).dataset.free).toBe('true');
    // Without a focused control the global key selects the cursor tile.
    (document.activeElement as HTMLElement).blur();
    act(() => key(' '));
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(1);
  });

  it('only one tile is a tab stop', () => {
    const { container } = started();
    expect(tileEls(container).filter((el) => el.tabIndex === 0)).toHaveLength(1);
  });

  it('picking another layout deals it; in the middle of a game it asks first', () => {
    const { container } = render(<MahjongGame />);
    click(/Cross/);
    expect(tileEls(container)).toHaveLength(62);
    act(() => key(' '));
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    click(/Bridge/);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect(tileEls(container)).toHaveLength(60);
    act(() => key('Escape'));
    expect(tileEls(container)).toHaveLength(60);
    click(/Bridge/);
    act(() => key('Enter'));
    expect(tileEls(container)).toHaveLength(64);
    expect(readJSON<{ layout: string }>('mahjong.setup', { layout: '' }).layout).toBe('bridge');
  });

  it('Pause hides the tiles; Resume brings them back', () => {
    const { container } = started();
    act(() => key('p'));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    expect(screen.getByTestId('mahjong-board').dataset.hidden).toBe('true');
    tap(freePairInDom(container)[0]);
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
    act(() => key('p'));
    expect(screen.getByTestId('mahjong-board').dataset.hidden).toBeUndefined();
  });

  it('Start over (R) restarts after a confirm', () => {
    const { container } = started();
    const [a, b] = freePairInDom(container);
    tap(a);
    tap(b);
    act(() => key('r'));
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    act(() => key('Enter'));
    expect(tiles()).toBe(144);
  });

  it('saves progress and restores it paused, without a selection, with the timer continuing', () => {
    const first = started();
    const [a, b] = freePairInDom(first.container);
    tap(a);
    tap(b);
    const [c] = freePairInDom(first.container);
    tap(c); // a selection is pending
    act(() => void vi.advanceTimersByTime(5000));
    const saved = loadSession<{ play: { removed: number[] } }>('mahjong', SESSION_SCHEMA);
    expect(saved?.data.play.removed).toHaveLength(2);
    const board = tileEls(first.container).map((el) => el.dataset.tile);
    first.unmount();

    const { container } = render(<MahjongGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(tileEls(container).map((el) => el.dataset.tile)).toEqual(board);
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
    expect(tiles()).toBe(142);
    expect(stats()).toMatch(/Time\s*00:0[45]/);
    click('Resume');
    act(() => void vi.advanceTimersByTime(3000));
    expect(stats()).toMatch(/Time\s*00:0[78]/);
  });

  it('resumes tiles that a shuffle moved: the board is drawn from the saved slots', () => {
    const state = stuckState();
    saveGame(state);
    const { container } = render(<MahjongGame />);
    click('Resume');
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Shuffle' })));
    act(() => void vi.advanceTimersByTime(1500));
    const saved = loadSession<{ play: { tiles: { id: number; slot: { z: number } }[]; removed: number[] } }>('mahjong', SESSION_SCHEMA);
    expect(saved).not.toBeNull();
    const left = remaining(state).map((t) => t.id);
    const savedZ = saved!.data.play.tiles.filter((t) => left.includes(t.id)).map((t) => t.slot.z);
    expect(savedZ).toEqual([0, 0]);
    expect(tileEls(container).map((el) => el.dataset.z)).toEqual(['0', '0']);
  });

  it('a save whose position is cleared is not resumed', () => {
    const s = stateAfter('cross', 1, 31);
    expect(freeIds(s).size).toBe(0);
    saveGame(s);
    render(<MahjongGame />);
    expect(screen.getByRole('dialog', { name: 'Mahjong Solitaire' })).toBeTruthy();
  });

  it('a corrupt save is ignored', () => {
    localStorage.setItem('arcade.session.mahjong', '{"v":1,"data":{"v":1,"play":{}}}');
    render(<MahjongGame />);
    expect(screen.getByRole('dialog', { name: 'Mahjong Solitaire' })).toBeTruthy();
  });

  it('shows the faces of the tiles in Hungarian too', () => {
    applyLang('hu', { silent: true });
    const { container } = render(<MahjongGame />);
    expect(container.querySelector('[data-tile]')?.getAttribute('aria-label')).toMatch(/, (szabad|zárt)$/);
    expect(screen.getByRole('button', { name: /Kereszt/ })).toBeTruthy();
  });
});
