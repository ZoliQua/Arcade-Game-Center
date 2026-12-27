import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { toLetters, WORD_LENGTH, type WordLang } from '../logic/letters';

const WORDS_DIR = join(process.cwd(), 'src', 'words');
const LANGS: WordLang[] = ['en', 'hu', 'de'];
const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

describe.each(LANGS)('accepted.txt (%s)', (lang) => {
  const raw = readFileSync(join(WORDS_DIR, lang, 'accepted.txt'), 'utf8');
  const accepted = raw.split('\n').filter(Boolean);

  it('is lowercase NFC, one word per line, code-point sorted, without duplicates', () => {
    expect(raw.endsWith('\n')).toBe(true);
    expect(raw).not.toContain('\r');
    for (const w of accepted) {
      expect(w).toBe(w.toLowerCase());
      expect(w).toBe(w.normalize('NFC'));
      expect(w).toBe(w.trim());
    }
    expect(new Set(accepted).size).toBe(accepted.length);
    expect([...accepted].sort(byCodePoint)).toEqual(accepted);
  });

  it('holds at least 3000 words, every one exactly five letter units', () => {
    expect(accepted.length).toBeGreaterThanOrEqual(3000);
    expect(accepted.filter((w) => toLetters(w, lang).length !== WORD_LENGTH)).toEqual([]);
  });
});

describe('SOURCES.md', () => {
  const text = readFileSync(join(WORDS_DIR, 'SOURCES.md'), 'utf8');
  /** The licence line must start with the licence actually used. */
  const ALLOWED = /^(Public domain|CC0|MIT|BSD|MPL-1\.1|MPL-2\.0|LGPL)\b/;

  it.each(LANGS)('names a URL, an allowed licence, the retrieval date, the filter and a notice file for %s', (lang) => {
    const section = text.split(/^## /m).find((s) => s.startsWith(`${lang}\n`));
    expect(section, `section "## ${lang}"`).toBeDefined();
    const sources = section!.split(/^### /m).slice(1);
    expect(sources.length).toBeGreaterThan(0);
    for (const src of sources) {
      expect(src).toMatch(/^- URL: https?:\/\/\S+/m);
      const licence = /^- Licence: (.+)$/m.exec(src)?.[1] ?? '';
      expect(licence).toMatch(ALLOWED);
      expect(licence).not.toMatch(/GPL-only|CC BY-SA/i);
      expect(src).toMatch(/^- Retrieved: 2026-12-25$/m);
      expect(src).toMatch(/^- Filter: .+/m);
      const notice = /^- Notice: (src\/words\/LICENSES\/\S+\.txt)$/m.exec(src)?.[1];
      expect(notice).toBeDefined();
      expect(existsSync(join(process.cwd(), notice!))).toBe(true);
    }
  });
});

describe.each(LANGS)('blocked.txt (%s)', (lang) => {
  const read = (name: string): string[] =>
    readFileSync(join(WORDS_DIR, lang, name), 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l !== '' && !l.startsWith('#'));
  const blocked = read('blocked.txt');

  it('is lowercase NFC, five letter units a word, without duplicates', () => {
    expect(blocked.length).toBeGreaterThan(10);
    for (const w of blocked) {
      expect(w).toBe(w.toLowerCase());
      expect(w).toBe(w.normalize('NFC'));
      expect(toLetters(w, lang).length, w).toBe(WORD_LENGTH);
    }
    expect(new Set(blocked).size).toBe(blocked.length);
  });

  it.each(['accepted.txt', 'answers.txt', 'dental.txt'])('keeps every blocked word out of %s', (name) => {
    const set = new Set(blocked);
    expect(read(name).filter((w) => set.has(w))).toEqual([]);
  });
});

describe('the reported offensive words', () => {
  const REPORTED: Record<WordLang, string[]> = {
    en: ['bitch', 'rapes', 'prick', 'semen', 'nigga', 'cunts', 'whore'],
    hu: ['kurva', 'néger', 'fosik', 'cigány'],
    de: ['negro', 'penis', 'neger', 'fotze', 'nutte'],
  };
  it.each(LANGS)('are blocked in %s', (lang) => {
    const blocked = readFileSync(join(WORDS_DIR, lang, 'blocked.txt'), 'utf8').split('\n');
    for (const w of REPORTED[lang]) expect(blocked, w).toContain(w);
  });
});
