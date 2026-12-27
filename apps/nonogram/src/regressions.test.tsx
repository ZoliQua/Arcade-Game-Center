import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { NonogramGame } from './NonogramGame';
import { DENTAL_PICTURES } from './pictures/dental';
import { FILLED } from './test/fixture';
import { cell, down, enter, key, tap, up } from './test/ui';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const press = (k: string) => act(() => key(k));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const picture = (c: HTMLElement) => c.querySelector('[data-picture]')!.getAttribute('data-picture');
function start() {
  const view = render(<NonogramGame />);
  press(' ');
  return view;
}

/** A mouse press focuses the button (the browser focuses on pointer down). */
const mouseFocus = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'mouse', button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'mouse', button: 0 });
  });
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));

describe('mouse long press', () => {
  it('holding the left mouse button keeps the fill tool for the whole stroke', () => {
    const { container } = start();
    act(() => down(cell(container, 12)));
    act(() => void vi.advanceTimersByTime(600));
    act(() => {
      enter(cell(container, 13));
      up(cell(container, 13));
    });
    expect([12, 13].map((i) => cell(container, i).dataset.mark)).toEqual(['1', '1']);
  });

  it('a pen long press still crosses', () => {
    const { container } = start();
    act(() => down(cell(container, 12), { pointerType: 'pen' }));
    act(() => void vi.advanceTimersByTime(450));
    act(() => up(cell(container, 12), { pointerType: 'pen' }));
    expect(cell(container, 12).dataset.mark).toBe('2');
  });
});

describe('one stroke per pointer', () => {
  it('a second finger neither replaces the stroke nor commits it when it lifts', () => {
    const { container } = start();
    const T1 = { pointerType: 'touch', pointerId: 1 };
    const T2 = { pointerType: 'touch', pointerId: 2, isPrimary: false };
    act(() => down(cell(container, 12), T1));
    act(() => down(cell(container, 30), T2));
    act(() => enter(cell(container, 13), T1));
    act(() => enter(cell(container, 31), T2));
    act(() => up(cell(container, 31), T2));
    expect(cell(container, 30).dataset.mark).toBe('0');
    expect(cell(container, 13).dataset.preview).toBe('true'); // finger 1's stroke is still in progress
    act(() => up(cell(container, 13), T1));
    expect([12, 13, 30, 31].map((i) => cell(container, i).dataset.mark)).toEqual(['1', '1', '0', '0']);
  });
});

describe('a lost pointerup', () => {
  it('a new primary press drops the stale stroke (uncommitted) and starts its own', () => {
    const { container } = start();
    act(() => down(cell(container, 12), { pointerType: 'touch', pointerId: 1 }));
    // the browser never sends pointerup / pointercancel for pointer 1; the next touch is primary again
    act(() => down(cell(container, 30), { pointerType: 'touch', pointerId: 7 }));
    act(() => up(cell(container, 30), { pointerType: 'touch', pointerId: 7 }));
    expect(cell(container, 30).dataset.mark).toBe('1');
    expect(cell(container, 12).dataset.mark).toBe('0');
    act(() => tap(cell(container, 40)));
    expect(cell(container, 40).dataset.mark).toBe('1'); // the board is not frozen
  });

  it('a mouse press after a lost mouseup (same pointer id) starts afresh too', () => {
    const { container } = start();
    act(() => down(cell(container, 12)));
    act(() => down(cell(container, 30)));
    act(() => up(cell(container, 30)));
    expect(cell(container, 30).dataset.mark).toBe('1');
    expect(cell(container, 12).dataset.mark).toBe('0');
  });
});

describe('keyboard focus on a cell', () => {
  it('focusing a cell (Tab) selects it: Space fills it and the arrows move from it', () => {
    const { container } = start();
    act(() => cell(container, 0).focus());
    expect(cell(container, 0).dataset.selected).toBe('true');
    press(' ');
    expect(cell(container, 0).dataset.mark).toBe('1');
    press('ArrowRight');
    expect(cell(container, 1).dataset.selected).toBe('true');
  });
});

describe('restart keeps the picture', () => {
  it('New game on a resumed picture of the other set restarts that picture, not one of the current set', () => {
    const first = start();
    act(() => tap(cell(first.container, 12)));
    act(() => void vi.advanceTimersByTime(2000));
    first.unmount();
    act(() => applyDental(true));
    const { container } = render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(picture(container)).toBe('heart');
    act(() => void fireEvent.click(button('New game')));
    expect(picture(container)).toBe('heart');
    expect(cell(container, 12).dataset.mark).toBe('0');
    // solved, Play again stays on it too
    act(() => FILLED.forEach((i) => tap(cell(container, i))));
    act(() => void vi.advanceTimersByTime(800));
    act(() => void fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Play again/ })));
    expect(picture(container)).toBe('heart');
  });

  it('a fresh idle board still follows a dental switch', () => {
    const { container } = render(<NonogramGame />);
    act(() => applyDental(true));
    expect(picture(container)).toBe(DENTAL_PICTURES.find((p) => p.size === 10)!.id);
  });
});

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts even when a setup button has focus from a click', () => {
    render(<NonogramGame />);
    const check = button('Check mistakes');
    mouseFocus(check);
    keyOn(check, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(check.getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).not.toBe(check);
  });

  it('a setup button reached with the keyboard keeps Space', () => {
    render(<NonogramGame />);
    const check = button('Check mistakes');
    act(() => check.focus());
    keyOn(check, ' ');
    expect(screen.getByRole('dialog', { name: 'Nonogram' })).toBeTruthy();
  });

  it('Space on the result card plays again after a click on a setup button', () => {
    const { container } = start();
    act(() => FILLED.forEach((i) => tap(cell(container, i))));
    act(() => void vi.advanceTimersByTime(800));
    expect(screen.getByRole('dialog', { name: /solved/i })).toBeTruthy();
    const check = button('Check mistakes');
    mouseFocus(check);
    keyOn(check, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, FILLED[0]).dataset.mark).toBe('0');
  });

  it('Enter on the confirm card confirms after a click on a picture', () => {
    const { container } = start();
    act(() => tap(cell(container, 12)));
    const house = button(/^House/);
    mouseFocus(house);
    act(() => void fireEvent.click(house));
    expect(screen.getByRole('dialog', { name: 'Start another picture?' })).toBeTruthy();
    keyOn(house, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(picture(container)).toBe('house');
  });

  // Enter on a keyboard-focused picture opens "Start another picture?"; the next Enter confirms it, although
  // the (now disabled) picture button still has focus.
  it('Enter confirms the card opened with the keyboard from a picture', () => {
    const { container } = start();
    act(() => tap(cell(container, 12)));
    const house = button(/^House/);
    // Tab reaches the picture: a key press, then the focus.
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Tab' });
      house.focus();
    });
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(house, { key: 'Enter' });
      fireEvent.click(house);
    });
    expect(screen.getByRole('dialog', { name: 'Start another picture?' })).toBeTruthy();
    expect((house as HTMLButtonElement).disabled).toBe(true);
    keyOn(house, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(picture(container)).toBe('house');
  });

  it('a button inside the card keeps its own key', () => {
    const { container } = start();
    act(() => tap(cell(container, 12)));
    act(() => void fireEvent.click(button(/^House/)));
    const cancel = button(/^Cancel/);
    mouseFocus(cancel);
    keyOn(cancel, 'Enter');
    // the focused Cancel answers Enter itself (natively); the game does not confirm on top of it
    expect(screen.getByRole('dialog', { name: 'Start another picture?' })).toBeTruthy();
  });
});

describe('a button that had keyboard focus and is then clicked', () => {
  it('gives Space to the start card', () => {
    render(<NonogramGame />);
    const check = button('Check mistakes');
    act(() => check.focus());
    act(() => {
      fireEvent.pointerDown(check, { pointerId: 1, pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(check, { pointerId: 1, pointerType: 'mouse', button: 0 });
      fireEvent.click(check);
    });
    keyOn(check, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(check.getAttribute('aria-pressed')).toBe('true');
  });
});
