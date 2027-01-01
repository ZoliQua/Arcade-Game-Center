import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { rowScore } from './logic/sheet';
import { die, key, pickButton, rolled, saveGame } from './test/dice';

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

const frame = () => screen.getByTestId('dp-frame');
const roll = () => act(() => void fireEvent.click(screen.getByTestId('roll')));

function started() {
  const view = render(<DicePokerGame />);
  act(() => key(' '));
  return view;
}

describe('dental mode', () => {
  it('draws the pips as small teeth in the same counts as the faces', () => {
    applyDental(true);
    const { container } = started();
    roll();
    expect(frame().getAttribute('data-dental')).toBe('true');
    expect(within(frame()).queryAllByTestId('die-pip')).toHaveLength(0);
    for (let i = 0; i < 5; i += 1) {
      const el = die(container, i);
      expect(el.querySelectorAll('[data-testid="die-pip-tooth"]')).toHaveLength(Number(el.dataset.face));
    }
  });

  it('keeps the classic pips and the numerals option', () => {
    const { container } = started();
    roll();
    expect(frame().getAttribute('data-dental')).toBe('false');
    expect(screen.queryAllByTestId('die-pip-tooth')).toHaveLength(0);
    expect(screen.queryAllByTestId('die-pip').length).toBeGreaterThanOrEqual(5);
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: 'Show numbers on dice' })));
    act(() => applyDental(true));
    expect(container.querySelectorAll('[data-testid="die-num"]')).toHaveLength(5);
    expect(container.querySelectorAll('[data-testid="die-pip-tooth"]').length).toBeGreaterThanOrEqual(5);
  });

  it('a tooth differs from a pip by shape (a path, not a circle)', () => {
    applyDental(true);
    const { container } = started();
    roll();
    const tooth = container.querySelector('[data-testid="die-pip-tooth"]')!;
    expect(tooth.tagName.toLowerCase()).toBe('path');
    expect(tooth.getAttribute('d')?.length).toBeGreaterThan(30);
  });

  it('toggling mid-game keeps the dice, the holds, the sheet and the clock', () => {
    saveGame(rolled([2, 2, 5, 6, 1], { rollsLeft: 1, held: [true, true, false, false, false], human: { ones: 3 } }), 7);
    const { container } = render(<DicePokerGame />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Resume' })));
    const faces = () => [0, 1, 2, 3, 4].map((i) => die(container, i).dataset.face).join('');
    const clock = () => container.querySelector('.arc-stats')?.textContent ?? '';
    expect(faces()).toBe('22561');
    act(() => void vi.advanceTimersByTime(2100));
    expect(clock()).toContain('00:09');
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(frame().getAttribute('data-dental')).toBe('true');
    expect(faces()).toBe('22561');
    expect(die(container, 1).dataset.held).toBe('true');
    expect(die(container, 2).dataset.held).toBeUndefined();
    expect(pickButton(container, 'twos')?.textContent).toContain(`+${rowScore('twos', [2, 2, 5, 6, 1])}`);
    expect(container.querySelector('[data-row="ones"] [data-col="human"]')?.textContent).toContain('3');
    expect(clock()).toContain('00:09');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem('arcade.dental')).toBe('1');
    act(() => applyDental(false));
    expect(frame().getAttribute('data-dental')).toBe('false');
    expect(faces()).toBe('22561');
  });

  it('explains the teeth in the setup panel and only in dental mode', () => {
    render(<DicePokerGame />);
    expect(document.body.textContent).not.toContain('the pips are small teeth');
    act(() => applyDental(true));
    expect(document.body.textContent).toContain('the pips are small teeth');
  });

  it('says it in Hungarian too', () => {
    applyLang('hu', { silent: true });
    applyDental(true);
    render(<DicePokerGame />);
    expect(document.body.textContent).toContain('a pöttyök apró fogak');
  });
});
