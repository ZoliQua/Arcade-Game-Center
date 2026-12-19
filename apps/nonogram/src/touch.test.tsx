import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { NonogramGame } from './NonogramGame';
import { setCoarsePointer } from './test/touchEnv';
import { cell, down, enter, key, tap, up } from './test/ui';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const T = { pointerType: 'touch' } as const;
const tool = (name: string) => screen.getByRole('button', { name });

function started(coarse: boolean) {
  setCoarsePointer(coarse);
  const view = render(<NonogramGame />);
  act(() => key(' '));
  return view;
}

describe('Nonogram touch controls', () => {
  it('a tap fills with the fill tool and the tool buttons show their state as text-bearing toggles', () => {
    const { container } = started(true);
    expect(tool('Fill').getAttribute('aria-pressed')).toBe('true');
    expect(tool('Cross').getAttribute('aria-pressed')).toBe('false');
    act(() => tap(cell(container, 12), T));
    expect(cell(container, 12).dataset.mark).toBe('1');
    act(() => void fireEvent.click(tool('Cross')));
    expect(tool('Cross').getAttribute('aria-pressed')).toBe('true');
    act(() => tap(cell(container, 13), T));
    expect(cell(container, 13).dataset.mark).toBe('2');
  });

  it('a long press crosses instead of filling, and the release does not also fill', () => {
    const { container } = started(true);
    act(() => down(cell(container, 12), T));
    act(() => void vi.advanceTimersByTime(450));
    act(() => up(cell(container, 12), T));
    expect(cell(container, 12).dataset.mark).toBe('2');
  });

  it('a short tap is not a long press', () => {
    const { container } = started(true);
    act(() => down(cell(container, 12), T));
    act(() => void vi.advanceTimersByTime(100));
    act(() => up(cell(container, 12), T));
    expect(cell(container, 12).dataset.mark).toBe('1');
  });

  it('a touch drag paints a line', () => {
    const { container } = started(true);
    act(() => {
      down(cell(container, 30), T);
      enter(cell(container, 31), T);
      enter(cell(container, 32), T);
      up(cell(container, 32), T);
    });
    expect([30, 31, 32, 33].map((i) => cell(container, i).dataset.mark)).toEqual(['1', '1', '1', '0']);
  });

  it('Undo and Hint buttons work by touch', () => {
    const { container } = started(true);
    act(() => tap(cell(container, 12), T));
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
    expect(cell(container, 12).dataset.mark).toBe('0');
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Hint' })));
    expect(container.querySelectorAll('[data-mark="1"]')).toHaveLength(1);
  });

  it('the board sits in a tap frame and blocks the context menu', () => {
    started(false);
    const frame = screen.getByTestId('nonogram-frame');
    expect(frame.classList.contains('arc-board-tap')).toBe(true);
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    frame.querySelector('[data-cell="0"]')!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});

describe('Nonogram touch-action split', () => {
  const css = readFileSync(resolve(__dirname, 'NonogramGame.module.css'), 'utf8');
  const block = (sel: string) => new RegExp(`(?:^|\\n)${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';

  it('only the cells block panning; board, clues, corner and wrapper do not', () => {
    expect(block('.cell')).toMatch(/touch-action:\s*none/);
    for (const sel of ['.board', '.boardWrap', '.colClue', '.rowClue', '.corner']) expect(block(sel)).not.toMatch(/touch-action/);
  });

  it('the touch help tells the player to swipe on the clues to scroll', () => {
    started(true);
    expect(screen.getByText('Swipe on the clues')).toBeTruthy();
  });
});
