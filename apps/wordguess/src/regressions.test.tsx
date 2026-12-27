import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import {
  answerOf,
  buttonNamed,
  click,
  enter,
  keyButton,
  pinRandom,
  press,
  renderGame,
  rowText,
  stats,
  tiles,
  typeWord,
  wait,
  word,
} from './test/wordguess';

vi.mock('./logic/words', async () => (await import('./test/words')).wordsModule);

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  vi.useFakeTimers();
  pinRandom();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** A mouse press focuses the control (browsers focus on pointer down), then the click. */
const mouseClick = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { button: 0 });
    fireEvent.click(el);
  });
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the start card starts after a click on a panel button', async () => {
    await renderGame();
    const hard = screen.getByRole('checkbox', { name: /Hard mode/ });
    mouseClick(hard);
    keyOn(hard, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).not.toBe(hard);
    expect((hard as HTMLInputElement).checked).toBe(true); // the click's choice stands
  });

  it('a checkbox reached with the keyboard keeps Space', async () => {
    await renderGame();
    const hard = screen.getByRole('checkbox', { name: /Hard mode/ });
    act(() => hard.focus());
    keyOn(hard, ' ');
    expect(screen.getByRole('dialog', { name: 'Word Guess' })).toBeTruthy();
  });

  it('a panel button reached with the keyboard keeps Space', async () => {
    await renderGame();
    const fs = screen.getByRole('button', { name: /Full screen/ });
    act(() => fs.focus());
    keyOn(fs, ' ');
    expect(screen.getByRole('dialog', { name: 'Word Guess' })).toBeTruthy();
  });

  it('Space on the solved card goes on after a click on a key', async () => {
    await renderGame();
    click('Start');
    const answer = word(answerOf('en'));
    typeWord(answer.slice(0, 4));
    const last = keyButton(answer[4]!);
    mouseClick(last); // the last letter by mouse: the key keeps the focus
    enter();
    wait(900);
    expect(screen.getByRole('dialog', { name: 'Solved!' })).toBeTruthy();
    keyOn(last, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowText(0)).toBe(''); // the next word
    expect(stats()).toMatch(/Words\s*1/);
  });

  it('Enter on the result card plays again after a click on a key', async () => {
    await renderGame();
    click('Start');
    for (let i = 0; i < 6; i++) {
      typeWord('slate');
      enter();
    }
    wait(900);
    const q = keyButton('q');
    expect(screen.getByRole('dialog', { name: 'Out of tries' })).toBeTruthy();
    mouseClick(q);
    keyOn(q, 'Enter');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowText(0)).toBe('');
    expect(stats()).toMatch(/Score\s*0/);
  });

  it('a key that had keyboard focus and is then clicked gives Space to the card', async () => {
    await renderGame();
    click('Start');
    typeWord(word(answerOf('en')));
    const k = keyButton('a');
    act(() => k.focus());
    act(() => {
      fireEvent.pointerDown(k, { button: 0 });
      fireEvent.pointerUp(k, { button: 0 });
      fireEvent.click(k);
    });
    enter();
    wait(900);
    keyOn(k, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Enter on the confirm card confirms after a click on a panel button', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    const newGame = screen.getByRole('button', { name: 'New game' });
    mouseClick(newGame);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(newGame, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(rowText(0)).toBe('');
  });
});

describe('keyboard-only play keeps the card keys', () => {
  // Space on a keyboard-focused hard-mode checkbox opens "Start over?"; Enter then confirms it.
  it('Enter confirms the card opened with the keyboard from the hard-mode checkbox', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    const hard = screen.getByRole('checkbox', { name: /Hard mode/ }) as HTMLInputElement;
    // Tab reaches the checkbox: a key press, then the focus.
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Tab' });
      hard.focus();
    });
    // The browser toggles a focused checkbox on Space with a click.
    keyOn(hard, ' ');
    act(() => void fireEvent.click(hard));
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    expect(hard.disabled).toBe(true);
    keyOn(hard, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(hard.checked).toBe(true);
    expect(hard.disabled).toBe(false);
  });
});

describe('keys while a round is played', () => {
  it('typing goes on after a click on the hard-mode checkbox', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    const hard = screen.getByRole('checkbox', { name: /Hard mode/ });
    mouseClick(hard); // asks to start over
    click('Keep playing');
    keyOn(hard, 'a');
    expect(rowText(0)).toBe('CRA');
    keyOn(hard, 'Backspace');
    expect(rowText(0)).toBe('CR');
  });

  it('Enter after clicking an on-screen key submits once and does not type the key again', async () => {
    await renderGame();
    click('Start');
    typeWord('slat');
    const e = keyButton('e');
    mouseClick(e);
    expect(rowText(0)).toBe('SLATE');
    keyOn(e, 'Enter');
    expect(rowText(1)).toBe('');
    expect(tiles(0)[4]!.getAttribute('data-mark')).toBe('right');
    expect(stats()).toMatch(/Try\s*2\/6/);
  });

  it('Space on a keyboard-focused on-screen key types that key, as a button does', async () => {
    await renderGame();
    click('Start');
    const e = keyButton('e');
    act(() => e.focus());
    // A real browser turns Space on a focused button into a click; the game does not swallow the keydown.
    const stopped = !fireEvent.keyDown(e, { key: ' ' });
    expect(stopped).toBe(false);
    act(() => void fireEvent.click(e));
    expect(rowText(0)).toBe('E');
  });

  it('Enter on a keyboard-focused panel button keeps activating that button', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    const pause = screen.getByRole('button', { name: 'Pause' });
    act(() => pause.focus());
    const notPrevented = fireEvent.keyDown(pause, { key: 'Enter' });
    expect(notPrevented).toBe(true); // the browser then clicks Pause
    expect(rowText(0)).toBe('CR');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('letters and Enter do nothing while a card is up', async () => {
    await renderGame();
    typeWord('cra');
    expect(rowText(0)).toBe('');
    expect(screen.getByRole('dialog', { name: 'Word Guess' })).toBeTruthy();
    enter(); // Enter is the card's Start key
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowText(0)).toBe('');
  });

  it('Backspace never leaves the game: it is a delete, even on a focused key', async () => {
    await renderGame();
    click('Start');
    typeWord('cr');
    const q = keyButton('q');
    mouseClick(q); // types Q
    expect(rowText(0)).toBe('CRQ');
    const notPrevented = fireEvent.keyDown(q, { key: 'Backspace' });
    expect(notPrevented).toBe(false);
    expect(rowText(0)).toBe('CR');
  });

  it('a refused guess keeps the letters so they can be fixed', async () => {
    await renderGame();
    click('Start');
    typeWord('zzzzz');
    enter();
    press('Backspace');
    expect(rowText(0)).toBe('ZZZZ');
    expect(buttonNamed('Pause')).toBeTruthy();
  });
});
