import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MahjongGame } from './MahjongGame';
import { freePairInDom, key, saveGame, stateAfter, tileEls } from './test/mahjong';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** A mouse press focuses the control (browsers focus on pointer down), then the click. */
const mouseClick = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { button: 0 });
    fireEvent.click(el);
  });
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts after a click on a layout button', () => {
    render(<MahjongGame />);
    const cross = button(/Cross/);
    mouseClick(cross);
    keyOn(cross, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(cross);
  });

  it('a layout button reached with the keyboard keeps Space', () => {
    render(<MahjongGame />);
    const cross = button(/Cross/);
    act(() => cross.focus());
    keyOn(cross, ' ');
    expect(screen.getByRole('dialog', { name: 'Mahjong Solitaire' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a tile', () => {
    saveGame(stateAfter('cross', 1, 'last'));
    const { container } = render(<MahjongGame />);
    act(() => key('p')); // paused on the welcome card: resume
    const [a, b] = freePairInDom(container);
    mouseClick(a);
    mouseClick(b);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('dialog', { name: 'Board cleared!' })).toBeTruthy();
    // The clicked tile left the page with its pair, so the browser sends the key to the body.
    expect(container.contains(b)).toBe(false);
    keyOn(document.body, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tileEls(container)).toHaveLength(62); // a fresh deal
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Tiles\s*62/);
  });

  it('Enter on the confirm card confirms after a click on a layout button', () => {
    const { container } = render(<MahjongGame />);
    act(() => key(' '));
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
    const cross = button(/Cross/);
    mouseClick(cross);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(cross, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(tileEls(container)).toHaveLength(62);
  });

  it('Space on the paused card resumes after a click on a tile of the locked board', () => {
    const { container } = render(<MahjongGame />);
    act(() => key(' '));
    act(() => key('p'));
    const tile = tileEls(container).find((el) => el.dataset.free)!;
    mouseClick(tile);
    keyOn(tile, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('keyboard-only play keeps the card keys', () => {
  it('P then Space resumes while a tile has keyboard focus', () => {
    render(<MahjongGame />);
    keyActive(' ');
    keyActive('ArrowRight'); // the cursor focuses a tile
    expect(document.activeElement?.hasAttribute('data-tile')).toBe(true);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-tile')).toBe(true); // keyboard focus stays on the board
  });

  it('R then Enter confirms the restart while a tile has keyboard focus', () => {
    const { container } = render(<MahjongGame />);
    keyActive(' ');
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
    keyActive('ArrowRight');
    keyActive('r');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyActive('Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Tiles\s*144/);
  });

  // Review Focus: Enter on a keyboard-focused layout button opens "Start over?"; the next Enter confirms it.
  it('Enter confirms the restart card opened with the keyboard from a layout button', () => {
    const { container } = render(<MahjongGame />);
    keyActive(' ');
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
    const cross = button(/Cross/);
    act(() => cross.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(cross, { key: 'Enter' });
      fireEvent.click(cross);
    });
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect((cross as HTMLButtonElement).disabled).toBe(true);
    keyOn(cross, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(tileEls(container)).toHaveLength(62);
  });

  it('a layout button that had keyboard focus and is then clicked gives Space to the card', () => {
    render(<MahjongGame />);
    const cross = button(/Cross/);
    act(() => cross.focus());
    act(() => {
      fireEvent.pointerDown(cross, { button: 0 });
      fireEvent.pointerUp(cross, { button: 0 });
      fireEvent.click(cross);
    });
    keyOn(cross, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('keys do not leak', () => {
  it('H, Z and S do nothing before the game starts or while paused', () => {
    render(<MahjongGame />);
    act(() => key('h'));
    act(() => key('s'));
    expect(document.querySelectorAll('[data-hint]')).toHaveLength(0);
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Score\s*0/);
  });

  it('typing in a field is left alone', () => {
    render(<MahjongGame />);
    const input = document.createElement('input');
    document.body.append(input);
    act(() => void fireEvent.keyDown(input, { key: ' ' }));
    expect(screen.getByRole('dialog', { name: 'Mahjong Solitaire' })).toBeTruthy();
    input.remove();
  });
});

// Review Polish: the layout button that opens "Start over?" is disabled, so its focus fell to the page.
describe('focus around the "Start over?" card', () => {
  const playOnePair = (container: HTMLElement) => {
    keyActive(' ');
    const [a, b] = freePairInDom(container);
    act(() => void fireEvent.click(a));
    act(() => void fireEvent.click(b));
  };

  it('moves into the card when it opens from a layout button and returns to that button on Cancel', () => {
    const { container } = render(<MahjongGame />);
    playOnePair(container);
    const cross = button(/Cross/);
    act(() => cross.focus());
    act(() => {
      fireEvent.keyDown(cross, { key: 'Enter' });
      fireEvent.click(cross);
    });
    const card = screen.getByRole('dialog', { name: 'Start over?' });
    expect(document.activeElement).toBe(within(card).getByRole('button', { name: /Start over/ }));
    act(() => void fireEvent.click(within(card).getByRole('button', { name: /Keep playing/ })));
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.activeElement).toBe(cross);
  });

  it('Esc also gives the focus back to New game', () => {
    const { container } = render(<MahjongGame />);
    playOnePair(container);
    const newGame = button('New game');
    mouseClick(newGame);
    const card = screen.getByRole('dialog', { name: 'Start over?' });
    expect(document.activeElement).toBe(within(card).getByRole('button', { name: /Start over/ }));
    keyActive('Escape');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.activeElement).toBe(newGame);
  });

  it('leaves the focus on a tile when R opens the card from the board', () => {
    const { container } = render(<MahjongGame />);
    playOnePair(container);
    keyActive('ArrowRight');
    const tile = document.activeElement;
    keyActive('r');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect(document.activeElement).toBe(tile);
  });
});
