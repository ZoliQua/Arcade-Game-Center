import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang, loadSession } from './arcade';
import { SESSION_SCHEMA } from './logic/session';
import { wordsModule } from './test/words';
import {
  answerOf,
  buttonNamed,
  click,
  enter,
  freshPlay,
  keyButton,
  notice,
  pinRandom,
  press,
  renderGame,
  rowText,
  saveRun,
  stats,
  tap,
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

async function started(props: Parameters<typeof renderGame>[0] = {}) {
  const view = await renderGame(props);
  click('Start');
  return view;
}

describe('Word Guess game', () => {
  it('shows a Start card, then an empty 6 × 5 grid and the English keyboard', async () => {
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Word Guess' })).toBeTruthy();
    click('Start');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('wordguess-grid').querySelectorAll('[role="gridcell"]')).toHaveLength(30);
    expect(keyButton('q')).toBeTruthy();
    expect(keyButton('cs')).toBeNull();
    expect(stats()).toMatch(/Try\s*1\/6/);
  });

  it('typing fills the active row and Backspace removes a letter', async () => {
    await started();
    typeWord('cra');
    expect(rowText(0)).toBe('CRA');
    press('Backspace');
    expect(rowText(0)).toBe('CR');
    typeWord('abcd');
    expect(rowText(0)).toBe('CRABC'); // a sixth letter is ignored
  });

  it('a short guess is refused with a message and a shake, and costs no try', async () => {
    await started();
    typeWord('cra');
    enter();
    expect(notice()).toBe('Not enough letters');
    expect(document.querySelector('[data-row="0"]')?.getAttribute('data-shake')).toBe('true');
    expect(stats()).toMatch(/Try\s*1\/6/);
    wait(3000);
    expect(notice()).toBe('');
  });

  it('an unknown word is refused and costs no try', async () => {
    await started();
    typeWord('zzzzz');
    enter();
    expect(notice()).toBe('Not in the word list');
    expect(rowText(0)).toBe('ZZZZZ');
    expect(stats()).toMatch(/Try\s*1\/6/);
  });

  it('marks tiles with a symbol and a word label, never colour alone', async () => {
    await started();
    expect(word(answerOf('en'))).toBe('crane');
    typeWord('slate');
    enter();
    const row = tiles(0);
    const label = (i: number) => row[i]!.getAttribute('aria-label');
    expect(label(0)).toBe('Row 1, letter 1: S, not in the word');
    expect(label(2)).toBe('Row 1, letter 3: A, right place');
    expect(row[2]!.textContent).toBe('A✓');
    expect(row[0]!.textContent).toBe('S✕');
    typeWord('nacre');
    enter();
    const second = tiles(1);
    expect(second[0]!.getAttribute('aria-label')).toBe('Row 2, letter 1: N, in the word, wrong place');
    expect(second[0]!.textContent).toBe('N•');
    expect(second[0]!.getAttribute('data-mark')).toBe('elsewhere');
    expect(second[4]!.textContent).toBe('E✓');
  });

  it('the on-screen keys carry the best mark so far, with a symbol and a label', async () => {
    await started();
    typeWord('slate');
    enter();
    expect(keyButton('a').getAttribute('aria-label')).toBe('A, right place');
    expect(keyButton('a').textContent).toBe('A✓');
    expect(keyButton('s').getAttribute('aria-label')).toBe('S, not in the word');
    expect(keyButton('s').textContent).toBe('S✕');
    expect(keyButton('q').getAttribute('aria-label')).toBe('Q');
    typeWord('nacre');
    enter();
    expect(keyButton('n').textContent).toBe('N•');
    expect(keyButton('a').getAttribute('data-mark')).toBe('right'); // still the best mark
  });

  it('solving shows a card, scores by tries and the next word keeps the streak', async () => {
    await started();
    typeWord('slate');
    enter();
    typeWord('nacre');
    enter();
    typeWord('crane');
    enter();
    expect(screen.queryByRole('dialog')).toBeNull(); // the last guess is seen first
    wait(900);
    const card = screen.getByRole('dialog', { name: 'Solved!' });
    expect(card.textContent).toContain('3 of 6 tries: +80 points. 1 words in a row.');
    expect(stats()).toMatch(/Score\s*80/);
    click('Next word');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rowText(0)).toBe('');
    expect(stats()).toMatch(/Words\s*1/);
    expect(stats()).toMatch(/Try\s*1\/6/);
  });

  it('six misses end the run: the answer is shown and onGameOver gets the total', async () => {
    const onGameOver = vi.fn();
    const onRunEnd = vi.fn();
    await started({ onGameOver, onRunEnd });
    typeWord(word(answerOf('en')));
    enter();
    wait(900);
    click('Next word');
    for (let i = 0; i < 6; i++) {
      typeWord('slate');
      enter();
    }
    wait(900);
    const answer = word(answerOf('en', 1)).toUpperCase();
    expect(screen.getByRole('dialog', { name: 'Out of tries' }).textContent).toContain(`The word was ${answer}.`);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(120);
    expect(onRunEnd).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'over', score: 120, ranked: true }));
    expect(notice()).toBe(`The word was ${answer}.`);
    expect(loadSession('wordguess', SESSION_SCHEMA)).toBeNull();
    click('New run');
    expect(stats()).toMatch(/Score\s*0/);
  });

  it('answers never repeat over a whole run of solved words', async () => {
    await started();
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const a = word(answerOf('en', i));
      seen.push(a);
      typeWord(a);
      enter();
      wait(900);
      click('Next word');
    }
    expect(new Set(seen).size).toBe(4);
  });

  it('Escape pauses, letters are ignored while paused, Space resumes', async () => {
    await started();
    typeWord('cr');
    press('Escape');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    typeWord('a');
    expect(rowText(0)).toBe('CR');
    press(' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    typeWord('a');
    expect(rowText(0)).toBe('CRA');
  });

  it('p and r are letters, not shortcuts', async () => {
    await started();
    typeWord('pr');
    expect(rowText(0)).toBe('PR');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('autosaves a run with a letter typed', async () => {
    await started();
    expect(loadSession('wordguess', SESSION_SCHEMA)).toBeNull();
    typeWord('cr');
    wait(2500);
    expect(loadSession('wordguess', SESSION_SCHEMA)).not.toBeNull();
  });

  it('autosaves the current score, so the portal save card shows it', async () => {
    await started();
    typeWord('crane'); // the first answer, in one try: 120 points
    enter();
    wait(900);
    click('Next word');
    typeWord('s');
    wait(2500);
    expect(stats()).toMatch(/Score\s*120/);
    expect(loadSession('wordguess', SESSION_SCHEMA)?.score).toBe(120);
  });
});

describe('Word Guess hard mode', () => {
  it('refuses a guess that moves a right letter, and says which', async () => {
    await renderGame();
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Hard mode/ })));
    click('Start');
    typeWord('slate'); // a at 3 and e at 5 are right
    enter();
    typeWord('hello');
    enter();
    expect(notice()).toBe('Hard mode: letter 3 must be A');
    expect(stats()).toMatch(/Try\s*2\/6/);
  });

  it('refuses a guess that drops a letter that is in the word', async () => {
    await renderGame();
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Hard mode/ })));
    click('Start');
    typeWord('nacre');
    enter();
    typeWord('shoot');
    enter();
    expect(notice()).toMatch(/^Hard mode: /);
  });

  it('pays 25 % more', async () => {
    await renderGame();
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Hard mode/ })));
    click('Start');
    typeWord('crane');
    enter();
    expect(stats()).toMatch(/Score\s*150/);
  });

  it('switching hard mode mid-run asks first', async () => {
    await started();
    typeWord('cr');
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Hard mode/ })));
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    click('Keep playing');
    expect(rowText(0)).toBe('CR');
  });
});

describe('Word Guess Hungarian input', () => {
  beforeEach(() => applyLang('hu', { silent: true }));

  it('c then s is one CS tile, d z s is one DZS tile', async () => {
    await renderGame();
    click('Indítás');
    typeWord('cs');
    expect(tiles(0)[0]!.firstChild?.textContent).toBe('CS');
    expect(tiles(0)[1]!.firstChild).toBeNull();
    typeWord('dzs');
    expect(rowText(0)).toBe('CSDZS');
  });

  it('Backspace removes cs whole', async () => {
    await renderGame();
    click('Indítás');
    typeWord('acs');
    expect(rowText(0)).toBe('ACS');
    press('Backspace');
    expect(rowText(0)).toBe('A');
  });

  it('a sixth unit is ignored', async () => {
    await renderGame();
    click('Indítás');
    typeWord('abcde');
    typeWord('f');
    typeWord('cs');
    expect(rowText(0)).toBe('ABCDE');
  });

  it('ő and ű from the OS keyboard are accepted', async () => {
    await renderGame();
    click('Indítás');
    press('ő');
    press('ű');
    expect(rowText(0)).toBe('ŐŰ');
  });

  it('a whole Hungarian word is guessed and the digraph tiles are marked', async () => {
    await renderGame();
    click('Indítás');
    const answer = answerOf('hu');
    typeWord(word(answer));
    enter();
    expect(tiles(0).every((t) => t.getAttribute('data-mark') === 'right')).toBe(true);
    expect(tiles(0)[0]!.getAttribute('aria-label')).toMatch(/jó helyen van/);
  });

  it('the on-screen digraph key adds the whole unit, a letter key never merges', async () => {
    await renderGame();
    click('Indítás');
    tap(keyButton('cs'));
    expect(rowText(0)).toBe('CS');
    tap(keyButton('c'));
    tap(keyButton('s'));
    expect(rowText(0)).toBe('CSCS');
  });
});

describe('Word Guess after the UI language changed', () => {
  const savedEnglishRound = () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 2, score: 140, round: { ...play.round, current: ['c', 'r'] } });
  };

  it('a restored run asks: Keep playing in English / Start new', async () => {
    savedEnglishRound();
    applyLang('hu', { silent: true });
    await renderGame();
    const card = screen.getByRole('dialog', { name: 'Nyelvváltás' });
    expect(within(card).getByRole('button', { name: /^Folytatás: angol/ })).toBeTruthy();
    expect(within(card).getByRole('button', { name: /^Új menet: magyar/ })).toBeTruthy();
  });

  it('names the languages in the UI language, without a wrong case suffix (hu)', async () => {
    savedEnglishRound();
    applyLang('hu', { silent: true });
    await renderGame();
    const text = screen.getByRole('dialog', { name: 'Nyelvváltás' }).textContent ?? '';
    expect(text).toContain('Ennek a szónak a nyelve: angol.');
    expect(text).toContain('A játék nyelve most: magyar.');
    expect(text).not.toMatch(/English|Magyar|nyelvű|nyelven/);
  });

  it('names the languages in the UI language (de)', async () => {
    savedEnglishRound();
    applyLang('de', { silent: true });
    await renderGame();
    const text = screen.getByRole('dialog', { name: 'Sprache geändert' }).textContent ?? '';
    expect(text).toContain('Dieses Wort ist auf Englisch, deine Sprache ist jetzt Deutsch.');
    expect(text).toContain('Weiter auf Englisch');
    expect(text).toContain('Neu auf Deutsch');
    expect(text).not.toContain('English');
  });

  it('names the languages in English in the English UI', async () => {
    const play = freshPlay('de');
    saveRun({ ...play, solved: 1, score: 60, round: { ...play.round, current: ['t'] } });
    await renderGame();
    const text = screen.getByRole('dialog', { name: 'Language changed' }).textContent ?? '';
    expect(text).toContain('This word is in German, your language is now English.');
    expect(text).not.toContain('Deutsch');
  });

  it('keep finishes the round in the saved language, then the next word comes in the UI language', async () => {
    savedEnglishRound();
    applyLang('hu', { silent: true });
    await renderGame();
    click('Folytatás: angol');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(keyButton('q')).toBeTruthy(); // still the English keyboard
    expect(keyButton('cs')).toBeNull();
    expect(rowText(0)).toBe('CR');
    typeWord('ane'); // crane: the saved round
    enter();
    expect(tiles(0).every((t) => t.getAttribute('data-mark') === 'right')).toBe(true);
    wait(900);
    click('Következő szó');
    expect(keyButton('cs')).toBeTruthy(); // Hungarian from here on
    expect(stats()).toMatch(/Széria\s*3/); // the streak went on
    expect(stats()).toMatch(/Pont\s*\d+/);
  });

  it('start new asks first, and keeping the run goes back to the language card', async () => {
    savedEnglishRound();
    applyLang('hu', { silent: true });
    await renderGame();
    click('Új menet: magyar');
    expect(screen.getByRole('dialog', { name: 'Újrakezded?' })).toBeTruthy();
    expect(keyButton('q')).toBeTruthy(); // nothing changed yet
    expect(stats()).toMatch(/Széria\s*2/);
    click('Folytatom');
    expect(screen.getByRole('dialog', { name: 'Nyelvváltás' })).toBeTruthy();
    expect(stats()).toMatch(/Széria\s*2/);
  });

  it('start new, once confirmed, begins a fresh run in the UI language', async () => {
    savedEnglishRound();
    applyLang('hu', { silent: true });
    await renderGame();
    click('Új menet: magyar');
    click('Újrakezdem');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(keyButton('cs')).toBeTruthy();
    expect(stats()).toMatch(/Széria\s*0/);
    expect(rowText(0)).toBe('');
  });

  it('switching the language mid-round asks before changing anything', async () => {
    await started();
    typeWord('cr');
    act(() => applyLang('hu'));
    const card = screen.getByRole('dialog', { name: 'Nyelvváltás' });
    expect(card).toBeTruthy();
    expect(keyButton('q')).toBeTruthy();
    typeWord('a'); // the card has the keyboard
    expect(rowText(0)).toBe('CR');
    click('Folytatás: angol');
    typeWord('a');
    expect(rowText(0)).toBe('CRA');
  });

  it('a round nothing was typed in just moves to the new language, keeping the streak', async () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 3, score: 200 });
    await renderGame();
    click('Resume');
    act(() => applyLang('hu'));
    await act(async () => {}); // the Hungarian lists load
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(keyButton('cs')).toBeTruthy();
    expect(stats()).toMatch(/Széria\s*3/);
  });
});

describe('Word Guess saves', () => {
  it('resumes a saved run on a Welcome back card, typed letters intact', async () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 2, score: 140, round: { ...play.round, current: ['c', 'r'] } }, 30);
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Welcome back' }).textContent).toContain('2 words solved, 140 points.');
    expect(stats()).toMatch(/Score\s*140/);
    click('Resume');
    expect(rowText(0)).toBe('CR');
    typeWord('ane');
    enter();
    expect(stats()).toMatch(/Score\s*284/); // 140 + 20 × 6 × 1.2
  });
});

describe('Word Guess lists and saves', () => {
  it('discards a save whose order points past the loaded lists, and starts clean', async () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 1, score: 80, order: [...play.order, 99], round: { ...play.round, current: ['c'] } });
    await renderGame();
    expect(screen.queryByRole('dialog', { name: 'Welcome back' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Word Guess' })).toBeTruthy();
    expect(localStorage.getItem('arcade.session.wordguess')).toBeNull();
    click('Start');
    expect(stats()).toMatch(/Score\s*0/);
  });

  it('discards a save whose answer is no longer an accepted word', async () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 1, score: 80, round: { ...play.round, answer: ['q', 'u', 'e', 'e', 'r'], current: ['c'] } });
    await renderGame();
    expect(screen.queryByRole('dialog', { name: 'Welcome back' })).toBeNull();
    expect(localStorage.getItem('arcade.session.wordguess')).toBeNull();
  });

  it('keeps a save that fits the loaded lists', async () => {
    const play = freshPlay('en');
    saveRun({ ...play, solved: 1, score: 80 });
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
  });

  it('forgets a failed load once a later load succeeds', async () => {
    const real = wordsModule.loadWords;
    vi.spyOn(wordsModule, 'loadWords').mockImplementation((lang) => (lang === 'en' ? Promise.reject(new Error('offline')) : real(lang)));
    await renderGame();
    expect(screen.getByRole('dialog', { name: 'Word Guess' }).textContent).toContain('could not be loaded');
    act(() => applyLang('hu'));
    await act(async () => {});
    const card = screen.getByRole('dialog', { name: 'Szókitaláló' });
    expect(card.textContent).not.toContain('nem sikerült');
    expect(buttonNamed('Indítás')).toBeTruthy();
  });
});
