export type WordLang = 'en' | 'hu' | 'de';

/** Length of every word, in letter units. */
export const WORD_LENGTH = 5;

const LATIN = 'abcdefghijklmnopqrstuvwxyz'.split('');

/** The letter units of each language. A Hungarian digraph/trigraph is ONE unit. */
export const ALPHABET: Record<WordLang, string[]> = {
  en: LATIN,
  de: [...LATIN, 'ä', 'ö', 'ü', 'ß'],
  hu: [
    ...'a á b c cs d dz dzs e é f g gy h i í j k l ly m n ny o ó ö ő p q r s sz t ty u ú ü ű v w x y z zs'.split(' '),
  ],
};

/** Hungarian units written with several characters. */
const HU_MULTI = ['dzs', 'dz', 'cs', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs'];

const UNIT_SETS: Record<WordLang, ReadonlySet<string>> = {
  en: new Set(ALPHABET.en),
  de: new Set(ALPHABET.de),
  hu: new Set(ALPHABET.hu),
};

const MAX_UNIT: Record<WordLang, number> = { en: 1, de: 1, hu: 3 };

/**
 * A letter unit (or a word) in capitals for display. `'ß'.toUpperCase()` is "SS", two letters, so ß is written as the
 * capital ẞ (U+1E9E) and a word keeps one capital per unit; everything else is plain `toUpperCase`.
 */
export const upper = (text: string): string => text.replace(/ß/g, 'ẞ').toUpperCase();

const normalise = (text: string): string => text.normalize('NFC').toLowerCase().normalize('NFC');

/**
 * Lowercased word → letter units (greedy longest match). A doubled long digraph
 * is written with a doubled first letter (`ssz` = sz+sz, `ddzs` = dzs+dzs).
 * Returns `[]` if any character is outside the alphabet.
 */
export function toLetters(word: string, lang: WordLang): string[] {
  const text = normalise(word);
  const set = UNIT_SETS[lang];
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    if (lang === 'hu') {
      const doubled = HU_MULTI.find((d) => text[i] === d[0] && text.startsWith(d, i + 1));
      if (doubled) {
        out.push(doubled, doubled);
        i += doubled.length + 1;
        continue;
      }
    }
    let unit = '';
    for (let len = MAX_UNIT[lang]; len >= 1; len--) {
      const candidate = text.slice(i, i + len);
      if (candidate.length === len && set.has(candidate)) {
        unit = candidate;
        break;
      }
    }
    if (!unit) return [];
    out.push(unit);
    i += unit.length;
  }
  return out;
}

/** last unit + key → merged Hungarian unit. */
const HU_MERGE: Record<string, string> = {
  cs: 'cs',
  dz: 'dz',
  dzs: 'dzs',
  sz: 'sz',
  zs: 'zs',
  gy: 'gy',
  ly: 'ly',
  ny: 'ny',
  ty: 'ty',
};

/**
 * Adds a typed key to the guess in progress. Hungarian keys merge into the last
 * unit when they complete a digraph/trigraph (`c`+`s` → `cs`); a doubled first
 * letter becomes two units (`s`,`s`+`z` → `sz`,`sz`). Keys outside the alphabet
 * are ignored, and so is any key that would make a 6th unit (a merge never does).
 */
export function typeLetter(current: string[], key: string, lang: WordLang): string[] {
  const k = normalise(key);
  if (!UNIT_SETS[lang].has(k)) return current;
  if (lang === 'hu' && current.length > 0) {
    const last = current[current.length - 1];
    const merged = HU_MERGE[last + k];
    if (merged) {
      const next = current.slice(0, -1);
      const before = next[next.length - 1];
      // doubled long digraph: x, x + rest → xy, xy  (and dz, dz + s → dzs, dzs)
      if (before === last) next[next.length - 1] = merged;
      next.push(merged);
      return next;
    }
  }
  return current.length >= WORD_LENGTH ? current : [...current, k];
}

/** Removes the last unit (a whole digraph at once). */
export function backspace(current: string[]): string[] {
  return current.slice(0, -1);
}
