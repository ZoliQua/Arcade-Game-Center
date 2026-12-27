import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { slotIsFree } from './logic/board';
import { BEST_POSSIBLE, CLEAR_POINTS_PER_TILE, COSTS, PAIR_POINTS, PERFECT_POINTS_PER_TILE, TIME_POINTS_PER_TILE } from './logic/scoring';
import { MahjongGame } from './MahjongGame';
import { freePairInDom, key, tileEls } from './test/mahjong';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('hu', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(false);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  applyLang('en', { silent: true });
});

const hu = (n: number) => formatNumber(n, 'hu');
const openRules = () => fireEvent.click(screen.getByRole('button', { name: /Szabályok/ }));
const dialog = () => screen.getByRole('dialog', { name: /szabályok/ });
const headings = () =>
  within(dialog())
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

describe('Mahjong rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<MahjongGame onStatusChange={onStatusChange} />);
    act(() => key(' '));
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Mahjong pasziánsz — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(tileEls(container)).toHaveLength(142);
  });

  it('keeps R for a new game: the Rules dialog has no R hotkey', () => {
    render(<MahjongGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<MahjongGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Kattints egy szabad lapra');
    unmount();
    setCoarsePointer(true);
    render(<MahjongGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    expect(dialog().textContent).toContain('Koppints egy szabad lapra');
  });

  it('states the rules: free tiles, matching, flowers and seasons, and what to do when stuck', () => {
    render(<MahjongGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('Egy lap akkor szabad, ha nincs rajta másik lap, és a bal vagy a jobb oldala nyitott.');
    expect(text).toContain('A Szabad pár számláló mutatja');
    expect(text).toContain('Csak két egyforma lap vehető le együtt');
    expect(text).toContain('Bármelyik két virág egy pár, és bármelyik két évszak is.');
    expect(text).toContain('Ha nincs több szabad pár, keverd meg a megmaradt lapokat');
  });

  it('prints every scoring number from the real scoring constants', () => {
    render(<MahjongGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain(`Minden pár ${hu(PAIR_POINTS)} pontot ér.`);
    expect(text).toContain(`laponként ${hu(CLEAR_POINTS_PER_TILE)} pontot`);
    expect(text).toContain(`legfeljebb ${hu(TIME_POINTS_PER_TILE)} pontot`);
    expect(text).toContain(`Egy tipp ${hu(COSTS.hint)}, egy keverés ${hu(COSTS.shuffle)} pontba kerül.`);
    expect(text).toContain(`laponként ${hu(PERFECT_POINTS_PER_TILE)} pontot ér, a 144 lapos elrendezéseken legfeljebb ${hu(BEST_POSSIBLE)} pontot`);
    expect(BEST_POSSIBLE).toBe(2880);
  });

  it.each([false, true])('has a described diagram whose free and blocked tiles agree with the engine (dental %s)', (dental) => {
    applyDental(dental, { silent: true });
    render(<MahjongGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(img.getAttribute('aria-label')).toContain(dental ? 'fog' : 'szabad');
    const tiles = Array.from(img.querySelectorAll<SVGElement>('[data-diagram-tile]')).map((el) => {
      const [x, y, z] = el.dataset.slot!.split(',').map(Number);
      return { slot: { x: x!, y: y!, z: z! }, state: el.dataset.state };
    });
    expect(tiles.length).toBeGreaterThanOrEqual(4);
    expect(tiles.some((t) => t.state === 'free')).toBe(true);
    expect(tiles.some((t) => t.state === 'blocked')).toBe(true);
    for (const t of tiles) expect(t.state).toBe(slotIsFree(tiles.map((o) => o.slot), t.slot) ? 'free' : 'blocked');
    // Shape, not colour: free tiles carry a tick, blocked ones a cross.
    expect(img.querySelectorAll('[data-mark="free"]')).toHaveLength(tiles.filter((t) => t.state === 'free').length);
    expect(img.querySelectorAll('[data-mark="blocked"]')).toHaveLength(tiles.filter((t) => t.state === 'blocked').length);
    expect(dialog().textContent).toContain('A pipa szabad, az X zárt lapot jelöl');
    // The faces follow the skin.
    const arts = Array.from(img.querySelectorAll<SVGElement>('svg[data-art]')).map((s) => s.dataset.art!);
    expect(arts.length).toBeGreaterThanOrEqual(4);
    for (const a of arts) expect(/^(incisor|molar|canine)-/.test(a)).toBe(dental);
  });

  it('keeps the game when the language changes inside the rules', () => {
    const { container } = render(<MahjongGame />);
    act(() => key(' '));
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Mahjong-Solitär — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('frei');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(tileEls(container)).toHaveLength(142);
  });
});
