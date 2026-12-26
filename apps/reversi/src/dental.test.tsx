import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { ReversiGame } from './ReversiGame';
import { cell, key, OPENING } from './test/reversi';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  applyDental(false, { silent: true });
  vi.useRealTimers();
});

const board = () => screen.getByTestId('reversi-board');
const tap = (el: Element) => act(() => void fireEvent.click(el));

function started() {
  const view = render(<ReversiGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws light discs as healthy teeth and dark discs as decayed teeth, told apart by shape', () => {
    applyDental(true);
    const { container } = started();
    expect(board().getAttribute('data-dental')).toBe('true');
    const b = within(board());
    expect(b.getAllByTestId('reversi-disc-tooth')).toHaveLength(2);
    expect(b.getAllByTestId('reversi-disc-decayed')).toHaveLength(2);
    expect(b.queryByTestId('disc-dark')).toBeNull();
    expect(b.queryByTestId('disc-light')).toBeNull();
    // Not colour alone: the decayed tooth has a chipped outline (another path) and cavities.
    const outline = (id: string) => b.getAllByTestId(id)[0]!.querySelector('path')?.getAttribute('d');
    expect(outline('reversi-disc-tooth')).not.toBe(outline('reversi-disc-decayed'));
    expect(b.getAllByTestId('reversi-disc-decayed')[0]!.querySelectorAll('circle').length).toBeGreaterThan(0);
    expect(b.getAllByTestId('reversi-disc-tooth')[0]!.querySelectorAll('circle')).toHaveLength(0);
    // Light holds d5/e4 (row 4, col 4 and row 5, col 5 in 1-based); dark the other two centre squares.
    expect(container.querySelectorAll('[data-testid="reversi-disc-tooth"]').length).toBeGreaterThanOrEqual(2);
    expect(cell(container, 3, 3).getAttribute('aria-label')).toContain('healthy tooth');
    expect(cell(container, 3, 4).getAttribute('aria-label')).toContain('decayed tooth');
  });

  it('with dental mode off the classic discs are drawn', () => {
    started();
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(within(board()).getAllByTestId(/^disc-/)).toHaveLength(4);
    expect(screen.queryByTestId('reversi-disc-tooth')).toBeNull();
    expect(cell(document.body, 3, 3).getAttribute('aria-label')).toContain('light disc');
  });

  it('toggling dental mode mid-game keeps the position, the turn and the clock', () => {
    const { container } = started();
    const [r, c] = OPENING[0]!;
    tap(cell(container, r, c));
    act(() => void vi.advanceTimersByTime(3100));
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toMatch(/Light to move/);
    expect(stats()).toContain('00:03');

    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(board().getAttribute('data-dental')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, r, c).dataset.disc).toBe('dark');
    expect(within(board()).getAllByTestId('reversi-disc-decayed')).toHaveLength(4);
    expect(within(board()).getAllByTestId('reversi-disc-tooth')).toHaveLength(1);
    expect(stats()).toMatch(/Light to move/);
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');

    act(() => applyDental(false));
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(cell(container, r, c).dataset.disc).toBe('dark');
  });

  it('explains the teeth in the setup panel', () => {
    applyDental(true);
    render(<ReversiGame />);
    expect(document.body.textContent).toContain('dark discs are decayed teeth');
  });
});
