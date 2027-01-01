import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MillGame } from './MillGame';
import { key, lastMoveFixture, point, saveGame } from './test/mill';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const onBoard = () => document.querySelectorAll('[data-piece]').length;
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
    render(<MillGame />);
    const hard = button('Hard');
    mouseClick(hard);
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hard);
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<MillGame />);
    const hard = button('Hard');
    act(() => hard.focus());
    keyOn(hard, ' ');
    expect(screen.getByRole('dialog', { name: 'Mill' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a board point', () => {
    saveGame('pvp', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    act(() => key('p'));
    mouseClick(point(container, 3));
    mouseClick(point(container, 2));
    const target = point(container, 16);
    mouseClick(target);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('dialog', { name: 'Light wins!' })).toBeTruthy();
    keyOn(target, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onBoard()).toBe(0); // a fresh board
    expect(document.querySelectorAll('[data-legal]')).toHaveLength(24);
  });

  it('Enter on the confirm card confirms after a click on a setup button', () => {
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(button('Easy')));
    act(() => key(' '));
    act(() => void fireEvent.click(point(container, 0)));
    const hard = button('Hard');
    mouseClick(hard);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(point(container, 0).dataset.piece).toBeUndefined();
  });
});

/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  it('P then Space resumes while a board point has keyboard focus', () => {
    render(<MillGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    keyActive('ArrowRight'); // the cursor focuses a board point
    expect(document.activeElement?.hasAttribute('data-point')).toBe(true);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-point')).toBe(true); // keyboard focus stays on the board
  });

  it('R then Enter confirms the restart while a board point has keyboard focus', () => {
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    act(() => void fireEvent.click(point(container, 0)));
    act(() => void vi.advanceTimersByTime(1500));
    keyActive('ArrowRight');
    keyActive('r');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyActive('Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(onBoard()).toBe(0);
  });

  // Enter on a keyboard-focused setup button opens "Start over?"; the next Enter confirms it (no re-click).
  it('Enter confirms the restart card opened with the keyboard from a setup button', () => {
    const { container } = render(<MillGame />);
    act(() => void fireEvent.click(button('Easy')));
    keyActive(' ');
    act(() => void fireEvent.click(point(container, 0)));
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
    expect(onBoard()).toBe(0);
  });

  it('a setup button that had keyboard focus and is then clicked gives Space to the card', () => {
    render(<MillGame />);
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
