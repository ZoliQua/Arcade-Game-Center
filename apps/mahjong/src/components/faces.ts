import type { Lang } from '../arcade';
import type { Dragon, Face, Wind } from '../logic/tiles';

/**
 * What a tile face shows, as plain data: the glyph (`faceArt`), the short printed label (`faceLabel`) and the
 * spoken name (`faceName`). No two faces share a (shape, label) pair, so a face never depends on colour alone;
 * tint is added on top by the tile view. A different face set (a skin) only has to supply these three functions.
 */

type Text3 = Record<Lang, string>;

const SUIT_NAME: Record<'circles' | 'bars' | 'stars', Text3> = {
  circles: { en: 'Circles', hu: 'Körök', de: 'Kreise' },
  bars: { en: 'Bars', hu: 'Pálcák', de: 'Stäbe' },
  stars: { en: 'Stars', hu: 'Csillagok', de: 'Sterne' },
};

/** The compass letter printed on a wind tile. */
const WIND_LETTER: Record<Wind, Text3> = {
  N: { en: 'N', hu: 'É', de: 'N' },
  E: { en: 'E', hu: 'K', de: 'O' },
  S: { en: 'S', hu: 'D', de: 'S' },
  W: { en: 'W', hu: 'Ny', de: 'W' },
};

const WIND_NAME: Record<Wind, Text3> = {
  N: { en: 'North wind', hu: 'Északi szél', de: 'Nordwind' },
  E: { en: 'East wind', hu: 'Keleti szél', de: 'Ostwind' },
  S: { en: 'South wind', hu: 'Déli szél', de: 'Südwind' },
  W: { en: 'West wind', hu: 'Nyugati szél', de: 'Westwind' },
};

const DRAGON_NAME: Record<Dragon, Text3> = {
  sun: { en: 'Sun', hu: 'Nap', de: 'Sonne' },
  moon: { en: 'Moon', hu: 'Hold', de: 'Mond' },
  cloud: { en: 'Cloud', hu: 'Felhő', de: 'Wolke' },
};

const SEASON_NAME: Text3[] = [
  { en: 'Spring', hu: 'Tavasz', de: 'Frühling' },
  { en: 'Summer', hu: 'Nyár', de: 'Sommer' },
  { en: 'Autumn', hu: 'Ősz', de: 'Herbst' },
  { en: 'Winter', hu: 'Tél', de: 'Winter' },
];

const FLOWER_NAME: Text3 = { en: 'Flower', hu: 'Virág', de: 'Blume' };

/**
 * The dental skin: suits are teeth (incisors, molars, canines), the four winds are hand instruments, the three
 * dragons are bigger tools, the flowers a smiling tooth and the seasons four chair-side items. Each match class
 * keeps a glyph family of its own, and the printed label is a numeral or the instrument's name.
 */
const DENTAL_SUIT_NAME: Record<'circles' | 'bars' | 'stars', Text3> = {
  circles: { en: 'Incisors', hu: 'Metszők', de: 'Schneidezähne' },
  bars: { en: 'Molars', hu: 'Őrlők', de: 'Backenzähne' },
  stars: { en: 'Canines', hu: 'Szemfogak', de: 'Eckzähne' },
};
const DENTAL_SUIT_ART = { circles: 'incisor', bars: 'molar', stars: 'canine' } as const;

const DENTAL_WIND_NAME: Record<Wind, Text3> = {
  N: { en: 'Mirror', hu: 'Tükör', de: 'Spiegel' },
  E: { en: 'Probe', hu: 'Szonda', de: 'Sonde' },
  S: { en: 'Brush', hu: 'Kefe', de: 'Bürste' },
  W: { en: 'Floss', hu: 'Fogselyem', de: 'Zahnseide' },
};
const DENTAL_WIND_ART: Record<Wind, string> = { N: 'd-mirror', E: 'd-probe', S: 'd-brush', W: 'd-floss' };

const DENTAL_DRAGON_NAME: Record<Dragon, Text3> = {
  sun: { en: 'Syringe', hu: 'Fecskendő', de: 'Spritze' },
  moon: { en: 'Crown', hu: 'Korona', de: 'Krone' },
  cloud: { en: 'Drill', hu: 'Fúró', de: 'Bohrer' },
};
const DENTAL_DRAGON_ART: Record<Dragon, string> = { sun: 'd-syringe', moon: 'd-crown', cloud: 'd-drill' };

const DENTAL_FLOWER_NAME: Text3 = { en: 'Smile', hu: 'Mosoly', de: 'Lächeln' };

const DENTAL_SEASON_NAME: Text3[] = [
  { en: 'Toothpaste', hu: 'Fogkrém', de: 'Zahnpasta' },
  { en: 'Germ', hu: 'Baktérium', de: 'Keim' },
  { en: 'X-ray', hu: 'Röntgen', de: 'Röntgenbild' },
  { en: 'Rinse', hu: 'Szájvíz', de: 'Mundspülung' },
];
const DENTAL_SEASON_ART = ['d-paste', 'd-germ', 'd-xray', 'd-rinse'];

/**
 * The art a face is drawn with: the key of the glyph actually on the tile. A suit rank has its own key (its pip
 * pattern); flowers share one blossom and seasons have four plant / weather glyphs that never reuse a dragon motif.
 * The tile view draws by this key, so two faces never look alike for lack of a different key.
 */
export function faceArt(face: Face, dental = false): string {
  if (dental) return dentalArt(face);
  switch (face.kind) {
    case 'suit':
      return `${face.suit}-${face.rank}`;
    case 'wind':
      return `compass-${face.dir}`;
    case 'dragon':
      return face.which;
    case 'flower':
      return 'blossom';
    case 'season':
      return SEASON_ART[face.n - 1]!;
  }
}

const SEASON_ART = ['sprout', 'wave', 'leaf', 'snowflake'];

function dentalArt(face: Face): string {
  switch (face.kind) {
    case 'suit':
      return `${DENTAL_SUIT_ART[face.suit]}-${face.rank}`;
    case 'wind':
      return DENTAL_WIND_ART[face.dir];
    case 'dragon':
      return DENTAL_DRAGON_ART[face.which];
    case 'flower':
      return 'd-smile';
    case 'season':
      return DENTAL_SEASON_ART[face.n - 1]!;
  }
}

/** The short text printed on the tile: a numeral, a compass letter or a small word. */
export function faceLabel(face: Face, lang: Lang, dental = false): string {
  if (dental && (face.kind === 'wind' || face.kind === 'dragon')) return faceName(face, lang, true);
  switch (face.kind) {
    case 'suit':
      return String(face.rank);
    case 'wind':
      return WIND_LETTER[face.dir][lang];
    case 'dragon':
      return DRAGON_NAME[face.which][lang];
    case 'flower':
      return String(face.n);
    case 'season':
      return String(face.n);
  }
}

/** The face spoken out for screen readers. */
export function faceName(face: Face, lang: Lang, dental = false): string {
  if (dental) return dentalName(face, lang);
  switch (face.kind) {
    case 'suit':
      return `${SUIT_NAME[face.suit][lang]} ${face.rank}`;
    case 'wind':
      return WIND_NAME[face.dir][lang];
    case 'dragon':
      return DRAGON_NAME[face.which][lang];
    case 'flower':
      return `${FLOWER_NAME[lang]} ${face.n}`;
    case 'season':
      return SEASON_NAME[face.n - 1]![lang];
  }
}

function dentalName(face: Face, lang: Lang): string {
  switch (face.kind) {
    case 'suit':
      return `${DENTAL_SUIT_NAME[face.suit][lang]} ${face.rank}`;
    case 'wind':
      return DENTAL_WIND_NAME[face.dir][lang];
    case 'dragon':
      return DENTAL_DRAGON_NAME[face.which][lang];
    case 'flower':
      return `${DENTAL_FLOWER_NAME[lang]} ${face.n}`;
    case 'season':
      return DENTAL_SEASON_NAME[face.n - 1]![lang];
  }
}
