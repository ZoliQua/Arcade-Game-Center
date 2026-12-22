import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOVE_MS } from './components/boardGeometry';
import { LEVELS } from './logic/levels';
import { NutSortGame, RESULT_DELAY_MS } from './NutSortGame';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const bolt = (i: number) => screen.getByRole('button', { name: new RegExp(`^Bolt ${i + 1}:`) });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const stat = (label: string) => screen.getByText(label).parentElement?.textContent?.replace(label, '');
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
  it('Enter on the level card goes on after the last bolt was clicked', () => {
    render(<NutSortGame />);
    act(() => void fireEvent.keyDown(window, { key: ' ' }));
    let last = bolt(0);
    for (const [from, to] of LEVELS[0].solution) {
      mouseClick(bolt(from));
      last = bolt(to);
      mouseClick(last);
      wait(MOVE_MS + 10);
    }
    wait(RESULT_DELAY_MS);
    expect(screen.getByRole('dialog', { name: 'Level 1 solved' })).toBeTruthy();
    keyOn(document.activeElement ?? last, 'Enter');
    expect(stat('Level')).toBe('2/20');
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<NutSortGame />);
    const glass = screen.getByRole('button', { name: 'Glass' });
    act(() => glass.focus());
    keyOn(glass, ' ');
    expect(screen.getByRole('dialog', { name: 'Nut Sort' })).toBeTruthy();
  });

  it('a bolt reached with the keyboard gives Enter to the start card (the locked board ignores it)', () => {
    render(<NutSortGame />);
    const b = bolt(0);
    act(() => b.focus());
    keyOn(b, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  it('Enter on the level card goes on while a bolt has keyboard focus', () => {
    render(<NutSortGame />);
    keyActive(' ');
    act(() => bolt(0).focus()); // Tab onto the board
    for (const [from, to] of LEVELS[0].solution) {
      keyActive(String(from + 1));
      keyActive(String(to + 1));
      wait(MOVE_MS + 10);
    }
    wait(RESULT_DELAY_MS);
    expect(screen.getByRole('dialog', { name: 'Level 1 solved' })).toBeTruthy();
    expect(document.activeElement?.getAttribute('role')).toBe('button');
    keyActive('Enter');
    expect(stat('Level')).toBe('2/20');
  });

  it('a button that had keyboard focus and is then clicked gives Enter to the card', () => {
    render(<NutSortGame />);
    const glass = screen.getByRole('button', { name: 'Glass' });
    act(() => glass.focus());
    act(() => {
      fireEvent.pointerDown(glass, { button: 0 });
      fireEvent.pointerUp(glass, { button: 0 });
      fireEvent.click(glass);
    });
    keyOn(glass, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
