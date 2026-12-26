import type { WordLang } from '../logic/letters';
import type { Mark } from '../logic/mark';

export const ENTER = '⏎';
export const BACK = '⌫';

const rows = (text: string): string[][] => text.split('\n').map((row) => row.split(' '));

/** Every letter unit of the language is a key; Hungarian digraphs and accented vowels have their own. */
export const LAYOUTS: Record<WordLang, string[][]> = {
  en: rows(['q w e r t y u i o p', 'a s d f g h j k l', `${ENTER} z x c v b n m ${BACK}`].join('\n')),
  de: rows(['q w e r t z u i o p', 'a s d f g h j k l', 'y x c v b n m', `ä ö ü ß ${ENTER} ${BACK}`].join('\n')),
  hu: rows(
    [
      'q w e r t z u i o p',
      'a s d f g h j k l é',
      'y x c v b n m á í ó',
      'ö ő ú ü ű cs dz dzs gy ly',
      `${ENTER} ny sz ty zs ${BACK}`,
    ].join('\n'),
  ),
};

const RANK: Record<Mark, number> = { absent: 1, elsewhere: 2, right: 3 };

/** The best mark each unit has earned so far (right beats elsewhere beats absent). */
export function bestMarks(guesses: string[][], marks: Mark[][]): Map<string, Mark> {
  const best = new Map<string, Mark>();
  guesses.forEach((guess, g) =>
    guess.forEach((unit, i) => {
      const mark = marks[g]![i]!;
      const old = best.get(unit);
      if (!old || RANK[mark] > RANK[old]) best.set(unit, mark);
    }),
  );
  return best;
}
