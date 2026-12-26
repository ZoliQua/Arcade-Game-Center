import { toLetters, type WordLang } from '../logic/letters';
import type { WordLists } from '../logic/words';

const list = (lang: WordLang, words: string[]): string[][] =>
  words.map((w) => {
    const units = toLetters(w, lang);
    if (units.length !== 5) throw new Error(`${lang} test word ${w} is not 5 units`);
    return units;
  });

const make = (lang: WordLang, answers: string[], dental: string[], extra: string[]): WordLists => {
  const a = list(lang, answers);
  const d = list(lang, dental);
  const accepted = new Set([...a, ...d, ...list(lang, extra)].map((u) => u.join('|')));
  return { answers: a, dental: d, accepted };
};

/** Small fixed lists, so a test knows every answer and every accepted guess. */
export const LISTS: Record<WordLang, WordLists> = {
  en: make('en', ['crane', 'pilot', 'stone', 'mount', 'flame'], ['crown', 'molar'], ['slate', 'hello', 'nacre', 'shoot', 'plain']),
  hu: make('hu', ['gyertya', 'csíkos', 'szőlős', 'csőrös', 'dzsemes'].filter((w) => toLetters(w, 'hu').length === 5), ['fogak'], ['almás', 'bátor', 'csipesz'].filter((w) => toLetters(w, 'hu').length === 5)),
  de: make('de', ['bäume', 'tisch', 'fuchs', 'müdes', 'häuser'].filter((w) => toLetters(w, 'de').length === 5), ['zähne'], ['mähen', 'hallo']),
};

/** The mock of `./logic/words`: `vi.mock('./logic/words', async () => (await import('./test/wordguess')).wordsModule)`. */
export const wordsModule = {
  loadWords: (lang: WordLang): Promise<WordLists> => Promise.resolve(LISTS[lang]),
};
