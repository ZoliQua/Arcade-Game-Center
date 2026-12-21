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

  it('a button reached with the keyboard keeps Enter', () => {
    render(<NutSortGame />);
    const b = bolt(0);
    act(() => b.focus());
    keyOn(b, 'Enter');
    expect(screen.getByRole('dialog', { name: 'Nut Sort' })).toBeTruthy();
  });
});
