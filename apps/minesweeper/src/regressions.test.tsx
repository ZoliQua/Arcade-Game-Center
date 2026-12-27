import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MinesweeperGame } from './MinesweeperGame';
import { cell, key, openCount } from './test/minefield';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.25);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const board = () => screen.getByRole('group', { name: /Minefield/ });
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
  it('Space on the start card starts after a click on a mode button', () => {
    render(<MinesweeperGame />);
    const hex = button('Hexagonal');
    mouseClick(hex);
    expect(screen.getByRole('dialog', { name: 'Minesweeper' })).toBeTruthy();
    keyOn(hex, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hex);
  });

  it('Enter on the confirm card confirms after a click on a level button', () => {
    const { container } = render(<MinesweeperGame />);
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, 40)));
    expect(openCount(container)).toBeGreaterThan(0);
    const expert = button('Expert');
    mouseClick(expert);
    expect(screen.getByRole('dialog', { name: 'Abandon this board?' })).toBeTruthy();
    keyOn(expert, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Abandon this board?' })).toBeNull();
    expect(board().getAttribute('data-cols')).toBe('30');
  });
});

describe('a button that had keyboard focus and is then clicked', () => {
  it('gives Space to the start card', () => {
    render(<MinesweeperGame />);
    const hex = button('Hexagonal');
    act(() => hex.focus());
    act(() => {
      fireEvent.pointerDown(hex, { button: 0 });
      fireEvent.pointerUp(hex, { button: 0 });
      fireEvent.click(hex);
    });
    keyOn(hex, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('keyboard-only play keeps the card keys', () => {
  // Enter on a keyboard-focused level button opens "Abandon this board?"; the next Enter confirms it (no re-click).
  it('Enter confirms the card opened with the keyboard from a level button', () => {
    const { container } = render(<MinesweeperGame />);
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, 40)));
    const expert = button('Expert');
    act(() => expert.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(expert, { key: 'Enter' });
      fireEvent.click(expert);
    });
    expect(screen.getByRole('dialog', { name: 'Abandon this board?' })).toBeTruthy();
    expect((expert as HTMLButtonElement).disabled).toBe(true);
    expect((button('Hexagonal') as HTMLButtonElement).disabled).toBe(true);
    keyOn(expert, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Abandon this board?' })).toBeNull();
    expect(board().getAttribute('data-cols')).toBe('30');
  });
});
