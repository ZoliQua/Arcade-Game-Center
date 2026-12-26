import { beforeAll, describe, expect, it } from 'vitest';
import type { WordLang } from './letters';
import { backspace, finish, nextRound, newPlay, roundStatus, shuffledOrder, submit, switchLang, type as typeKey, type PlayState, type Words } from './play';
import { MAX_SCORE } from './scoring';
import { loadWords } from './words';

const words: Record<WordLang, Words> = {} as Record<WordLang, Words>;
beforeAll(async () => {
  for (const lang of ['en', 'hu', 'de'] as const) words[lang] = await loadWords(lang);
});

const units = (w: string): string[] => (w.match(/dzs|dz|cs|gy|ly|ny|sz|ty|zs|./g) ?? []) as string[];

/** A tiny fixed list so the rules can be tested on known words. */
const mini = (answer: string[], extra: string[][] = []): Words => ({
  answers: [answer],
  dental: [answer],
  accepted: new Set([answer, ...extra].map((u) => u.join('|'))),
});
const startOn = (answer: string, extra: string[] = [], hard = false): { play: PlayState; w: Words } => {
  const w = mini(units(answer), extra.map(units));
  return { play: newPlay({ lang: 'en', dental: false, hard, words: w, seed: 1 }), w };
};
const guess = (play: PlayState, w: Words, word: string) => {
  let s = play;
  for (const u of units(word)) s = typeKey(s, u, true);
  return submit(s, w);
};

describe('play: a round', () => {
  it('starts with an empty round from the seeded order', () => {
    const { play } = startOn('crane');
    expect(play.round).toEqual({ answer: units('crane'), guesses: [], marks: [], current: [] });
    expect(play).toMatchObject({ solved: 0, score: 0, over: false, index: 0, lang: 'en', hard: false, dental: false });
    expect(roundStatus(play.round)).toBe('playing');
  });

  it('an unknown word is refused and costs no try', () => {
    const { play, w } = startOn('crane', ['slate']);
    const r = guess(play, w, 'zzzzz');
    expect(r.result).toBe('unknown');
    expect(r.state.round.guesses).toHaveLength(0);
    expect(r.state.round.current).toEqual(units('zzzzz'));
  });

  it('a short guess is refused and costs no try', () => {
    const { play, w } = startOn('crane');
    const r = guess(play, w, 'cra');
    expect(r.result).toBe('short');
    expect(r.state.round.guesses).toHaveLength(0);
  });

  it('a valid guess is marked, stored and clears the input', () => {
    const { play, w } = startOn('crane', ['slate']);
    const r = guess(play, w, 'slate');
    expect(r.result).toBe('ok');
    expect(r.state.round.guesses).toEqual([units('slate')]);
    expect(r.state.round.marks[0]).toEqual(['absent', 'absent', 'right', 'absent', 'right']);
    expect(r.state.round.current).toEqual([]);
  });

  it('solving scores by tries and streak and ends the round as won', () => {
    const { play, w } = startOn('crane', ['slate']);
    const a = guess(play, w, 'slate');
    const b = guess(a.state, w, 'slate');
    const c = guess(b.state, w, 'crane');
    expect(roundStatus(c.state.round)).toBe('won');
    expect(c.state).toMatchObject({ solved: 1, score: 80, over: false });
  });

  it('six misses end the run with the answer kept in the round', () => {
    const { play, w } = startOn('crane', ['slate']);
    let s = play;
    for (let i = 0; i < 6; i++) s = guess(s, w, 'slate').state;
    expect(s.over).toBe(true);
    expect(roundStatus(s.round)).toBe('lost');
    expect(s.round.answer).toEqual(units('crane'));
    expect(guess(s, w, 'crane').result).toBe('closed');
  });

  it('typing past five units is ignored and Backspace drops one', () => {
    const { play } = startOn('crane');
    let s = play;
    for (const k of 'abcdef') s = typeKey(s, k);
    expect(s.round.current).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(backspace(s).round.current).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('play: hard mode', () => {
  it('refuses a guess that moves a right letter, without costing a try', () => {
    const { play, w } = startOn('crane', ['slate', 'shale', 'hello'], true);
    const a = guess(play, w, 'slate'); // a, e are right (positions 3, 5)
    const r = guess(a.state, w, 'shale'); // a at 3, e at 5 stay: fine
    expect(r.result).toBe('ok');
    const bad = guess(a.state, w, 'hello');
    expect(bad.result).toBe('hard-rule');
    expect(bad.state.round.guesses).toHaveLength(1);
  });

  it('refuses a guess that drops an elsewhere letter', () => {
    const { play, w } = startOn('crane', ['nacre', 'shoot'], true); // nacre: n,a,c,r,e all present
    const a = guess(play, w, 'nacre');
    expect(guess(a.state, w, 'shoot').result).toBe('hard-rule');
  });

  it('the same words are fine when hard mode is off', () => {
    const { play, w } = startOn('crane', ['slate', 'hello']);
    const a = guess(play, w, 'slate');
    expect(guess(a.state, w, 'hello').result).toBe('ok');
  });
});

describe('play: the run', () => {
  it('hard mode pays 1.25x', () => {
    const { play, w } = startOn('crane', [], true);
    const r = guess(play, w, 'crane');
    expect(r.state.score).toBe(150);
  });

  it('the total never passes 5000', () => {
    const { play, w } = startOn('crane');
    const r = guess({ ...play, score: 4990, solved: 40 }, w, 'crane');
    expect(r.state.score).toBe(MAX_SCORE);
  });

  it('nextRound moves to the next answer of the order and keeps the streak', () => {
    const w = words.en;
    let s = newPlay({ lang: 'en', dental: false, hard: false, words: w, seed: 7 });
    s = submit({ ...s, round: { ...s.round, current: s.round.answer } }, w).state;
    expect(roundStatus(s.round)).toBe('won');
    const n = nextRound(s, w, 8);
    expect(n.index).toBe(1);
    expect(n.solved).toBe(1);
    expect(n.round.guesses).toEqual([]);
    expect(n.round.answer).toEqual(w.answers[n.order[1]!]);
  });

  it('nextRound does nothing while the round is open', () => {
    const s = newPlay({ lang: 'en', dental: false, hard: false, words: words.en, seed: 7 });
    expect(nextRound(s, words.en, 8)).toBe(s);
  });

  it('answers never repeat in 50 rounds, in each language', () => {
    for (const lang of ['en', 'hu', 'de'] as const) {
      const w = words[lang];
      let s = newPlay({ lang, dental: false, hard: false, words: w, seed: 99 });
      const seen = new Set<string>();
      for (let i = 0; i < 50; i++) {
        seen.add(s.round.answer.join('|'));
        s = submit({ ...s, round: { ...s.round, current: s.round.answer } }, w).state;
        s = nextRound(s, w, 5);
      }
      expect(seen.size).toBe(50);
    }
  });

  it('dental mode draws from the dental list', () => {
    const w = words.hu;
    const dental = new Set(w.dental.map((d) => d.join('|')));
    for (let seed = 1; seed < 20; seed++) {
      const s = newPlay({ lang: 'hu', dental: true, hard: false, words: w, seed });
      expect(dental.has(s.round.answer.join('|'))).toBe(true);
    }
  });

  it('the same seed gives the same order', () => {
    expect(shuffledOrder(30, 4)).toEqual(shuffledOrder(30, 4));
    expect([...shuffledOrder(30, 4)].sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    expect(shuffledOrder(30, 4)).not.toEqual(shuffledOrder(30, 5));
  });

  it('running out of words ends the run after the last one is solved', () => {
    const w = mini(units('crane'));
    let s = newPlay({ lang: 'en', dental: false, hard: false, words: w, seed: 1 });
    s = guess(s, w, 'crane').state;
    const n = nextRound(s, w, 2);
    expect(n.over).toBe(true);
    expect(n.solved).toBe(1);
  });

  it('finish ends the run and keeps the total', () => {
    const w = words.en;
    let s = newPlay({ lang: 'en', dental: false, hard: false, words: w, seed: 3 });
    s = submit({ ...s, round: { ...s.round, current: s.round.answer } }, w).state;
    const f = finish(nextRound(s, w, 4));
    expect(f.over).toBe(true);
    expect(f.score).toBe(s.score);
  });

  it('switchLang redraws in another language, keeping streak and score', () => {
    const s0 = newPlay({ lang: 'en', dental: false, hard: false, words: words.en, seed: 3 });
    const won = submit({ ...s0, round: { ...s0.round, current: s0.round.answer } }, words.en).state;
    const hu = nextRound(won, words.hu, 9, 'hu');
    expect(hu.lang).toBe('hu');
    expect(hu.index).toBe(0);
    expect(hu.solved).toBe(1);
    expect(hu.score).toBe(won.score);
    expect(hu.round.answer).toEqual(words.hu.answers[hu.order[0]!]);
    const fresh = switchLang(s0, words.de, 'de', 2);
    expect(fresh.lang).toBe('de');
  });
});

describe('play: Hungarian input', () => {
  const hu = () => newPlay({ lang: 'hu', dental: false, hard: false, words: words.hu, seed: 1 });
  const typed = (keys: string[], whole = false) => keys.reduce((s, k) => typeKey(s, k, whole), hu());

  it('c then s is one cs tile', () => {
    expect(typed(['c', 's']).round.current).toEqual(['cs']);
  });
  it('d z s is one dzs tile', () => {
    expect(typed(['d', 'z', 's']).round.current).toEqual(['dzs']);
  });
  it('Backspace removes cs whole', () => {
    expect(backspace(typed(['a', 'c', 's'])).round.current).toEqual(['a']);
  });
  it('a sixth unit is ignored', () => {
    expect(typed(['a', 'b', 'c', 'd', 'e', 'f']).round.current).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(typed(['a', 'b', 'c', 'd', 'e', 'cs'], true).round.current).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('ő and ű are accepted', () => {
    expect(typed(['ő', 'ű']).round.current).toEqual(['ő', 'ű']);
  });
  it('an on-screen key passes its whole unit and never merges', () => {
    expect(typed(['cs'], true).round.current).toEqual(['cs']);
    expect(typed(['c', 's'], true).round.current).toEqual(['c', 's']);
  });
  it('a key outside the alphabet is ignored', () => {
    expect(typed(['1', '!', 'cs'], true).round.current).toEqual(['cs']);
    expect(typeKey(hu(), 'cs', true).round.current).toEqual(['cs']);
  });
});
