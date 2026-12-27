import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MESSAGES } from './i18n';
import { UltiGame } from './UltiGame';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const en = MESSAGES.en;
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));

describe('keyboard-only play keeps the card keys', () => {
  // Enter on a keyboard-focused New session opens the give-up card; the next Enter confirms it (no re-click).
  it('Enter confirms the give-up card opened with the keyboard from New session', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.37);
    render(<UltiGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: /Deal the cards/ })));
    const btn = screen.getByRole('button', { name: en.newSession }) as HTMLButtonElement;
    act(() => btn.focus());
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(btn, { key: 'Enter' });
      fireEvent.click(btn);
    });
    expect(screen.getByRole('dialog', { name: en.abandonTitle })).toBeTruthy();
    expect(btn.disabled).toBe(true);
    keyOn(btn, 'Enter');
    expect(screen.queryByRole('dialog', { name: en.abandonTitle })).toBeNull();
    expect(screen.getByRole('button', { name: /Deal the cards/ })).toBeTruthy();
  });
});
