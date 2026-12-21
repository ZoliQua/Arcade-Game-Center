import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { DamaGame } from './DamaGame';
import { cell, key, saveGame } from './test/dama';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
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
    render(<DamaGame />);
    const hard = button('Hard');
    mouseClick(hard);
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hard);
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<DamaGame />);
    const hard = button('Hard');
    act(() => hard.focus());
    keyOn(hard, ' ');
    expect(screen.getByRole('dialog', { name: 'Checkers' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a board square', () => {
    saveGame('hu8', 'medium', { white: [[4, 3]], black: [[3, 4]] });
    const { container } = render(<DamaGame />);
    act(() => key('p'));
    mouseClick(cell(container, 4, 3));
    const target = cell(container, 2, 5);
    mouseClick(target);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('dialog', { name: 'You win!' })).toBeTruthy();
    keyOn(target, ' ');
    expect(screen.queryByRole('dialog', { name: 'You win!' })).toBeNull();
    expect(cell(container, 5, 0).dataset.piece).toBe('white'); // a fresh board
  });

  it('Enter on the confirm card confirms after a click on a rule button', () => {
    const { container } = render(<DamaGame />);
    act(() => void fireEvent.click(button('Easy')));
    act(() => key(' '));
    act(() => void fireEvent.click(cell(container, 5, 0)));
    act(() => void fireEvent.click(cell(container, 4, 1)));
    const intl = button('10×10 International');
    mouseClick(intl);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(intl, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(container.querySelector('[data-size="10"]')).toBeTruthy();
  });
});
