import { describe, expect, it } from 'vitest';
import { LANGS } from '../arcade';
import { FULL_SET, faceId } from '../logic/tiles';
import { faceArt, faceLabel, faceName } from './faces';

const kinds = [...new Map(FULL_SET.map((f) => [faceId(f), f])).values()];

describe.each([false, true])('tile faces (dental %s)', (dental) => {
  it('there are 42 different faces on the full set', () => {
    expect(kinds).toHaveLength(42);
  });

  for (const lang of LANGS) {
    it(`(shape, label) is unique for every face in ${lang}: no two differ only by colour`, () => {
      const seen = new Set(kinds.map((f) => `${faceArt(f, dental)}|${faceLabel(f, lang, dental)}`));
      expect(seen.size).toBe(kinds.length);
    });

    it(`every face has a printed label and a spoken name in ${lang}`, () => {
      const names = new Set<string>();
      for (const f of kinds) {
        expect(faceLabel(f, lang, dental).length).toBeGreaterThan(0);
        names.add(faceName(f, lang, dental));
      }
      expect(names.size).toBe(kinds.length);
    });
  }

  it('the three suits have three different pip shapes', () => {
    const arts = ['circles', 'bars', 'stars'].map((suit) => faceArt({ kind: 'suit', suit: suit as 'circles', rank: 1 }, dental));
    expect(new Set(arts).size).toBe(3);
  });

  it('no art key is shared between different match classes', () => {
    const classOf = (f: (typeof kinds)[number]) => (f.kind === 'flower' || f.kind === 'season' ? f.kind : faceId(f));
    const byArt = new Map<string, Set<string>>();
    for (const f of kinds) byArt.set(faceArt(f, dental), (byArt.get(faceArt(f, dental)) ?? new Set()).add(classOf(f)));
    for (const [art, classes] of byArt) expect([art, classes.size]).toEqual([art, 1]);
    // Seasons never reuse a dragon's glyph, nor a flower's.
    const dragon = new Set(kinds.filter((f) => f.kind === 'dragon').map((f) => faceArt(f, dental)));
    const flower = new Set(kinds.filter((f) => f.kind === 'flower').map((f) => faceArt(f, dental)));
    for (const f of kinds.filter((x) => x.kind === 'season')) {
      expect(dragon.has(faceArt(f, dental))).toBe(false);
      expect(flower.has(faceArt(f, dental))).toBe(false);
    }
    expect(new Set(kinds.filter((f) => f.kind === 'season').map((f) => faceArt(f, dental))).size).toBe(4);
  });

  it('prints the rank numeral on a suit tile', () => {
    expect(faceLabel({ kind: 'suit', suit: 'bars', rank: 7 }, 'en', dental)).toBe('7');
  });

  it('winds print a localised compass letter', () => {
    const w = (dir: 'N' | 'E' | 'S' | 'W') => ({ kind: 'wind' as const, dir });
    expect(['N', 'E', 'S', 'W'].map((d) => faceLabel(w(d as 'N'), 'hu', false))).toEqual(['É', 'K', 'D', 'Ny']);
    expect(['N', 'E', 'S', 'W'].map((d) => faceLabel(w(d as 'N'), 'de', false))).toEqual(['N', 'O', 'S', 'W']);
    expect(['N', 'E', 'S', 'W'].map((d) => faceLabel(w(d as 'N'), 'en', false))).toEqual(['N', 'E', 'S', 'W']);
  });

  it('every printed label is a real word or a numeral or a letter, never an abbreviation', () => {
    for (const lang of LANGS) {
      for (const f of kinds) {
        if (f.kind === 'dragon' || (dental && f.kind === 'wind')) expect(faceLabel(f, lang, dental)).toBe(faceName(f, lang, dental));
        if (f.kind === 'season' || f.kind === 'flower') expect(faceLabel(f, lang, dental)).toMatch(/^[1-4]$/);
      }
    }
  });

  it('never prints traditional Chinese tile characters', () => {
    for (const lang of LANGS) for (const f of kinds) expect(/[\u3400-\u9fff]/.test(faceLabel(f, lang, dental) + faceName(f, lang, dental))).toBe(false);
  });

  it('the faces of the two skins use different art keys', () => {
    const classic = new Set(kinds.map((f) => faceArt(f, false)));
    for (const f of kinds) if (dental) expect(classic.has(faceArt(f, true))).toBe(false);
  });
});

describe('dental faces', () => {
  it('suits are three tooth families: incisors, molars, canines (keeping the numeral)', () => {
    const art = (suit: 'circles' | 'bars' | 'stars') => faceArt({ kind: 'suit', suit, rank: 4 }, true);
    expect([art('circles'), art('bars'), art('stars')]).toEqual(['incisor-4', 'molar-4', 'canine-4']);
    expect(faceLabel({ kind: 'suit', suit: 'stars', rank: 4 }, 'hu', true)).toBe('4');
    expect(faceName({ kind: 'suit', suit: 'stars', rank: 4 }, 'hu', true)).toBe('Szemfogak 4');
    expect(faceName({ kind: 'suit', suit: 'bars', rank: 2 }, 'de', true)).toBe('Backenzähne 2');
  });

  it('winds are hand instruments, dragons bigger tools, each printed with its name', () => {
    const wind = (dir: 'N' | 'E' | 'S' | 'W') => ({ kind: 'wind' as const, dir });
    expect(['N', 'E', 'S', 'W'].map((d) => faceName(wind(d as 'N'), 'en', true))).toEqual(['Mirror', 'Probe', 'Brush', 'Floss']);
    expect(faceLabel(wind('E'), 'hu', true)).toBe('Szonda');
    expect((['sun', 'moon', 'cloud'] as const).map((which) => faceName({ kind: 'dragon', which }, 'de', true))).toEqual(['Spritze', 'Krone', 'Bohrer']);
  });

  it('flowers and seasons keep their numerals', () => {
    expect(faceLabel({ kind: 'flower', n: 3 }, 'en', true)).toBe('3');
    expect(faceName({ kind: 'season', n: 2 }, 'en', true)).toBe('Germ');
  });
});
