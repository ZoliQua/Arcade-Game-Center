import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { MillGame } from './MillGame';
import { key, lastMoveFixture, point, saveGame } from './test/mill';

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

const board = () => screen.getByTestId('mill-board');
const tap = (el: Element) => act(() => void fireEvent.click(el));

function started() {
  const view = render(<MillGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws light pieces as healthy teeth and dark pieces as decayed teeth, told apart by shape', () => {
    applyDental(true);
    const { container } = started();
    tap(point(container, 0)); // light
    tap(point(container, 2)); // dark
    expect(board().getAttribute('data-dental')).toBe('true');
    const b = within(board());
    expect(b.getAllByTestId('mill-piece-tooth')).toHaveLength(1);
    expect(b.getAllByTestId('mill-piece-decayed')).toHaveLength(1);
    expect(b.queryByTestId('piece-dark')).toBeNull();
    expect(b.queryByTestId('piece-light')).toBeNull();
    // Not colour alone: the decayed tooth has a chipped outline (another path) and cavities.
    const outline = (id: string) => b.getAllByTestId(id)[0]!.querySelector('path')?.getAttribute('d');
    expect(outline('mill-piece-tooth')).not.toBe(outline('mill-piece-decayed'));
    expect(b.getAllByTestId('mill-piece-decayed')[0]!.querySelectorAll('circle').length).toBeGreaterThan(0);
    expect(b.getAllByTestId('mill-piece-tooth')[0]!.querySelectorAll('circle')).toHaveLength(0);
    expect(point(container, 0).getAttribute('aria-label')).toContain('healthy tooth');
    expect(point(container, 2).getAttribute('aria-label')).toContain('decayed tooth');
  });

  it('with dental mode off the classic pieces are drawn', () => {
    const { container } = started();
    tap(point(container, 0));
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(within(board()).getAllByTestId(/^piece-/)).toHaveLength(1);
    expect(screen.queryByTestId('mill-piece-tooth')).toBeNull();
    expect(point(container, 0).getAttribute('aria-label')).toContain('light piece');
  });

  it('toggling dental mode mid-game keeps the position, the turn and the clock', () => {
    const { container } = started();
    tap(point(container, 0));
    act(() => void vi.advanceTimersByTime(3100));
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toMatch(/Dark to move/);
    expect(stats()).toContain('00:03');

    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(board().getAttribute('data-dental')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(point(container, 0).dataset.piece).toBe('light');
    expect(within(board()).getAllByTestId('mill-piece-tooth')).toHaveLength(1);
    expect(stats()).toMatch(/Dark to move/);
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');

    act(() => applyDental(false));
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(point(container, 0).dataset.piece).toBe('light');
  });

  it('keeps the last-move markers in the tooth skin', () => {
    applyDental(true);
    saveGame('easy', 'light', lastMoveFixture());
    const { container } = render(<MillGame />);
    expect(container.querySelector('[data-last="to"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-testid="mill-piece-tooth"]').length).toBeGreaterThan(0);
  });

  it('explains the teeth in the setup panel', () => {
    applyDental(true);
    render(<MillGame />);
    expect(document.body.textContent).toContain('dark pieces are decayed teeth');
  });
});
