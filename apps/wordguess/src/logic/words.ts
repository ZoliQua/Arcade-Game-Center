import { toLetters, WORD_LENGTH, type WordLang } from './letters';

export interface WordLists {
  /** Secret-word candidates, as letter units. */
  answers: string[][];
  /** Every valid guess, keyed by its letter units joined with `|` (includes answers and dental words). */
  accepted: Set<string>;
  /** Dental-mode secret words, as letter units. */
  dental: string[][];
}

type RawLists = [accepted: string, answers: string, dental: string];

/** Each language's three files are a separate lazy chunk. */
const LOADERS: Record<WordLang, () => Promise<RawLists>> = {
  en: () =>
    Promise.all([
      import('../words/en/accepted.txt?raw'),
      import('../words/en/answers.txt?raw'),
      import('../words/en/dental.txt?raw'),
    ]).then((m) => m.map((x) => x.default) as RawLists),
  hu: () =>
    Promise.all([
      import('../words/hu/accepted.txt?raw'),
      import('../words/hu/answers.txt?raw'),
      import('../words/hu/dental.txt?raw'),
    ]).then((m) => m.map((x) => x.default) as RawLists),
  de: () =>
    Promise.all([
      import('../words/de/accepted.txt?raw'),
      import('../words/de/answers.txt?raw'),
      import('../words/de/dental.txt?raw'),
    ]).then((m) => m.map((x) => x.default) as RawLists),
};

const toUnits = (text: string, lang: WordLang): string[][] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((word) => toLetters(word, lang))
    .filter((units) => units.length === WORD_LENGTH);

const cache = new Map<WordLang, Promise<WordLists>>();

/** Loads (once) and parses the word lists of a language. */
export function loadWords(lang: WordLang): Promise<WordLists> {
  let pending = cache.get(lang);
  if (!pending) {
    pending = LOADERS[lang]().then(([acceptedText, answersText, dentalText]) => {
      const answers = toUnits(answersText, lang);
      const dental = toUnits(dentalText, lang);
      const accepted = new Set<string>();
      for (const units of [...toUnits(acceptedText, lang), ...answers, ...dental]) accepted.add(units.join('|'));
      return { answers, accepted, dental };
    });
    pending.catch(() => cache.delete(lang));
    cache.set(lang, pending);
  }
  return pending;
}
