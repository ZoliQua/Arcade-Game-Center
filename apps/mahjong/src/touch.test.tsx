import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MahjongGame } from './MahjongGame';
import { blockedTile, freeNonMatch, freePairInDom, key, tileEls } from './test/mahjong';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(true);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tap = (el: Element) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.click(el);
  });

function started() {
  const view = render(<MahjongGame />);
  act(() => key(' '));
  return view;
}

describe('Mahjong touch controls', () => {
  it('the board sits in a tap frame', () => {
    const { container } = render(<MahjongGame />);
    expect(screen.getByTestId('mahjong-frame').classList.contains('arc-board-tap')).toBe(true);
    expect(screen.getByTestId('mahjong-frame').contains(screen.getByTestId('mahjong-board'))).toBe(true);
    expect(tileEls(container)).toHaveLength(144);
  });

  it('a tap on a free tile selects it, a tap on its twin removes the pair', () => {
    const { container } = started();
    const [a, b] = freePairInDom(container);
    tap(a);
    expect(a.dataset.selected).toBe('true');
    tap(b);
    expect(container.contains(a)).toBe(false);
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Tiles\s*142/);
  });

  it('a tap on another tile moves the selection', () => {
    const { container } = started();
    const [a] = freePairInDom(container);
    const other = freeNonMatch(container, a);
    tap(a);
    tap(other);
    expect(other.dataset.selected).toBe('true');
  });

  it('a tap on a blocked tile selects nothing', () => {
    const { container } = started();
    tap(blockedTile(container));
    expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
  });

  it('shows touch help instead of the key list', () => {
    render(<MahjongGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a free tile');
    expect(screen.queryByText('Move over the free tiles')).toBeNull();
  });

  it('the aid buttons are on the page for touch play', () => {
    started();
    for (const name of ['Undo', 'Hint (−30)', 'Shuffle (−100)']) expect(screen.getByRole('button', { name })).toBeTruthy();
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<MahjongGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
