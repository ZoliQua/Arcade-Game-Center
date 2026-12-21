import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SolitaireGame } from './SolitaireGame';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const key = (k: string) => act(() => void fireEvent.keyDown(window, { key: k }));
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
  it('Enter on the start card starts after a click on a mode button', () => {
    render(<SolitaireGame />);
    const freecell = button('FreeCell');
    mouseClick(freecell);
    expect(screen.getByRole('dialog', { name: 'Solitaire' })).toBeTruthy();
    keyOn(freecell, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(freecell);
  });

  it('a mode button reached with the keyboard keeps Enter', () => {
    render(<SolitaireGame />);
    const freecell = button('FreeCell');
    act(() => freecell.focus());
    keyOn(freecell, 'Enter');
    expect(screen.getByRole('dialog', { name: 'Solitaire' })).toBeTruthy();
  });

  it('Enter on the confirm card switches after a click on a mode button', () => {
    render(<SolitaireGame />);
    key('Enter');
    key('d');
    const spider = button('Spider');
    mouseClick(spider);
    expect(screen.getByRole('dialog', { name: 'Switch to Spider · 1 suit?' })).toBeTruthy();
    keyOn(spider, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Switch to Spider · 1 suit?' })).toBeNull();
    expect(document.querySelectorAll('[data-pile="tableau"]')).toHaveLength(10);
  });
});
