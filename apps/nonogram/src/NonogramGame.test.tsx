import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
import { readSolved } from './logic/solved';
import { NonogramGame } from './NonogramGame';
import { DENTAL_PICTURES } from './pictures/dental';
import { NORMAL_PICTURES } from './pictures/normal';
import { EMPTY, FILLED } from './test/fixture';
import { cell, down, enter, key, stat, tap, up } from './test/ui';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const press = (k: string, init?: KeyboardEventInit) => act(() => key(k, init));
const click = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const marks = (c: HTMLElement, from: number, to: number) => Array.from({ length: to - from }, (_, i) => cell(c, from + i).dataset.mark);

function start(props: Parameters<typeof NonogramGame>[0] = {}) {
  const view = render(<NonogramGame {...props} />);
  press(' ');
  return view;
}
const fillAll = (c: HTMLElement) => act(() => FILLED.forEach((i) => tap(cell(c, i))));

describe('<NonogramGame />', () => {
  it('starts from the idle overlay with a 10×10 board of cells and the clues', () => {
    const { container } = render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Nonogram' })).toBeTruthy();
    expect(container.querySelectorAll('[data-cell]')).toHaveLength(100);
    expect(container.querySelectorAll('[data-clue-row]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-clue-col]')).toHaveLength(10);
    press(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('clue numbers are the run lengths; a satisfied line is greyed and struck (data-done)', () => {
    const { container } = start();
    const row0 = container.querySelector('[data-clue-row="0"]')!;
    expect(row0.textContent).toBe('22');
    expect(row0.getAttribute('data-done')).toBeNull();
    act(() => [1, 2, 7, 8].forEach((c) => tap(cell(container, c))));
    expect(row0.getAttribute('data-done')).toBe('true');
    expect(row0.getAttribute('aria-label')).toContain('done');
    act(() => tap(cell(container, 3)));
    expect(row0.getAttribute('data-done')).toBeNull();
  });

  it('a press on a cell fills it and a second press clears it', () => {
    const { container } = start();
    act(() => tap(cell(container, 12)));
    expect(cell(container, 12).dataset.mark).toBe('1');
    act(() => tap(cell(container, 12)));
    expect(cell(container, 12).dataset.mark).toBe('0');
  });

  it('right click crosses; the cross tool crosses; the first cell decides', () => {
    const { container } = start();
    act(() => tap(cell(container, 12), { button: 2 }));
    expect(cell(container, 12).dataset.mark).toBe('2');
    click('Cross');
    act(() => tap(cell(container, 13)));
    expect(cell(container, 13).dataset.mark).toBe('2');
    act(() => tap(cell(container, 13)));
    expect(cell(container, 13).dataset.mark).toBe('0');
  });

  it('REVIEW FOCUS: a drag locks to a line, applies the first cell action to all, and is one undo step', () => {
    const { container } = start();
    act(() => tap(cell(container, 12))); // filled
    act(() => {
      down(cell(container, 11));
      enter(cell(container, 12));
      enter(cell(container, 25)); // off the row: ignored
      enter(cell(container, 14)); // skipping 13 still covers it
      up(cell(container, 14));
    });
    expect(marks(container, 10, 16)).toEqual(['0', '1', '1', '1', '1', '0']);
    expect(marks(container, 20, 30).every((m) => m === '0')).toBe(true);
    // the first cell is now filled: dragging back over mixed cells clears them all
    act(() => {
      down(cell(container, 12));
      enter(cell(container, 11));
      enter(cell(container, 10));
      up(cell(container, 10));
    });
    expect(marks(container, 10, 15)).toEqual(['0', '0', '0', '1', '1']);
    press('z');
    expect(marks(container, 10, 15)).toEqual(['0', '1', '1', '1', '1']);
    press('z');
    expect(marks(container, 10, 15)).toEqual(['0', '0', '1', '0', '0']);
  });

  it('a column drag works too, and dragging back shrinks the stroke', () => {
    const { container } = start();
    act(() => {
      down(cell(container, 5));
      enter(cell(container, 15));
      enter(cell(container, 25));
      enter(cell(container, 15));
      up(cell(container, 15));
    });
    expect([5, 15, 25].map((i) => cell(container, i).dataset.mark)).toEqual(['1', '1', '0']);
  });

  it('keyboard: arrows move, Space fills, X crosses, Z undoes, Backspace is ignored', () => {
    const { container } = start();
    press('ArrowRight');
    const first = container.querySelector<HTMLElement>('[data-selected="true"]')!;
    const i = Number(first.dataset.cell);
    press('ArrowRight');
    press(' ');
    expect(cell(container, i + 1).dataset.mark).toBe('1');
    press('ArrowDown');
    press('x');
    expect(cell(container, i + 11).dataset.mark).toBe('2');
    press('x');
    expect(cell(container, i + 11).dataset.mark).toBe('0');
    press('z');
    expect(cell(container, i + 11).dataset.mark).toBe('2');
    act(() => void fireEvent.keyDown(window, { key: 'z', ctrlKey: true }));
    expect(cell(container, i + 11).dataset.mark).toBe('0');
  });

  it('mistake check marks a wrong fill with ✕ (not colour alone) and counts it; a wrong cross is free', () => {
    const { container } = start();
    click('Check mistakes');
    act(() => tap(cell(container, EMPTY[0])));
    const c = cell(container, EMPTY[0]);
    expect(c.dataset.wrong).toBe('true');
    expect(c.textContent).toContain('✕');
    expect(c.getAttribute('aria-label')).toContain('wrong');
    expect(stat(container, 'Mistakes')).toBe('1');
    act(() => tap(cell(container, EMPTY[1]), { button: 2 }));
    expect(stat(container, 'Mistakes')).toBe('1');
    expect(cell(container, EMPTY[1]).dataset.wrong).toBeUndefined();
  });

  it('switching the check on mid-run charges every wrong filled cell already on the board', () => {
    const { container } = start();
    act(() => [EMPTY[0], EMPTY[1], EMPTY[2]].forEach((i) => tap(cell(container, i))));
    expect(stat(container, 'Mistakes')).toBe('0');
    click('Check mistakes');
    expect(stat(container, 'Mistakes')).toBe('3');
    click('Check mistakes');
    expect(stat(container, 'Mistakes')).toBe('3');
  });

  it('Ctrl+Z typed in an editable element is left to that element', () => {
    const { container } = start();
    act(() => tap(cell(container, FILLED[0])));
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    // jsdom does not compute isContentEditable, so the browser's answer is given here.
    Object.defineProperty(editor, 'isContentEditable', { value: true });
    document.body.appendChild(editor);
    act(() => void fireEvent.keyDown(editor, { key: 'z', ctrlKey: true }));
    expect(cell(container, FILLED[0]).dataset.mark).toBe('1');
    editor.remove();
  });

  it('without the check nothing is marked or counted', () => {
    const { container } = start();
    act(() => tap(cell(container, EMPTY[0])));
    expect(cell(container, EMPTY[0]).dataset.wrong).toBeUndefined();
    expect(stat(container, 'Mistakes')).toBe('0');
  });

  it('Hint fixes a wrong fill first, then fills one cell, and counts hints', () => {
    const { container } = start();
    act(() => tap(cell(container, EMPTY[0])));
    press('h');
    expect(cell(container, EMPTY[0]).dataset.mark).toBe('2');
    press('h');
    expect(cell(container, FILLED[0]).dataset.mark).toBe('1');
    expect(stat(container, 'Hints')).toBe('2');
  });

  it('solving shows the picture name and a reveal, scores, calls onGameOver and records the picture', () => {
    const onGameOver = vi.fn();
    const { container } = start({ onGameOver });
    act(() => void vi.advanceTimersByTime(5000));
    fillAll(container);
    expect(screen.queryByRole('dialog')).toBeNull(); // the last cell is seen first
    act(() => void vi.advanceTimersByTime(800));
    const card = screen.getByRole('dialog', { name: 'Solved!' });
    expect(card.textContent).toContain('Heart');
    expect(within(card).getByRole('img', { name: 'The finished picture: Heart' })).toBeTruthy();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    const score = onGameOver.mock.calls[0][0] as number;
    expect(score).toBe(600);
    expect(readSolved()).toEqual({ heart: 600 });
    expect(loadSession('nonogram', SESSION_SCHEMA)).toBeNull();
  });

  it('View grid hides the result card and Play again restarts the same picture', () => {
    const { container } = start();
    fillAll(container);
    act(() => void vi.advanceTimersByTime(800));
    click('View grid');
    expect(screen.queryByRole('dialog')).toBeNull();
    click('Restart picture');
    expect(marks(container, 0, 100).every((m) => m === '0')).toBe(true);
  });
});

describe('picker', () => {
  it('groups the normal pictures by size and shows ✓ with the best score on solved ones', () => {
    localStorage.setItem('arcade.nonogram.solved', JSON.stringify({ heart: 420 }));
    render(<NonogramGame />);
    for (const n of ['10 × 10', '15 × 15', '20 × 20']) expect(screen.getByRole('group', { name: n })).toBeTruthy();
    const g10 = screen.getByRole('group', { name: '10 × 10' });
    const normal10 = NORMAL_PICTURES.filter((p) => p.size === 10);
    expect(within(g10).getAllByRole('button')).toHaveLength(normal10.length);
    const heart = within(g10).getByRole('button', { name: /^Heart/ });
    expect(heart.textContent).toContain('✓');
    expect(heart.textContent).toContain('420');
    expect(heart.getAttribute('aria-label')).toContain('solved, best 420');
    expect(within(g10).getByRole('button', { name: /^House/ }).textContent).not.toContain('✓');
  });

  it('picking a picture before any progress switches at once and starts it', () => {
    const { container } = render(<NonogramGame />);
    click(/^House/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(container.querySelector('[data-clue-row="0"]')!.textContent).toBe('2');
    const g15 = screen.getByRole('group', { name: '15 × 15' });
    const p15 = NORMAL_PICTURES.find((p) => p.size === 15)!;
    act(() => void fireEvent.click(within(g15).getByRole('button', { name: new RegExp(`^${p15.names.en}`) })));
    expect(container.querySelectorAll('[data-cell]')).toHaveLength(225);
  });

  it('picking another picture with progress asks first; Cancel keeps it, Start switches', () => {
    const { container } = start();
    act(() => tap(cell(container, 12)));
    click(/^House/);
    const confirm = screen.getByRole('dialog', { name: 'Start another picture?' });
    expect(confirm).toBeTruthy();
    click(/^Cancel/);
    expect(cell(container, 12).dataset.mark).toBe('1');
    click(/^House/);
    click(/^Start/);
    expect(cell(container, 12).dataset.mark).toBe('0');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dental mode shows the dental set; an in-progress picture of the other set stays resumable', () => {
    const { container, unmount } = start();
    act(() => tap(cell(container, 12)));
    act(() => void vi.advanceTimersByTime(2000));
    act(() => applyDental(true));
    const d10 = DENTAL_PICTURES.filter((p) => p.size === 10);
    const g10 = screen.getByRole('group', { name: '10 × 10' });
    expect(within(g10).getAllByRole('button')).toHaveLength(d10.length);
    expect(within(g10).queryByRole('button', { name: /^Heart/ })).toBeNull();
    expect(cell(container, 12).dataset.mark).toBe('1'); // the heart in progress is untouched
    unmount();
    const again = render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(cell(again.container, 12).dataset.mark).toBe('1');
  });

  it('dental mode on a fresh board switches to the first dental picture', () => {
    const { container } = render(<NonogramGame />);
    act(() => applyDental(true));
    const first = DENTAL_PICTURES.find((p) => p.size === 10)!;
    expect(container.querySelector('[data-picture]')!.getAttribute('data-picture')).toBe(first.id);
  });
});

describe('resume', () => {
  it('REVIEW FOCUS: restores marks, shows Welcome back and the timer continues from the saved seconds', () => {
    const { container, unmount } = start();
    act(() => tap(cell(container, 12)));
    act(() => tap(cell(container, 13), { button: 2 }));
    act(() => void vi.advanceTimersByTime(7000));
    expect(stat(container, 'Time')).toBe('00:07');
    unmount();
    expect(loadSession('nonogram', SESSION_SCHEMA)).not.toBeNull();
    const view = render(<NonogramGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    expect(cell(view.container, 12).dataset.mark).toBe('1');
    expect(cell(view.container, 13).dataset.mark).toBe('2');
    expect(stat(view.container, 'Time')).toBe('00:07');
    click('Resume');
    act(() => void vi.advanceTimersByTime(3000));
    expect(stat(view.container, 'Time')).toBe('00:10');
  });

  it('a fresh board saves nothing', () => {
    const { unmount } = start();
    act(() => void vi.advanceTimersByTime(3000));
    unmount();
    expect(loadSession('nonogram', SESSION_SCHEMA)).toBeNull();
  });
});
