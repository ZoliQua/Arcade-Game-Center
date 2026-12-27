import { describe, expect, it } from 'vitest';
import { ALPHABET, backspace, toLetters, typeLetter } from './letters';

describe('ALPHABET', () => {
  it('has the expected sizes and members', () => {
    expect(ALPHABET.en).toHaveLength(26);
    expect(ALPHABET.de).toHaveLength(30);
    expect(ALPHABET.hu).toHaveLength(44);
    expect(ALPHABET.de).toEqual(expect.arrayContaining(['ä', 'ö', 'ü', 'ß']));
    expect(ALPHABET.hu).toEqual(
      expect.arrayContaining(['cs', 'dz', 'dzs', 'gy', 'ly', 'ny', 'sz', 'ty', 'zs', 'q', 'w', 'x', 'y', 'ő', 'ű']),
    );
    expect(new Set(ALPHABET.hu).size).toBe(44);
  });
});

describe('toLetters', () => {
  it('splits Hungarian words into letter units', () => {
    expect(toLetters('asztal', 'hu')).toEqual(['a', 'sz', 't', 'a', 'l']);
    expect(toLetters('dzsem', 'hu')).toHaveLength(3);
    expect(toLetters('dzsem', 'hu')).toEqual(['dzs', 'e', 'm']);
    expect(toLetters('dzsungel', 'hu')[0]).toBe('dzs');
    expect(toLetters('edzés', 'hu')).toEqual(['e', 'dz', 'é', 's']);
    expect(toLetters('gyász', 'hu')).toEqual(['gy', 'á', 'sz']);
  });

  it('splits doubled long digraphs into two units', () => {
    expect(toLetters('hosszú', 'hu')).toEqual(['h', 'o', 'sz', 'sz', 'ú']);
    expect(toLetters('ccs', 'hu')).toEqual(['cs', 'cs']);
    expect(toLetters('addzsa', 'hu')).toEqual(['a', 'dzs', 'dzs', 'a']);
    expect(toLetters('ddz', 'hu')).toEqual(['dz', 'dz']);
    expect(toLetters('meggy', 'hu')).toEqual(['m', 'e', 'gy', 'gy']);
    expect(toLetters('ally', 'hu')).toEqual(['a', 'ly', 'ly']);
    expect(toLetters('anny', 'hu')).toEqual(['a', 'ny', 'ny']);
    expect(toLetters('atty', 'hu')).toEqual(['a', 'ty', 'ty']);
    expect(toLetters('azzs', 'hu')).toEqual(['a', 'zs', 'zs']);
  });

  it('lowercases and normalises NFD input', () => {
    expect(toLetters('KŐRIS', 'hu')).toEqual(['k', 'ő', 'r', 'i', 's']);
    expect(toLetters('o\u030Bu\u030B', 'hu')).toEqual(['ő', 'ű']); // ő ű as combining sequences
    expect(toLetters('a\u0301', 'hu')).toEqual(['á']);
    expect(toLetters('u\u0308', 'de')).toEqual(['ü']);
  });

  it('handles English and German', () => {
    expect(toLetters('Crane', 'en')).toEqual(['c', 'r', 'a', 'n', 'e']);
    expect(toLetters('straße', 'de')).toHaveLength(6);
    expect(toLetters('straße', 'de')[5]).toBe('e');
    expect(toLetters('straße', 'de')).toContain('ß');
    expect(toLetters('sz', 'en')).toEqual(['s', 'z']);
    expect(toLetters('sz', 'de')).toEqual(['s', 'z']);
  });

  it('returns [] for characters outside the alphabet', () => {
    expect(toLetters('ab1de', 'en')).toEqual([]);
    expect(toLetters('café', 'en')).toEqual([]);
    expect(toLetters('über', 'en')).toEqual([]);
    expect(toLetters('ça', 'hu')).toEqual([]);
    expect(toLetters('ab cd', 'en')).toEqual([]);
    expect(toLetters('', 'hu')).toEqual([]);
  });
});

describe('typeLetter', () => {
  const type = (keys: string[], lang: 'en' | 'hu' | 'de' = 'hu') =>
    keys.reduce<string[]>((cur, k) => typeLetter(cur, k, lang), []);

  it('appends plain letters', () => {
    expect(type(['a', 'l', 'm', 'a'])).toEqual(['a', 'l', 'm', 'a']);
  });

  it('merges Hungarian digraphs and trigraphs', () => {
    expect(type(['c', 's'])).toEqual(['cs']);
    expect(type(['d', 'z'])).toEqual(['dz']);
    expect(type(['d', 'z', 's'])).toEqual(['dzs']);
    expect(type(['s', 'z'])).toEqual(['sz']);
    expect(type(['z', 's'])).toEqual(['zs']);
    expect(type(['g', 'y'])).toEqual(['gy']);
    expect(type(['l', 'y'])).toEqual(['ly']);
    expect(type(['n', 'y'])).toEqual(['ny']);
    expect(type(['t', 'y'])).toEqual(['ty']);
    expect(type(['a', 's', 'z', 't', 'a', 'l'])).toEqual(['a', 'sz', 't', 'a', 'l']);
  });

  it('does not merge what is no digraph', () => {
    expect(type(['s', 'c'])).toEqual(['s', 'c']);
    expect(type(['c', 'z'])).toEqual(['c', 'z']);
    expect(type(['s', 'z', 'z'])).toEqual(['sz', 'z']);
    expect(type(['z', 's', 's'])).toEqual(['zs', 's']);
  });

  it('turns a typed doubled digraph into two units like toLetters', () => {
    expect(type(['h', 'o', 's', 's', 'z', 'ú'])).toEqual(['h', 'o', 'sz', 'sz', 'ú']);
    expect(type(['c', 'c', 's'])).toEqual(['cs', 'cs']);
    expect(type(['d', 'd', 'z'])).toEqual(['dz', 'dz']);
    expect(type(['d', 'd', 'z', 's'])).toEqual(['dzs', 'dzs']);
    expect(type(['m', 'e', 'g', 'g', 'y'])).toEqual(['m', 'e', 'gy', 'gy']);
  });

  it('accepts ő and ű and other single alphabet keys, case-insensitively', () => {
    expect(type(['k', 'ő'])).toEqual(['k', 'ő']);
    expect(type(['Ű'])).toEqual(['ű']);
    expect(type(['A', 'S', 'Z'])).toEqual(['a', 'sz']);
    expect(typeLetter([], 'cs', 'hu')).toEqual(['cs']); // on-screen digraph key
  });

  it('ignores keys outside the alphabet', () => {
    expect(typeLetter(['a'], '1', 'hu')).toEqual(['a']);
    expect(typeLetter(['a'], ' ', 'en')).toEqual(['a']);
    expect(typeLetter(['a'], 'Enter', 'en')).toEqual(['a']);
    expect(typeLetter(['a'], 'ő', 'en')).toEqual(['a']);
    expect(typeLetter(['a'], 'ß', 'hu')).toEqual(['a']);
    expect(typeLetter(['a'], 'ß', 'de')).toEqual(['a', 'ß']);
  });

  it('stops at 5 units but still allows a merge into the 5th', () => {
    expect(type(['a', 'b', 'c', 'd', 'e', 'f'])).toEqual(['a', 'b', 'c', 'd', 'e']);
    const five = type(['a', 'l', 'm', 'a', 's']);
    expect(five).toHaveLength(5);
    expect(typeLetter(five, 'z', 'hu')).toEqual(['a', 'l', 'm', 'a', 'sz']);
    expect(typeLetter(five, 'x', 'hu')).toEqual(five);
    const ending = type(['a', 'b', 'e', 'k', 'd', 'z']);
    expect(typeLetter(ending, 's', 'hu')).toEqual(['a', 'b', 'e', 'k', 'dzs']);
  });

  it('never merges in English or German', () => {
    expect(type(['s', 'z'], 'en')).toEqual(['s', 'z']);
    expect(type(['c', 's'], 'de')).toEqual(['c', 's']);
    expect(type(['s', 'c', 'h', 'ä', 'f', 'e'], 'de')).toEqual(['s', 'c', 'h', 'ä', 'f']);
  });

  it('does not mutate its input', () => {
    const cur = ['c'];
    typeLetter(cur, 's', 'hu');
    expect(cur).toEqual(['c']);
  });
});

describe('backspace', () => {
  it('removes the whole last unit', () => {
    expect(backspace(['a', 'sz'])).toEqual(['a']);
    expect(backspace(['dzs'])).toEqual([]);
    expect(backspace([])).toEqual([]);
  });
});

describe('upper', () => {
  it('writes ß as the capital ẞ, not SS, and keeps a word five units long', async () => {
    const { upper } = await import('./letters');
    expect(upper('ß')).toBe('ẞ');
    expect(upper('fleiß')).toBe('FLEIẞ');
    expect([...upper('fleiß')]).toHaveLength(5);
    expect(upper('ä')).toBe('Ä');
    expect(upper('dzs')).toBe('DZS');
    expect(upper('a')).toBe('A');
  });
});
