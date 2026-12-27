import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { ReversiGame } from './ReversiGame';
import { play } from './logic/game';
import { cell, key, lastMoveFixture, saveGame } from './test/reversi';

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

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts after a click on a setup button', () => {
    render(<ReversiGame />);
    const hard = button('Hard');
    mouseClick(hard);
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hard);
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<ReversiGame />);
    const hard = button('Hard');
    act(() => hard.focus());
    keyOn(hard, ' ');
    expect(screen.getByRole('dialog', { name: 'Reversi' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a board square', () => {
    const { state, sq } = lastMoveFixture();
    saveGame('pvp', 'dark', state);
    const { container } = render(<ReversiGame />);
    act(() => key('p'));
    const target = cell(container, Math.floor(sq / 8), sq % 8);
    mouseClick(target);
    act(() => void vi.advanceTimersByTime(1000));
    const won = play(state, sq).result!.winner;
    expect(screen.getByRole('dialog', { name: won === 'dark' ? 'Dark wins!' : 'Light wins!' })).toBeTruthy();
    keyOn(target, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 3, 3).dataset.disc).toBe('light'); // a fresh board
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*0/);
  });

  it('Enter on the confirm card confirms after a click on a setup button', () => {
    const { container } = render(<ReversiGame />);
    act(() => void fireEvent.click(button('Easy')));
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, 2, 3)));
    const hard = button('Hard');
    mouseClick(hard);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(cell(container, 2, 3).dataset.disc).toBeUndefined();
  });
});

/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  it('P then Space resumes while a board square has keyboard focus', () => {
    render(<ReversiGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    keyActive('ArrowRight'); // the cursor focuses a board square
    expect(document.activeElement?.hasAttribute('data-sq')).toBe(true);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-sq')).toBe(true); // keyboard focus stays on the board
  });

  it('R then Enter confirms the restart while a board square has keyboard focus', () => {
    const { container } = render(<ReversiGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    act(() => void fireEvent.click(cell(container, 2, 3)));
    act(() => void vi.advanceTimersByTime(1500));
    keyActive('ArrowRight');
    keyActive('r');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyActive('Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*0/);
  });

  // Enter on a keyboard-focused setup button opens "Start over?"; the next Enter confirms it (no re-click).
  it('Enter confirms the restart card opened with the keyboard from a setup button', () => {
    const { container } = render(<ReversiGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    act(() => void fireEvent.click(cell(container, 2, 3)));
    act(() => void vi.advanceTimersByTime(1500));
    const hard = button('Hard');
    act(() => hard.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(hard, { key: 'Enter' });
      fireEvent.click(hard);
    });
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect((hard as HTMLButtonElement).disabled).toBe(true);
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.querySelector('.arc-stats')?.textContent).toMatch(/Moves\s*0/);
  });

  it('a setup button that had keyboard focus and is then clicked gives Space to the card', () => {
    render(<ReversiGame />);
    const hard = button('Hard');
    act(() => hard.focus());
    act(() => {
      fireEvent.pointerDown(hard, { button: 0 });
      fireEvent.pointerUp(hard, { button: 0 });
      fireEvent.click(hard);
    });
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
