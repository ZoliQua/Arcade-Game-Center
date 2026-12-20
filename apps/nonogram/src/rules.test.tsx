import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { BASE_POINTS, HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, nonogramScore, PAR_MINUTES } from './logic/scoring';
import { NonogramGame } from './NonogramGame';
import { DIAGRAM_CLUE, DIAGRAM_SIZE } from './rules';
import { SIZES } from './pictures/types';
import { setCoarsePointer } from './test/touchEnv';
import { cell, key, tap } from './test/ui';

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

describe('Nonogram rules dialog', () => {
  it('shows a Rules button; opening mid-game pauses and closing leaves it paused', () => {
    const onStatusChange = vi.fn();
    const { container } = render(<NonogramGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('button', { name: /Szabályok/ })).toBeTruthy();
    act(() => key(' '));
    act(() => tap(cell(container, 12)));
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    openRules();
    expect(screen.getByRole('dialog', { name: 'Nonogram — szabályok' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bezárás' }));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(cell(container, 12).dataset.mark).toBe('1');
  });

  it('keeps R for restarting the picture: the Rules dialog has no R hotkey', () => {
    render(<NonogramGame />);
    expect(screen.getByRole('button', { name: /Szabályok/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /szabályok/ })).toBeNull();
  });

  it('lists goal, play, rules, scoring, dental in order; mobile only on touch', () => {
    const { unmount } = render(<NonogramGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(dialog().textContent).toContain('Kattints egy mezőre, vagy a nyilakkal mozogj');
    unmount();
    setCoarsePointer(true);
    render(<NonogramGame />);
    openRules();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód', 'Mobilon']);
    const text = dialog().textContent ?? '';
    expect(text).toContain('Hosszan nyomd meg a mezőt, hogy helyette kizárd.');
    expect(text).toContain('Húzd el az ujjad a jelzések számain az oldal görgetéséhez');
    expect(text).toContain('Teljes képernyő gomb');
  });

  it('explains clues with the worked example, strokes, mistakes and hints with the real penalties', () => {
    render(<NonogramGame />);
    openRules();
    const text = dialog().textContent ?? '';
    expect(text).toContain('A jelzés megadja a kitöltött mezők összefüggő sorozatainak hosszát');
    expect(text).toContain('Példa: egy 5 mezős sorban a 3-as jelzés');
    expect(text).toContain('egyetlen visszavonási lépés');
    expect(text).toContain(`mindegyik ${hu(MISTAKE_PENALTY)} pontba kerül. A rossz kizárás ingyenes.`);
    expect(text).toContain(`Ha játék közben kapcsolod be, a táblán már ott lévő minden rosszul kitöltött mező ${hu(MISTAKE_PENALTY)} pontba kerül, valahányszor bekapcsolod.`);
    expect(text).toContain('A visszavonás nem adja vissza a levont pontokat');
    expect(text).toContain('Nyomj meg egy mezőt');
    expect(text).toContain(`mindegyik segítség ${hu(HINT_PENALTY)} pontba kerül`);
  });

  it('prints every scoring number from the real scoring helpers', () => {
    render(<NonogramGame />);
    openRules();
    const text = dialog().textContent ?? '';
    for (const size of SIZES) {
      const base = nonogramScore({ size, seconds: PAR_MINUTES[size] * 60, mistakes: 0, hints: 0 });
      const min = nonogramScore({ size, seconds: 10 ** 9, mistakes: 0, hints: 0 });
      expect(base).toBe(BASE_POINTS[size]);
      expect(min).toBe(base / 4);
      expect(text).toContain(`${size} × ${size}: ${hu(base)} pont ${hu(PAR_MINUTES[size])} percen belül, büntetések előtt sosem kevesebb, mint ${hu(min)}.`);
    }
    expect(text).toContain(`Minden hiba (bekapcsolt hibaellenőrzéssel) ${hu(MISTAKE_PENALTY)} pontba, minden segítség ${hu(HINT_PENALTY)} pontba kerül`);
    expect(text).toContain(`egy kép legfeljebb ${hu(MAX_SCORE)} pontot hozhat.`);
    expect(text).toContain('Az idő előtti befejezés 0 pontot ér');
  });

  it('has a described diagram of a 5-cell line with clue 3 and its one forced cell', () => {
    render(<NonogramGame />);
    openRules();
    const img = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect([DIAGRAM_SIZE, DIAGRAM_CLUE]).toEqual([5, 3]);
    const at = (kind: string) => Array.from(img.querySelectorAll<SVGElement>(`[data-diagram="${kind}"]`));
    expect(at('forced')).toHaveLength(1);
    expect(at('open')).toHaveLength(4);
    expect(at('forced')[0]!.dataset.c).toBe('2');
    // The three placements of the 3-block: every one covers the forced cell, and no other cell is covered by all three.
    const placements = [0, 1, 2].map((p) => at('placed').filter((el) => el.dataset.p === String(p)).map((el) => Number(el.dataset.c)));
    for (const cells of placements) expect(cells).toHaveLength(3);
    const common = [0, 1, 2, 3, 4].filter((c) => placements.every((cells) => cells.includes(c)));
    expect(common).toEqual([2]);
    expect(img.textContent).toContain('3');
    // Not colour alone: the forced cell is a solid block, the placements are outlined blocks with a different fill pattern.
    expect(at('forced')[0]!.querySelector('rect[data-solid="true"]')).not.toBeNull();
    expect(img.querySelector('[data-diagram="placed"] rect[stroke-dasharray]')).not.toBeNull();
  });

  it('keeps the diagram a flat svg, in dental tones too', () => {
    const { unmount } = render(<NonogramGame />);
    openRules();
    expect(within(dialog()).getByRole('img', { name: /Ábra/ }).querySelectorAll('svg')).toHaveLength(0);
    unmount();
    applyDental(true, { silent: true });
    render(<NonogramGame />);
    openRules();
    const tooth = within(dialog()).getByRole('img', { name: /Ábra/ });
    expect(tooth.getAttribute('aria-label')).toContain('fogszín');
    expect(tooth.querySelectorAll('svg')).toHaveLength(0);
  });

  it('keeps the marks when the language changes inside the rules', () => {
    const { container } = render(<NonogramGame />);
    act(() => key(' '));
    act(() => tap(cell(container, 12)));
    openRules();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Nonogramm — Regeln' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Ziel' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Regeln/ }).textContent).toContain('Hinweis');
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    expect(cell(container, 12).dataset.mark).toBe('1');
  });
});
