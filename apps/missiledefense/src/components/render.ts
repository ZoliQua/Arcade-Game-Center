/** Canvas colours of one look (theme × dental mode). */
export type Palette = {
  bg: string;
  /** The ground band under the cities (gum in dental mode). */
  ground: string;
  missile: string;
  interceptor: string;
  burst: string;
  city: string;
  /** Outline of a city / tooth. */
  edge: string;
  site: string;
  text: string;
  dim: string;
};

export type Look = 'dark' | 'light';

/**
 * Fixed palettes, matching the arcade tokens (`--grid-empty`, `--text`, `--text-dim`) of each theme. The burst is blue
 * (teal in dental mode), the missile red (lime in dental mode), so the two never share a hue; shapes differ as well.
 * The ammo number is drawn in `bg` on the `site` dome, the "0" of a dead site in `text` on `ground`; the tests keep
 * both pairs at WCAG 4.5:1 or better.
 */
export const PALETTES: Record<Look, { plain: Palette; dental: Palette }> = {
  dark: {
    plain: {
      bg: '#1c1e2c',
      ground: '#434555',
      missile: '#ef4c55',
      interceptor: '#f5f6fa',
      burst: '#6ec8ff',
      city: '#42d392',
      edge: '#d8dae3',
      site: '#d8dae3',
      text: '#d8dae3',
      dim: '#8b8fa1',
    },
    dental: {
      bg: '#14323c',
      ground: '#7a3b4a',
      missile: '#b6d63a',
      interceptor: '#f5f6fa',
      burst: '#5fe0e0',
      city: '#ffffff',
      edge: '#8fd0da',
      site: '#d8dae3',
      text: '#d8dae3',
      dim: '#8fb0b8',
    },
  },
  light: {
    plain: {
      bg: '#f8f9fc',
      ground: '#c7c9d1',
      missile: '#c4222c',
      interceptor: '#0f1016',
      burst: '#0a68b4',
      city: '#1f7a4f',
      edge: '#2a2d3a',
      site: '#2a2d3a',
      text: '#2a2d3a',
      dim: '#6b6f80',
    },
    dental: {
      bg: '#e6f4f7',
      ground: '#f0b8c4',
      missile: '#5f7d00',
      interceptor: '#0f1016',
      burst: '#0b6b7a',
      city: '#ffffff',
      edge: '#1f5560',
      site: '#2a2d3a',
      text: '#2a2d3a',
      dim: '#4f6f78',
    },
  },
};

/** Dark, plain look: used when the theme cannot be read (tests, SSR). */
export const FALLBACK_PALETTE: Palette = PALETTES.dark.plain;

export function paletteFor(look: Look, dental: boolean): Palette {
  return PALETTES[look][dental ? 'dental' : 'plain'];
}

/** The theme the shared arcade shell put on `<html data-theme>`. */
export function readLook(): Look {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function readPalette(dental: boolean): Palette {
  return paletteFor(readLook(), dental);
}
