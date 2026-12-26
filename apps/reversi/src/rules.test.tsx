import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { flipsFor, initialBoard } from './logic/board';
import { MAX_SCORE, reversiScore } from './logic/scoring';
import { ReversiGame } from './ReversiGame';
import { cell, key, OPENING } from './test/reversi';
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
const LEVEL_HU = { easy: 'Könnyű', medium: 'Közepes', hard: 'Nehéz' } as const;

describe('Reversi rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<ReversiGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Két játékos' })));
    act(() => key(' '));
    const [r, c] = OPENING[0]!;
    act(() => void fireEvent.click(cell(container, r, c)));
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Reversi — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(cell(container, r, c).dataset.disc).toBe('dark');
  });

  it('keeps R for a new game: the Rules dialog has no R hotkey', () => {
    render(<ReversiGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<ReversiGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Kattints egy ponttal jelölt mezőre');
    unmount();
    setCoarsePointer(true);
    render(<ReversiGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    const text = dialog().textContent ?? '';
    expect(text).toContain('Koppints egy ponttal jelölt mezőre a korong lerakásához.');
    expect(text).toContain('Csak a ponttal jelölt mezőkre lehet lépni');
  });

  it('states the rules: flipping, passing, the end of the game and who moves first', () => {
    render(<ReversiGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('A sötét kezd.');
    expect(text).toContain('Minden lépésnek fordítania kell');
    expect(text).toContain('passzol, és a másik folytatja');
    expect(text).toContain('akkor is, ha maradt üres mező');
  });

  it('prints every scoring number from the real scoring helper', () => {
    render(<ReversiGame />);
    openRules();
    const text = dialog().textContent ?? '';
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const win = (mine: number, theirs: number) => hu(reversiScore({ outcome: 'win', difficulty: level, mine, theirs }));
      const draw = hu(reversiScore({ outcome: 'draw', difficulty: level, mine: 32, theirs: 32 }));
      expect(text).toContain(`${LEVEL_HU[level]}: a győzelem egykorongos előnnyel ${win(33, 32)}, 64–0 esetén ${win(64, 0)} pontot ér; a döntetlen ${draw} pont.`);
    }
    expect(text).toContain(`Egy játszma legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
    expect(text).toContain('A vereség, az idő előtti befejezés és a kétjátékos játszma 0 pontot ér.');
  });

  it('has a described diagram: one move flipping a row and a diagonal, following dental mode', () => {
    const { unmount } = render(<ReversiGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(img.getAttribute('aria-label')).toContain('sor');
    expect(img.getAttribute('aria-label')).toContain('átlón');
    // 6 discs before the move, 7 after it; four flipped discs wear a ring and the new one is marked.
    expect(img.querySelectorAll('[data-testid^="disc-"]')).toHaveLength(13);
    expect(img.querySelectorAll('[data-diagram="flipped"]')).toHaveLength(4);
    expect(img.querySelectorAll('[data-diagram="placed"]')).toHaveLength(1);
    expect(img.querySelectorAll('[data-diagram="target"]')).toHaveLength(1);
    expect(dialog().textContent).toContain('Egy lépés egy sort és egy átlót is átfordíthat');
    unmount();
    applyDental(true, { silent: true });
    render(<ReversiGame />);
    openRules();
    const tooth = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(tooth.getAttribute('aria-label')).toContain('szuvas fog');
    expect(tooth.querySelectorAll('[data-testid="reversi-disc-decayed"]')).toHaveLength(9);
    expect(tooth.querySelectorAll('[data-testid="reversi-disc-tooth"]')).toHaveLength(4);
    expect(dialog().textContent).toContain('ép fogsor szuvassá válik');
  });

  it.each([false, true])('draws a move the engine agrees with: the new disc flips exactly the row and the diagonal shown (dental %s)', (dental) => {
    applyDental(dental, { silent: true });
    render(<ReversiGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    const size = 20;
    const squareOf = (el: Element) => {
      const x = Number(el.getAttribute('x')) + Number(el.getAttribute('width')) / 2;
      const y = Number(el.getAttribute('y')) + Number(el.getAttribute('height')) / 2;
      return [Math.floor(y / size), Math.floor(x / size)] as const;
    };
    const before = img.querySelector('[data-diagram="before"]')!;
    const board = initialBoard().map(() => null) as ReturnType<typeof initialBoard>;
    const light: number[] = [];
    for (const disc of Array.from(before.querySelectorAll('svg[data-disc-box]'))) {
      const [r, c] = squareOf(disc);
      const side = disc.querySelector('svg')!.getAttribute('data-side') as 'dark' | 'light';
      board[r! * 8 + c!] = side;
      if (side === 'light') light.push(r! * 8 + c!);
    }
    const ring = before.querySelector('[data-diagram="target"] circle')!;
    const target = Math.floor(Number(ring.getAttribute('cy')) / size) * 8 + Math.floor(Number(ring.getAttribute('cx')) / size);
    expect(flipsFor(board, 'dark', target).sort((a, b) => a - b)).toEqual(light.sort((a, b) => a - b));
    // The after panel shows those very squares (and the new one) as dark discs.
    const after = img.querySelector('[data-diagram="after"]')!;
    const flipped = Array.from(after.querySelectorAll('svg[data-diagram="flipped"]')).map((d) => squareOf(d)[0] * 8 + squareOf(d)[1]);
    expect(flipped.sort((a, b) => a - b)).toEqual(light);
    expect(squareOf(after.querySelector('svg[data-diagram="placed"]')!)[0] * 8 + squareOf(after.querySelector('svg[data-diagram="placed"]')!)[1]).toBe(target);
    for (const d of Array.from(after.querySelectorAll('svg[data-disc-box]'))) expect(d.querySelector('svg')!.getAttribute('data-side')).toBe('dark');
  });

  it('keeps the game when the language changes inside the rules', () => {
    const { container } = render(<ReversiGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Két játékos' })));
    act(() => key(' '));
    const [r, c] = OPENING[0]!;
    act(() => void fireEvent.click(cell(container, r, c)));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Reversi — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('setzt aus');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(cell(container, r, c).dataset.disc).toBe('dark');
  });
});
