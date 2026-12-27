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

/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  it('P then Enter resumes while a pile has keyboard focus', () => {
    render(<SolitaireGame />);
    keyActive('Enter');
    const pile = document.querySelector<HTMLElement>('[data-pile="tableau"][data-index="0"]')!;
    act(() => pile.focus()); // Tab onto a pile
    expect(document.activeElement).toBe(pile);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive('Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(pile);
  });

  // Enter on a keyboard-focused mode button opens the switch card; the next Enter confirms it (no re-click).
  it('Enter confirms the switch card opened with the keyboard from a mode button', () => {
    render(<SolitaireGame />);
    key('Enter');
    key('d');
    const spider = button('Spider');
    act(() => spider.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(spider, { key: 'Enter' });
      fireEvent.click(spider);
    });
    expect(screen.getByRole('dialog', { name: 'Switch to Spider · 1 suit?' })).toBeTruthy();
    expect((spider as HTMLButtonElement).disabled).toBe(true);
    expect((button('New game') as HTMLButtonElement).disabled).toBe(true);
    keyOn(spider, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Switch to Spider · 1 suit?' })).toBeNull();
    expect(document.querySelectorAll('[data-pile="tableau"]')).toHaveLength(10);
  });

  it('a mode button that had keyboard focus and is then clicked gives Enter to the card', () => {
    render(<SolitaireGame />);
    const freecell = button('FreeCell');
    act(() => freecell.focus());
    act(() => {
      fireEvent.pointerDown(freecell, { button: 0 });
      fireEvent.pointerUp(freecell, { button: 0 });
      fireEvent.click(freecell);
    });
    keyOn(freecell, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
