import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { AI_STEP_MS } from './hooks/useAITurn';
import { aiSteps, cell, die, faces, filledBut, pickButton, rolled, saveGame } from './test/dice';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tile = (label: string) =>
  [...document.querySelectorAll('.arc-stat')].find((s) => s.querySelector('dt')?.textContent === label)?.querySelector('dd')?.textContent ?? '';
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
/** The key pressed on whatever has focus, as a browser sends it. */
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts after a click on a setup button', () => {
    render(<DicePokerGame />);
    const hard = button('Hard');
    mouseClick(hard);
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hard);
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<DicePokerGame />);
    const hard = button('Hard');
    act(() => hard.focus());
    keyOn(hard, ' ');
    expect(screen.getByRole('dialog', { name: 'Dice Poker' })).toBeTruthy();
  });

  it('Space on the result card plays again after tapping a die', () => {
    // The human writes the last row; while the AI plays its last turn the player taps a die.
    saveGame(rolled([1, 2, 3, 4, 6], { mode: 'easy', human: filledBut(['chance']), ai: filledBut(['chance']) }));
    const { container } = render(<DicePokerGame />);
    mouseClick(within(screen.getByRole('dialog')).getByRole('button', { name: /^Resume/ }));
    mouseClick(pickButton(container, 'chance')!);
    const d = die(container, 2);
    mouseClick(d);
    aiSteps(8, AI_STEP_MS);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByRole('dialog', { name: /You win!|The AI wins|Draw/ })).toBeTruthy();
    keyOn(d, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tile('Turn')).toBe('1/13');
    expect(tile('Total')).toBe('0');
    expect(document.activeElement).not.toBe(d);
  });

  it('Enter on the "Start over?" card confirms after a click on a setup button', () => {
    const { container } = render(<DicePokerGame />);
    act(() => void fireEvent.keyDown(window, { key: ' ' }));
    act(() => void fireEvent.keyDown(window, { key: ' ' }));
    const hard = button('Hard');
    mouseClick(hard);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(die(container, 0).dataset.face).toBeUndefined();
    expect(button('Hard').getAttribute('aria-pressed')).toBe('true');
  });

  it('Enter on the zero card confirms after a click on the row', () => {
    saveGame(rolled([1, 2, 3, 4, 6]));
    const { container } = render(<DicePokerGame />);
    mouseClick(within(screen.getByRole('dialog')).getByRole('button', { name: /^Resume/ }));
    const poker = pickButton(container, 'poker')!;
    mouseClick(poker);
    expect(screen.getByRole('dialog', { name: 'Write 0 in Poker?' })).toBeTruthy();
    keyOn(poker, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 'poker')).toBe('0 ✓ filled');
  });
});

describe('keyboard-only play keeps the card keys', () => {
  it('P then Space resumes while a row has keyboard focus', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    render(<DicePokerGame />);
    keyActive(' ');
    keyActive('ArrowDown');
    expect(document.activeElement?.hasAttribute('data-pick')).toBe(true);
    keyActive('p');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    keyActive(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-pick')).toBe(true);
  });

  /** Space on the focused control, as a browser sends it: the key, then (unless prevented) the button's click. */
  const spaceOn = (el: HTMLElement) =>
    act(() => {
      const ev = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      if (!ev.defaultPrevented && document.activeElement === el) fireEvent.click(el);
    });

  it('Space on a keyboard-focused die toggles the hold and does not roll', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    const { container } = render(<DicePokerGame />);
    keyActive(' ');
    act(() => die(container, 0).focus());
    spaceOn(die(container, 0));
    expect(die(container, 0).dataset.held).toBe('true');
    expect(tile('Rolls left')).toBe('2');
    spaceOn(die(container, 0));
    expect(die(container, 0).dataset.held).toBeUndefined();
    expect(tile('Rolls left')).toBe('2');
  });

  it('Space on a keyboard-focused row writes it, or opens the zero card', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    const { container } = render(<DicePokerGame />);
    keyActive(' ');
    const poker = pickButton(container, 'poker')!;
    act(() => poker.focus());
    spaceOn(poker);
    expect(screen.getByRole('dialog', { name: 'Write 0 in Poker?' })).toBeTruthy();
    keyActive('Escape');
    expect(tile('Rolls left')).toBe('2');
    const full = pickButton(container, 'full')!;
    act(() => full.focus());
    spaceOn(full);
    expect(cell(container, 'full')).toBe('19 ✓ filled');
    expect(tile('Rolls left')).toBe('3');
  });

  it('Space with nothing focused rolls', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    render(<DicePokerGame />);
    keyActive(' ');
    expect(document.activeElement).toBe(document.body);
    keyActive(' ');
    expect(tile('Rolls left')).toBe('1');
  });

  it('Space after mouse-clicking a die rolls once and does not toggle it again', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    const { container } = render(<DicePokerGame />);
    keyActive(' ');
    const d = die(container, 0);
    mouseClick(d);
    expect(d.dataset.held).toBe('true');
    spaceOn(d);
    expect(tile('Rolls left')).toBe('1');
    expect(die(container, 0).dataset.held).toBe('true');
    expect(faces(container)[0]).toBe(2);
    expect(document.activeElement).not.toBe(d);
  });

  // Enter on a keyboard-focused setup button opens "Start over?"; the next Enter confirms it (no re-click).
  it('Enter confirms the restart card opened with the keyboard from a setup button', () => {
    const { container } = render(<DicePokerGame />);
    keyActive(' ');
    keyActive(' ');
    const hard = button('Hard');
    act(() => hard.focus());
    act(() => {
      fireEvent.keyDown(hard, { key: 'Enter' });
      fireEvent.click(hard);
    });
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect((hard as HTMLButtonElement).disabled).toBe(true);
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(die(container, 0).dataset.face).toBeUndefined();
  });

  it('a setup button that had keyboard focus and is then clicked gives Space to the card', () => {
    render(<DicePokerGame />);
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
