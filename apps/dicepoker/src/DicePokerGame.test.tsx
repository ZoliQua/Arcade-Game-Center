import { StrictMode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { DicePokerGame } from './DicePokerGame';
import { AI_STEP_MS } from './hooks/useAITurn';
import { newPlayState, rollDice, toggleHold } from './logic/play';
import { SESSION_SCHEMA } from './logic/session';
import { ROWS } from './logic/sheet';
import { aiSteps, cell, die, faces, filledBut, key, pickButton, rolled, saveGame } from './test/dice';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const click = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const tap = (el: Element) => act(() => void fireEvent.click(el));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const stats = () => document.querySelector('.arc-stats')?.textContent ?? '';
const tile = (label: string) =>
  [...document.querySelectorAll('.arc-stat')].find((s) => s.querySelector('dt')?.textContent === label)?.querySelector('dd')?.textContent ?? '';
const rollBtn = () => screen.getByTestId('roll') as HTMLButtonElement;
const aiFilled = (c: HTMLElement) => c.querySelectorAll('[data-col="ai"] [data-filled]').length - c.querySelectorAll('[data-row="bonus"] [data-col="ai"] [data-filled]').length;

function started(mode: 'Solo' | 'Easy' | 'Medium' | 'Hard' = 'Solo') {
  const view = render(<DicePokerGame />);
  if (mode !== 'Solo') click(mode);
  act(() => key(' '));
  return view;
}

describe('Dice poker game', () => {
  it('shows a Start card, then plays: turn 1, three rolls left, blank dice', () => {
    const { container } = render(<DicePokerGame />);
    expect(screen.getByRole('dialog', { name: 'Dice Poker' })).toBeTruthy();
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tile('Turn')).toBe('1/13');
    expect(tile('Rolls left')).toBe('3');
    expect(rollBtn().textContent).toBe('Roll (3 left)');
    expect(die(container, 0).dataset.face).toBeUndefined();
    expect(stats()).toMatch(/Your turn/);
    // No preview before the first roll, and no row can be written.
    expect(container.querySelectorAll('[data-pick]')).toHaveLength(0);
  });

  it('roll, hold die 2, roll: die 2 keeps its face, moves to the held strip and wears a lock label', () => {
    const { container } = started();
    act(() => void fireEvent.click(rollBtn()));
    expect(rollBtn().textContent).toBe('Roll (2 left)');
    const first = faces(container);
    expect(first.every((f) => f >= 1 && f <= 6)).toBe(true);
    tap(die(container, 1));
    const d2 = die(container, 1);
    expect(d2.dataset.held).toBe('true');
    expect(d2.dataset.place).toBe('held');
    expect(d2.getAttribute('aria-pressed')).toBe('true');
    expect(within(d2).getByTestId('lock').textContent).toBe('Held');
    expect(d2.getAttribute('aria-label')).toBe(`Die 2: ${first[1]}, held`);
    expect(die(container, 0).dataset.place).toBe('table');
    act(() => key('r'));
    expect(faces(container)[1]).toBe(first[1]);
    expect(rollBtn().textContent).toBe('Roll (1 left)');
    // The held die did not tumble; the others did.
    expect(d2.querySelector('[class*="tumble"]')).toBeNull();
    expect(die(container, 0).querySelector('[class*="tumble"]')).toBeTruthy();
  });

  it('a fourth roll is refused: the button is disabled and R / Space change nothing', () => {
    const { container } = started();
    act(() => key(' '));
    act(() => key(' '));
    act(() => key('r'));
    expect(rollBtn().disabled).toBe(true);
    expect(rollBtn().textContent).toBe('Roll (0 left)');
    const before = faces(container);
    act(() => key('r'));
    act(() => key(' '));
    act(() => void fireEvent.click(rollBtn()));
    expect(faces(container)).toEqual(before);
    expect(tile('Rolls left')).toBe('0');
    expect(screen.getByTestId('dp-hint').textContent).toBe('No rolls left: write a row.');
  });

  it('empty rows preview the score muted with a "+"; picking writes it with a ✓ and starts turn 2', () => {
    saveGame(rolled([3, 3, 3, 5, 5]));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    expect(pickButton(container, 'full')!.textContent).toBe('+19');
    expect(pickButton(container, 'threes')!.textContent).toBe('+9');
    expect(pickButton(container, 'poker')!.textContent).toBe('+0');
    expect(pickButton(container, 'full')!.className).toMatch(/pick/);
    tap(pickButton(container, 'full')!);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 'full')).toBe('19 ✓ filled');
    expect(pickButton(container, 'full')).toBeNull();
    expect(tile('Turn')).toBe('2/13');
    expect(tile('Total')).toBe('19');
    expect(tile('Rolls left')).toBe('3');
  });

  it('a filled row cannot be picked', () => {
    saveGame(rolled([6, 6, 6, 6, 2], { human: { sixes: 18 } }));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    expect(pickButton(container, 'sixes')).toBeNull();
    tap(container.querySelector('[data-row="sixes"] [data-col="human"]')!);
    // The cursor skips the filled row: ones … fives, then pair.
    for (let i = 0; i < 6; i++) act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }));
    expect(document.activeElement?.getAttribute('data-pick')).toBe('pair');
    expect(cell(container, 'sixes')).toBe('18 ✓ filled');
    expect(tile('Turn')).toBe('2/13');
  });

  it('writing a zero asks first; Enter confirms and writes 0', () => {
    saveGame(rolled([1, 2, 3, 4, 6]));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    tap(pickButton(container, 'poker')!);
    expect(screen.getByRole('dialog', { name: 'Write 0 in Poker?' })).toBeTruthy();
    expect(cell(container, 'poker')).toBe('+0');
    act(() => key(' ')); // Space never confirms a zero
    expect(screen.getByRole('dialog', { name: 'Write 0 in Poker?' })).toBeTruthy();
    act(() => key('Enter'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell(container, 'poker')).toBe('0 ✓ filled');
    expect(tile('Turn')).toBe('2/13');
  });

  it('Esc or Cancel on the zero card writes nothing', () => {
    saveGame(rolled([1, 2, 3, 4, 6]));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    tap(pickButton(container, 'poker')!);
    act(() => key('Escape'));
    expect(screen.queryByRole('dialog')).toBeNull();
    tap(pickButton(container, 'poker')!);
    click(/Cancel/);
    expect(pickButton(container, 'poker')).not.toBeNull();
    expect(tile('Turn')).toBe('1/13');
  });

  it('keys 1–5 hold, arrows move the row cursor and Enter writes the row', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    act(() => key('3'));
    expect(die(container, 2).dataset.held).toBe('true');
    act(() => key('3'));
    expect(die(container, 2).dataset.held).toBeUndefined();
    act(() => void fireEvent.keyDown(window, { key: 'ArrowUp' })); // from nothing: the last open row
    expect(document.activeElement?.getAttribute('data-pick')).toBe('chance');
    for (let i = 0; i < 4; i++) act(() => void fireEvent.keyDown(window, { key: 'ArrowUp' }));
    expect(document.activeElement?.getAttribute('data-pick')).toBe('full');
    act(() => key('Enter'));
    expect(cell(container, 'full')).toBe('19 ✓ filled');
  });

  it('R rolls even from a keyboard-focused die; Space there holds it instead', () => {
    saveGame(rolled([2, 2, 5, 5, 5]));
    const { container } = render(<DicePokerGame />);
    click('Resume');
    act(() => die(container, 1).focus());
    act(() => void fireEvent.keyDown(die(container, 1), { key: 'r' }));
    expect(tile('Rolls left')).toBe('1');
    act(() => void fireEvent.keyDown(die(container, 1), { key: ' ' }));
    expect(tile('Rolls left')).toBe('1'); // the focused die keeps Space (the browser then clicks it)
  });

  it('shows numbers on the dice when asked', () => {
    saveGame(rolled([1, 2, 3, 4, 6]));
    const { container } = render(<DicePokerGame />);
    expect(container.querySelectorAll('[data-testid="die-num"]')).toHaveLength(0);
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: 'Show numbers on dice' })));
    expect([...container.querySelectorAll('[data-testid="die-num"]')].map((n) => n.textContent)).toEqual(['1', '2', '3', '4', '6']);
    expect(die(container, 4).querySelectorAll('[data-testid="die-pip"]')).toHaveLength(6);
  });

  it('a complete solo sheet shows the result card with the total and ranks it once', () => {
    const onGameOver = vi.fn();
    saveGame(rolled([6, 6, 6, 5, 5], { human: filledBut(['chance']) }));
    const { container } = render(<DicePokerGame onGameOver={onGameOver} />);
    click('Resume');
    tap(pickButton(container, 'chance')!);
    expect(screen.getByTestId('dp-result-line').textContent).toBe('Sheet complete!');
    expect(screen.queryByRole('dialog')).toBeNull();
    advance(1000);
    const card = screen.getByRole('dialog', { name: 'Sheet complete!' });
    // 5 for nothing in every other row + 28 chance.
    expect(card.textContent).toContain('28 points');
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(28);
    expect(loadSession('dicepoker', SESSION_SCHEMA)).toBeNull();
    // The result line is not a live region; the card is the one announcement.
    expect(screen.getByTestId('dp-result-line').closest('[aria-live]')).toBeNull();
    const announcing = [...document.querySelectorAll('[aria-live]')].filter((el) => el.textContent?.includes('Sheet complete!'));
    expect(announcing).toEqual([card]);
  });
});

describe('Dice poker against the AI', () => {
  it('two columns, You and AI; after the human pick the AI plays exactly one turn, one step per 700 ms', () => {
    const { container } = started('Hard');
    expect(screen.getByRole('columnheader', { name: 'You' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'AI' })).toBeTruthy();
    act(() => key(' '));
    tap(container.querySelector('[data-pick="chance"]')!);
    expect(stats()).toMatch(/AI is playing/);
    expect(screen.getByTestId('dp-whose').textContent).toBe('AI dice');
    expect(container.querySelectorAll('[data-pick]')).toHaveLength(0);
    advance(AI_STEP_MS - 10);
    expect(die(container, 0).dataset.face).toBeUndefined(); // nothing yet
    advance(20);
    expect(die(container, 0).dataset.face).toBeDefined(); // the AI's first roll
    expect(aiFilled(container)).toBe(0);
    aiSteps(6, AI_STEP_MS);
    expect(aiFilled(container)).toBe(1);
    expect(stats()).toMatch(/Your turn/);
    expect(screen.getByTestId('dp-live').textContent).toMatch(/^AI wrote \d+ in .+\.$/);
    aiSteps(20, AI_STEP_MS);
    expect(aiFilled(container)).toBe(1);
    expect(tile('Turn')).toBe('2/13');
  });

  it('the AI does not act while paused and goes on after resume', () => {
    const { container } = started('Easy');
    act(() => key(' '));
    tap(container.querySelector('[data-pick="chance"]')!);
    act(() => key('p'));
    advance(10_000);
    expect(aiFilled(container)).toBe(0);
    act(() => key('p'));
    aiSteps(7, AI_STEP_MS);
    expect(aiFilled(container)).toBe(1);
  });

  it('a hard win pays the total plus 300', () => {
    const onGameOver = vi.fn();
    // The human's last row; the AI's last row is poker and it will likely write a small score.
    const state = rolled([6, 6, 6, 6, 6], { mode: 'hard', human: filledBut(['poker']), ai: filledBut(['poker']) });
    saveGame(state);
    const { container } = render(<DicePokerGame onGameOver={onGameOver} />);
    click('Resume');
    tap(pickButton(container, 'poker')!);
    aiSteps(8, AI_STEP_MS);
    advance(1000);
    const human = 5 + 50;
    const ai = Number(screen.getByTestId('total-ai').textContent);
    expect(ai).toBeLessThan(human + 1); // poker for the AI too would be a draw
    const card = screen.getByRole('dialog');
    if (ai < human) {
      expect(card.getAttribute('aria-label')).toBe('You win!');
      expect(card.textContent).toContain(`You ${human} – AI ${ai}.`);
      expect(card.textContent).toContain('Win bonus +300.');
      expect(onGameOver).toHaveBeenCalledWith(human + 300);
    } else {
      expect(card.getAttribute('aria-label')).toBe('Draw');
      expect(onGameOver).toHaveBeenCalledWith(human);
    }
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });
});

describe('Dice poker saved games', () => {
  it('resumes between the 2nd and 3rd roll with dice held: the held set, rolls left and the same next roll', () => {
    let state = rollDice(rollDice(newPlayState('medium', 424242)));
    state = toggleHold(toggleHold(state, 0), 3);
    const expected = rollDice(state).dice!;
    saveGame(state);
    const { container } = render(<DicePokerGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    click('Resume');
    expect(faces(container)).toEqual(state.dice);
    expect([0, 1, 2, 3, 4].map((i) => die(container, i).dataset.held === 'true')).toEqual([true, false, false, true, false]);
    expect(tile('Rolls left')).toBe('1');
    expect(rollBtn().textContent).toBe('Roll (1 left)');
    act(() => key(' '));
    expect(faces(container)).toEqual(expected);
  });

  it('a saved AI turn resumes and the AI finishes exactly that turn', () => {
    const state = { ...rolled([2, 3, 4, 5, 1], { mode: 'medium', human: { chance: 20 } }), turn: 'ai' as const };
    saveGame(state);
    const { container } = render(
      <StrictMode>
        <DicePokerGame />
      </StrictMode>,
    );
    advance(5000); // paused: nothing moves
    expect(aiFilled(container)).toBe(0);
    click('Resume');
    aiSteps(10, AI_STEP_MS);
    expect(aiFilled(container)).toBe(1);
    expect(stats()).toMatch(/Your turn/);
  });

  it('autosaves after the first roll, not before', () => {
    started();
    advance(2000);
    expect(loadSession('dicepoker', SESSION_SCHEMA)).toBeNull();
    act(() => key(' '));
    advance(2000);
    expect(loadSession('dicepoker', SESSION_SCHEMA)).not.toBeNull();
  });

  it('a malformed save is ignored: a fresh game', () => {
    localStorage.setItem('arcade.session.dicepoker', '{"nonsense":true}');
    render(<DicePokerGame />);
    expect(screen.getByRole('dialog', { name: 'Dice Poker' })).toBeTruthy();
  });

  it('changing the mode mid-game asks first', () => {
    started();
    act(() => key(' '));
    click('Hard');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    click(/Keep playing/);
    expect(tile('Rolls left')).toBe('2');
    click('Hard');
    click(/^Start over/);
    expect(screen.getByRole('dialog', { name: 'Dice Poker' }).textContent).toContain('Hard AI');
  });

  it('embedded hides the title', () => {
    render(<DicePokerGame embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});

describe('Dice poker languages', () => {
  it.each([
    ['en', ['Turn', 'Rolls left', 'Total', 'AI', 'Time'], 'You', 'AI', 'Small straight'],
    ['hu', ['Kör', 'Dobás', 'Pont', 'Gép', 'Idő'], 'Te', 'Gép', 'Kis sor'],
    ['de', ['Runde', 'Würfe', 'Summe', 'KI', 'Zeit'], 'Du', 'KI', 'Kleine Straße'],
  ] as const)('%s: short stat labels, the two columns and the row names', (lang, labels, you, ai, small) => {
    applyLang(lang);
    localStorage.setItem('dicepoker.setup', JSON.stringify({ mode: 'easy' }));
    const { container } = render(<DicePokerGame />);
    expect([...document.querySelectorAll('.arc-stat dt')].map((d) => d.textContent)).toEqual(labels);
    expect(screen.getByRole('columnheader', { name: you })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: ai })).toBeTruthy();
    expect(container.querySelector('[data-row="small"] th')!.textContent).toBe(small);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(ROWS.length + 2);
  });

  it('solo shows Best instead of the AI total', () => {
    render(<DicePokerGame />);
    expect([...document.querySelectorAll('.arc-stat dt')].map((d) => d.textContent)).toEqual(['Turn', 'Rolls left', 'Total', 'Best', 'Time']);
    expect(screen.queryByRole('columnheader', { name: 'AI' })).toBeNull();
  });
});
