import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { faceArt } from './components/faces';
import { FULL_SET } from './logic/tiles';
import { MahjongGame } from './MahjongGame';
import { freePairInDom, key, tileEls } from './test/mahjong';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  applyDental(false, { silent: true });
  vi.useRealTimers();
});

const board = () => screen.getByTestId('mahjong-board');
const artOf = (el: Element) => el.querySelector('svg')!.dataset.art!;
const tap = (el: Element) => act(() => void fireEvent.click(el));
const CLASSIC = new Set(FULL_SET.map((f) => faceArt(f, false)));
const DENTAL = /^(incisor|molar|canine)-[1-9]$|^d-(mirror|probe|brush|floss|syringe|crown|drill|smile|paste|germ|xray|rinse)$/;

function started() {
  const view = render(<MahjongGame />);
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws every tile of the board with a dental face, none of the classic art', () => {
    applyDental(true);
    const { container } = started();
    expect(screen.getByTestId('mahjong-frame').getAttribute('data-dental')).toBe('true');
    expect(board().getAttribute('data-dental')).toBe('true');
    const arts = tileEls(container).map(artOf);
    expect(arts).toHaveLength(144);
    for (const a of arts) {
      expect(a, a).toMatch(DENTAL);
      expect(CLASSIC.has(a)).toBe(false);
    }
  });

  it('with dental mode off the classic faces are drawn', () => {
    const { container } = started();
    expect(board().getAttribute('data-dental')).toBe('false');
    for (const el of tileEls(container)) expect(CLASSIC.has(artOf(el))).toBe(true);
  });

  it('names the tiles by their dental faces for screen readers, in the active language', () => {
    applyDental(true);
    const { container } = started();
    const names = tileEls(container).map((el) => el.getAttribute('aria-label')!);
    expect(names.some((n) => /^(Incisors|Molars|Canines) \d, /.test(n))).toBe(true);
    expect(names.some((n) => /^(Mirror|Probe|Brush|Floss|Syringe|Crown|Drill|Smile \d|Toothpaste|Germ|X-ray|Rinse), /.test(n))).toBe(true);
    expect(names.every((n) => !/Circles|Bars|Stars|wind|Dragon|Flower|Spring|Summer|Autumn|Winter/.test(n))).toBe(true);
    act(() => applyLang('hu'));
    expect(tileEls(container).some((el) => /^(Metszők|Őrlők|Szemfogak) \d, /.test(el.getAttribute('aria-label')!))).toBe(true);
  });

  it('toggling dental mode mid-game keeps the tiles, the selection and the clock', () => {
    const { container } = started();
    const [a, b] = freePairInDom(container);
    tap(a);
    act(() => void vi.advanceTimersByTime(3100));
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toContain('00:03');
    const ids = tileEls(container).map((el) => el.dataset.tile);

    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(board().getAttribute('data-dental')).toBe('true');
    expect(tileEls(container).map((el) => el.dataset.tile)).toEqual(ids);
    expect(a.getAttribute('aria-pressed')).toBe('true');
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');
    tap(b);
    expect(tileEls(container)).toHaveLength(142);

    act(() => applyDental(false));
    expect(board().getAttribute('data-dental')).toBe('false');
  });

  it('the hint names the pair by its dental names', () => {
    applyDental(true);
    started();
    act(() => void fireEvent.click(screen.getByRole('button', { name: /^Hint/ })));
    expect(screen.getByTestId('mahjong-hint').textContent).toMatch(/^Hint: .+ and .+ go together\.$/);
    expect(screen.getByTestId('mahjong-hint').textContent).not.toMatch(/Circles|Bars|Stars|wind/);
  });

  it('explains the dental faces in the layout panel', () => {
    applyDental(true);
    render(<MahjongGame />);
    expect(document.body.textContent).toContain('suits are teeth');
  });
});
