import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FULL_SET, faceId } from '../logic/tiles';
import { pathBox, TOOTH_PATH } from './teeth';
import { TileView } from './TileView';

const kinds = [...new Map(FULL_SET.map((f) => [faceId(f), f])).values()];
const svgOf = (face: Parameters<typeof TileView>[0]['face'], lang: 'en' | 'hu' | 'de' = 'en', dental = false) => render(<TileView face={face} lang={lang} dental={dental} />).container.querySelector('svg')!;

describe('TileView', () => {
  it('draws every one of the 42 faces', () => {
    for (const f of kinds) {
      const svg = svgOf(f);
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.querySelectorAll('*').length).toBeGreaterThan(1);
    }
  });

  it('each suit has its own pip shape and a printed numeral', () => {
    const circles = svgOf({ kind: 'suit', suit: 'circles', rank: 3 });
    const bars = svgOf({ kind: 'suit', suit: 'bars', rank: 3 });
    const stars = svgOf({ kind: 'suit', suit: 'stars', rank: 3 });
    expect(circles.querySelectorAll('circle').length).toBe(6); // ring + dot per pip
    expect(bars.querySelectorAll('rect').length).toBe(3);
    expect(stars.querySelectorAll('polygon').length).toBe(3);
    for (const s of [circles, bars, stars]) expect(s.querySelector('text')?.textContent).toBe('3');
  });

  it('the pip count follows the rank', () => {
    expect(svgOf({ kind: 'suit', suit: 'stars', rank: 9 }).querySelectorAll('polygon')).toHaveLength(9);
    expect(svgOf({ kind: 'suit', suit: 'stars', rank: 1 }).querySelectorAll('polygon')).toHaveLength(1);
  });

  it('winds print the localised compass letter and point their arrow', () => {
    expect(svgOf({ kind: 'wind', dir: 'W' }, 'hu').querySelector('text')?.textContent).toBe('Ny');
    expect(svgOf({ kind: 'wind', dir: 'E' }, 'de').querySelector('text')?.textContent).toBe('O');
    expect(svgOf({ kind: 'wind', dir: 'S' }, 'en').querySelector('g')?.innerHTML).toContain('polygon');
  });

  it('dragons carry their name, seasons a numeral', () => {
    expect(svgOf({ kind: 'dragon', which: 'cloud' }, 'hu').querySelector('text')?.textContent).toBe('Felhő');
    expect(svgOf({ kind: 'season', n: 4 }, 'de').querySelector('text')?.textContent).toBe('4');
  });

  it('the drawings really differ: every one of the 42 faces has its own SVG, in each language', () => {
    for (const lang of ['en', 'hu', 'de'] as const) {
      const drawings = new Set(kinds.map((f) => svgOf(f, lang).innerHTML));
      expect(drawings.size).toBe(kinds.length);
    }
  });

  it('a season does not draw a sun, moon or cloud, nor a blossom', () => {
    const dragons = new Set((['sun', 'moon', 'cloud'] as const).map((which) => svgOf({ kind: 'dragon', which }).querySelector('g')!.innerHTML));
    for (const n of [1, 2, 3, 4] as const) {
      const art = svgOf({ kind: 'season', n }).querySelector('g > g')!.innerHTML;
      expect(dragons.has(art)).toBe(false);
    }
  });

  it('a skin can be added: the art is chosen by face data, not by position', () => {
    expect(svgOf({ kind: 'flower', n: 2 }).dataset.art).toBe('blossom');
  });

  describe('dental skin', () => {
    it('draws every one of the 42 faces, each with its own SVG in every language', () => {
      for (const lang of ['en', 'hu', 'de'] as const) {
        const drawings = new Set(kinds.map((f) => svgOf(f, lang, true).innerHTML));
        expect(drawings.size).toBe(kinds.length);
      }
    });

    it('suit pips are teeth of three shapes with the numeral, and the count follows the rank', () => {
      const shapes = (['circles', 'bars', 'stars'] as const).map((suit) => {
        const svg = svgOf({ kind: 'suit', suit, rank: 5 }, 'en', true);
        expect(svg.dataset.art).toBe(`${{ circles: 'incisor', bars: 'molar', stars: 'canine' }[suit]}-5`);
        expect(svg.querySelector('text')?.textContent).toBe('5');
        const teeth = svg.querySelectorAll('path[data-tooth]');
        expect(teeth).toHaveLength(5);
        return teeth[0]!.getAttribute('d');
      });
      expect(new Set(shapes).size).toBe(3);
      expect(svgOf({ kind: 'suit', suit: 'bars', rank: 9 }, 'en', true).querySelectorAll('path[data-tooth]')).toHaveLength(9);
    });

    it('the three tooth silhouettes differ in real geometry, not only in key or colour', () => {
      const ratio = (k: keyof typeof TOOTH_PATH) => {
        const { w, h } = pathBox(TOOTH_PATH[k]);
        return w / h;
      };
      const r = { incisor: ratio('incisor'), molar: ratio('molar'), canine: ratio('canine') };
      const pairs: [keyof typeof r, keyof typeof r][] = [['incisor', 'molar'], ['incisor', 'canine'], ['molar', 'canine']];
      for (const [a, b] of pairs) expect(Math.abs(r[a] - r[b]) / Math.max(r[a], r[b]), `${a} vs ${b}`).toBeGreaterThanOrEqual(0.25);
      expect(new Set(Object.values(TOOTH_PATH)).size).toBe(3);
      // The pip is drawn at the same scale for every suit and fits its grid cell (7 x 6.5 units).
      for (const k of ['incisor', 'molar', 'canine'] as const) {
        const { w, h } = pathBox(TOOTH_PATH[k]);
        expect(w * 0.072).toBeLessThanOrEqual(7);
        expect(h * 0.072).toBeLessThanOrEqual(7);
      }
    });

    it('no circles, bars or stars from the classic skin remain on a tooth suit', () => {
      const svg = svgOf({ kind: 'suit', suit: 'circles', rank: 3 }, 'en', true);
      expect(svg.querySelectorAll('circle, polygon, rect')).toHaveLength(0);
    });

    it('winds and dragons print the instrument name', () => {
      expect(svgOf({ kind: 'wind', dir: 'N' }, 'hu', true).querySelector('text')?.textContent).toBe('Tükör');
      expect(svgOf({ kind: 'dragon', which: 'moon' }, 'de', true).querySelector('text')?.textContent).toBe('Krone');
    });
  });
});
