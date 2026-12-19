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
  applyDental(false, { silent: true });
  vi.useRealTimers();
});

const board = () => screen.getByTestId('dama-board');
const tap = (el: Element) => act(() => void fireEvent.click(el));

function started() {
  const view = render(<DamaGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: 'Two players' })));
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws white men as teeth and black men as decayed teeth, told apart by shape', () => {
    applyDental(true);
    const { container } = started();
    expect(board().getAttribute('data-dental')).toBe('true');
    expect(screen.getAllByTestId('dama-piece-tooth')).toHaveLength(12);
    expect(screen.getAllByTestId('dama-piece-decayed')).toHaveLength(12);
    expect(screen.queryByTestId('dama-piece-disc')).toBeNull();
    expect(screen.queryByTestId('dama-piece-crown')).toBeNull();
    // Not colour alone: the decayed tooth has a chipped outline (another path) and cavities.
    const outline = (id: string) => screen.getAllByTestId(id)[0]!.querySelector('path')?.getAttribute('d');
    expect(outline('dama-piece-tooth')).not.toBe(outline('dama-piece-decayed'));
    expect(screen.getAllByTestId('dama-piece-decayed')[0]!.querySelectorAll('circle').length).toBeGreaterThan(0);
    expect(cell(container, 5, 0).getAttribute('aria-label')).toContain('healthy tooth');
    expect(cell(container, 2, 1).getAttribute('aria-label')).toContain('decayed tooth');
  });

  it('draws kings with a gold crown on the tooth', () => {
    applyDental(true);
    saveGame('hu8', 'pvp', { whiteKings: [[5, 0]], blackKings: [[2, 3]], white: [[6, 1]] });
    const { container } = render(<DamaGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Resume' })));
    expect(screen.getAllByTestId('dama-piece-crown')).toHaveLength(2);
    expect(cell(container, 5, 0).getAttribute('aria-label')).toContain('healthy tooth with a gold crown');
    expect(cell(container, 2, 3).getAttribute('aria-label')).toContain('decayed tooth with a gold crown');
    expect(cell(container, 6, 1).querySelector('[data-testid="dama-piece-crown"]')).toBeNull();
  });

  it('with dental mode off the classic discs are drawn', () => {
    started();
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(screen.getAllByTestId('dama-piece-disc')).toHaveLength(24);
    expect(screen.queryByTestId('dama-piece-tooth')).toBeNull();
  });

  it('toggling dental mode mid-game keeps the position, the turn and the clock', () => {
    const { container } = started();
    tap(cell(container, 5, 0));
    tap(cell(container, 4, 1));
    act(() => void vi.advanceTimersByTime(3100));
    const stats = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(stats()).toMatch(/Black to move/);
    expect(stats()).toContain('00:03');

    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(board().getAttribute('data-dental')).toBe('true');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 4, 1).dataset.piece).toBe('white');
    expect(cell(container, 5, 0).dataset.piece).toBeUndefined();
    expect(screen.getAllByTestId('dama-piece-tooth')).toHaveLength(12);
    expect(stats()).toMatch(/Black to move/);
    expect(stats()).toContain('00:03');
    expect(localStorage.getItem('arcade.dental')).toBe('1');

    act(() => applyDental(false));
    expect(board().getAttribute('data-dental')).toBe('false');
    expect(cell(container, 4, 1).dataset.piece).toBe('white');
  });

  it('describes the rule note for the teeth', () => {
    applyDental(true);
    render(<DamaGame />);
    expect(document.body.textContent).toContain('Teeth move forward');
  });
});
