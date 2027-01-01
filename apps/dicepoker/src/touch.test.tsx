import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { cell, die, key, pickButton, rolled, saveGame } from './test/dice';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  setCoarsePointer(true);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tap = (el: Element) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.click(el);
  });

describe('Dice poker touch controls', () => {
  it('the dice and the sheet sit in a tap frame', () => {
    render(<DicePokerGame />);
    const frame = screen.getByTestId('dp-frame');
    expect(frame.classList.contains('arc-board-tap')).toBe(true);
    expect(frame.contains(screen.getByTestId('dice-tray'))).toBe(true);
    expect(frame.contains(screen.getByTestId('score-sheet'))).toBe(true);
  });

  it('a tap on a die holds it, a second tap releases it', () => {
    saveGame(rolled([4, 4, 1, 2, 6]));
    const { container } = render(<DicePokerGame />);
    tap(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resume' }));
    tap(die(container, 0));
    expect(die(container, 0).dataset.held).toBe('true');
    tap(die(container, 0));
    expect(die(container, 0).dataset.held).toBeUndefined();
  });

  it('a tap on the Roll button rolls, a tap on a +score writes the row', () => {
    const { container } = render(<DicePokerGame />);
    act(() => key(' '));
    tap(screen.getByTestId('roll'));
    expect(die(container, 0).dataset.face).toBeDefined();
    const button = pickButton(container, 'chance')!;
    const value = button.textContent!.slice(1);
    tap(button);
    expect(cell(container, 'chance')).toBe(`${value} ✓ filled`);
  });

  it('shows touch help instead of the key list', () => {
    render(<DicePokerGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap a die');
    expect(screen.queryByText('Hold or release a die')).toBeNull();
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<DicePokerGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
