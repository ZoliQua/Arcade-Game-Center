import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { toLetters, WORD_LENGTH, type WordLang } from './letters';
import { loadWords } from './words';

const WORDS_DIR = join(process.cwd(), 'src', 'words');
const LANGS: WordLang[] = ['en', 'hu', 'de'];

const readList = (lang: WordLang, name: string): string[] =>
  readFileSync(join(WORDS_DIR, lang, `${name}.txt`), 'utf8').split('\n').filter(Boolean);

const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Words that must never be picked as a secret word (they may still be typed as guesses). */
const BLOCKLIST: Record<WordLang, string[]> = {
  en: [
    'bitch', 'boobs', 'booty', 'bimbo', 'crack', 'dildo', 'dyked', 'dykes', 'fucks', 'gonad',
    'horny', 'hussy', 'kinky', 'kills', 'lynch', 'nazis', 'negro', 'nudes', 'penis', 'porno',
    'prick', 'pubic', 'pussy', 'queer', 'randy', 'semen', 'sexed', 'shits', 'skank', 'slave',
    'sluts', 'spunk', 'whore', 'wanks', 'organ', 'drugs', 'idiot', 'moron', 'bigot', 'rapes',
  ],
  hu: [
    'pénisz', 'ringyó', 'kurva', 'picsa', 'segge', 'fasza', 'szarik', 'szaros', 'buzis', 'buzik',
    'cigány', 'hülye', 'barom', 'kretén', 'idióta', 'nyomor', 'hulla', 'halál', 'gyilok', 'drogos',
    'náci', 'kokain', 'heroin', 'csöcs', 'punci', 'pinás', 'baszó', 'bassz', 'kúrás', 'ondó',
    'szűz', 'ribanc', 'retkes', 'ölnek', 'rabol',
  ],
  de: [
    'arsch', 'bitch', 'busen', 'dildo', 'ficke', 'fotze', 'geile', 'hitler', 'hoden', 'hure',
    'huren', 'idiot', 'kacke', 'kiffe', 'koks', 'leiche', 'lusche', 'mörder', 'mösen', 'nazis',
    'neger', 'nutte', 'penis', 'porno', 'puffs', 'scheiß', 'schwul', 'sperma', 'titte', 'tötet',
    'vögel', 'wichs', 'zicke', 'morde', 'krieg',
  ],
};

describe.each(LANGS)('word lists (%s)', (lang) => {
  const accepted = readList(lang, 'accepted');
  const answers = readList(lang, 'answers');
  const dental = readList(lang, 'dental');
  const acceptedSet = new Set(accepted);

  it.each([
    ['answers', answers],
    ['dental', dental],
  ])('%s is lowercase NFC, code-point sorted, without duplicates', (_name, list) => {
    for (const w of list) {
      expect(w).toBe(w.toLowerCase());
      expect(w).toBe(w.normalize('NFC'));
      expect(w).toBe(w.trim());
    }
    expect(new Set(list).size).toBe(list.length);
    expect([...list].sort(byCodePoint)).toEqual(list);
  });

  it('has at least 500 answers and 40 dental words, all five units and in the accepted list', () => {
    // accepted.txt comes from a dictionary, so this also catches misspelt answers.
    expect(answers.length).toBeGreaterThanOrEqual(500);
    expect(dental.length).toBeGreaterThanOrEqual(40);
    for (const list of [answers, dental]) {
      expect(list.filter((w) => toLetters(w, lang).length !== WORD_LENGTH)).toEqual([]);
      expect(list.filter((w) => !acceptedSet.has(w))).toEqual([]);
    }
  });

  it('keeps blocklisted words out of answers and dental words', () => {
    expect(BLOCKLIST[lang].length).toBeGreaterThanOrEqual(30);
    const blocked = new Set(BLOCKLIST[lang]);
    expect([...answers, ...dental].filter((w) => blocked.has(w))).toEqual([]);
  });

  it('loadWords returns unit arrays and an accepted set keyed by units', async () => {
    const words = await loadWords(lang);
    expect(words.answers).toHaveLength(answers.length);
    expect(words.dental).toHaveLength(dental.length);
    expect(words.accepted.size).toBe(accepted.length);
    for (const units of [...words.answers, ...words.dental]) {
      expect(units).toHaveLength(WORD_LENGTH);
      expect(words.accepted.has(units.join('|'))).toBe(true);
    }
    expect(words.answers[0]).toEqual(toLetters(answers[0], lang));
  });
});

describe('loadWords', () => {
  it('keys Hungarian digraphs as single units', async () => {
    const { accepted } = await loadWords('hu');
    expect(accepted.has('a|sz|t|a|l')).toBe(true);
    expect(accepted.has('a|s|z|t|a')).toBe(false);
  });
});
