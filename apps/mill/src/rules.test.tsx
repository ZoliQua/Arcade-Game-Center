import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { legalMoves, play, removable } from './logic/game';
import { MAX_SCORE, millScore } from './logic/scoring';
import { MillGame } from './MillGame';
import { DIAGRAM_SLIDE } from './logic/diagram';
import { key, point } from './test/mill';
import { stateOf } from './test/boards';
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

describe('Mill rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<MillGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Két játékos' })));
    act(() => key(' '));
    act(() => void fireEvent.click(point(container, 0)));
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Malom — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(point(container, 0).dataset.piece).toBe('light');
  });

  it('keeps R for a new game: the Rules dialog has no R hotkey', () => {
    render(<MillGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<MillGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Kattints egy pontra');
    unmount();
    setCoarsePointer(true);
    render(<MillGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    const text = dialog().textContent ?? '';
    expect(text).toContain('Koppints egy pontra a bábu lerakásához, felvételéhez és letételéhez');
    expect(text).toContain('a többi pont nem csinál semmit');
  });

  it('states the rules: placing, sliding, flying, mills, the end and who moves first', () => {
    render(<MillGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('A világos kezd; mindkét félnek kilenc bábuja van.');
    expect(text).toContain('Lerakás:');
    expect(text).toContain('Csúsztatás:');
    expect(text).toContain('Repülés: aki három bábura fogyott');
    expect(text).toContain('A malomban álló bábu védett');
    expect(text).toContain('háromnál kevesebb bábuja marad');
    expect(text).toContain('harmadszor jön létre');
    expect(text).toContain('fejenként ötven lépés');
  });

  it('prints every scoring number from the real scoring helper', () => {
    render(<MillGame />);
    openRules();
    const text = dialog().textContent ?? '';
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const win = (kept: number) => hu(millScore({ outcome: 'win', difficulty: level, kept }));
      const draw = hu(millScore({ outcome: 'draw', difficulty: level, kept: 5 }));
      expect(text).toContain(`${LEVEL_HU[level]}: a győzelem három megtartott bábuval ${win(3)}, mind a kilenccel ${win(9)} pontot ér; a döntetlen ${draw} pont.`);
    }
    expect(text).toContain(`Egy játszma legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
    expect(text).toContain('A vereség, az idő előtti befejezés és a kétjátékos játszma 0 pontot ér.');
  });

  it('has a described diagram: a slide that closes a mill, following dental mode', () => {
    const { unmount } = render(<MillGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(img.getAttribute('aria-label')).toContain('malmot zár');
    expect(img.getAttribute('aria-label')).toContain('szaggatott gyűrűt');
    // Four light and four dark pieces in each panel; a slide arrow before, a mill bar and a removal ring after.
    expect(img.querySelectorAll('[data-testid^="piece-"]')).toHaveLength(16);
    expect(img.querySelectorAll('[data-diagram="slide"]')).toHaveLength(1);
    expect(img.querySelectorAll('[data-diagram="mill"]')).toHaveLength(1);
    expect(img.querySelectorAll('[data-diagram="removable"]')).toHaveLength(1);
    expect(dialog().textContent).toContain('A vonal mentén csúsztatva is zárható malom');
    unmount();
    applyDental(true, { silent: true });
    render(<MillGame />);
    openRules();
    const tooth = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(tooth.getAttribute('aria-label')).toContain('szuvas fog');
    expect(tooth.querySelectorAll('[data-testid="mill-piece-tooth"]')).toHaveLength(8);
    expect(tooth.querySelectorAll('[data-testid="mill-piece-decayed"]')).toHaveLength(8);
    expect(dialog().textContent).toContain('ép fogakból álló malom');
  });

  it.each([false, true])('draws a move the engine agrees with: the slide closes the mill and the ring marks a takeable piece (dental %s)', (dental) => {
    applyDental(dental, { silent: true });
    render(<MillGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    // Read the pieces back from the drawing: each piece box names its lattice point and its side.
    const read = (panel: Element) => {
      const board = Array<'light' | 'dark' | null>(24).fill(null);
      for (const box of Array.from(panel.querySelectorAll('svg[data-piece-box]'))) {
        board[Number(box.getAttribute('data-point'))] = box.querySelector('svg')!.getAttribute('data-side') as 'light' | 'dark';
      }
      return board;
    };
    const start = stateOf('.'.repeat(24), 'light');
    const before = { ...start, board: read(img.querySelector('[data-diagram="before"]')!) };
    expect(legalMoves(before).some((m) => m.from === DIAGRAM_SLIDE.from && m.to === DIAGRAM_SLIDE.to)).toBe(true);
    const after = play(before, DIAGRAM_SLIDE);
    expect(after.millLine).toEqual([0, 1, 2]);
    expect(after.pendingRemoval).toBe(true);
    // The after panel shows exactly the engine's position (the ring only marks a piece, it does not remove it).
    expect(read(img.querySelector('[data-diagram="after"]')!)).toEqual(after.board);
    const ring = Number(img.querySelector('[data-diagram="removable"]')!.getAttribute('data-point'));
    expect(removable(after)).toContain(ring);
    expect(after.board[ring]).toBe('dark');
  });

  it('keeps the game when the language changes inside the rules', () => {
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Két játékos' })));
    act(() => key(' '));
    act(() => void fireEvent.click(point(container, 0)));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Mühle — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('Setzen:');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(point(container, 0).dataset.piece).toBe('light');
  });
});
