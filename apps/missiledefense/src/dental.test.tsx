import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { PALETTES, paletteFor, type Palette } from './components/render';
import { CITY_X, GROUND_Y } from './logic/constants';
import { BRISTLES, drawBacterium, drawBristleBurst, drawField, drawTooth, SHAPE_KINDS, shapeFor } from './logic/draw';
import { newRun } from './logic/waves';
import { MissileDefenseGame } from './MissileDefenseGame';
import { cardClick, installGameEnv, key, mockContext, restoreGameEnv, saved, saveRun, tapField } from './test/gameEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  applyDental(false, { silent: true });
  installGameEnv();
});
afterEach(() => {
  applyDental(false, { silent: true });
  restoreGameEnv();
});

const frame = () => screen.getByTestId('md-frame');
const missile = { id: 1, x0: 100, y0: 0, x: 120, y: 80, tx: 160, ty: GROUND_Y, speed: 1, splitAt: null };

describe('dental shapes', () => {
  it('shapeFor gives six distinct shapes in both modes, and the dental ones differ where it matters', () => {
    const plain = SHAPE_KINDS.map((k) => shapeFor(k, false));
    const dental = SHAPE_KINDS.map((k) => shapeFor(k, true));
    expect(new Set(plain).size).toBe(6);
    expect(new Set(dental).size).toBe(6);
    expect(dental).toEqual(['bacterium', 'crosshair', 'bristle-ring', 'tooth', 'broken-tooth', 'dome']);
    for (const kind of ['missile', 'burst', 'city', 'rubble'] as const) expect(shapeFor(kind, true)).not.toBe(shapeFor(kind, false));
  });

  it('a bacterium is a filled blob with six legs on a solid trail, not a ring or a cross-hair', () => {
    const ctx = mockContext();
    drawBacterium(ctx, missile, paletteFor('dark', true));
    expect(ctx.calls.some((c) => c.name === 'arc' && c.args[0] === 120 && c.args[1] === 80)).toBe(true);
    expect(ctx.calls.filter((c) => c.name === 'lineTo')).toHaveLength(1 + 6);
    expect(ctx.calls.some((c) => c.name === 'fill')).toBe(true);
    expect(ctx.calls.some((c) => c.name === 'setLineDash' && (c.args[0] as number[]).length > 0)).toBe(false);
  });

  it('a toothbrush burst is an outlined ring with bristles all round', () => {
    const ctx = mockContext();
    drawBristleBurst(ctx, { x: 50, y: 60, r: 12, age: 10 }, paletteFor('dark', true));
    expect(ctx.calls.some((c) => c.name === 'arc' && c.args[2] === 12)).toBe(true);
    expect(ctx.calls.filter((c) => c.name === 'lineTo')).toHaveLength(BRISTLES);
    expect(ctx.calls.some((c) => c.name === 'fill')).toBe(false);
  });

  it('a tooth is a curved filled crown; a broken tooth is a low jagged outline with a crack', () => {
    const p = paletteFor('dark', true);
    const whole = mockContext();
    drawTooth(whole, CITY_X[0], true, p);
    const broken = mockContext();
    drawTooth(broken, CITY_X[0], false, p);
    expect(whole.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(true);
    expect(whole.calls.some((c) => c.name === 'fill')).toBe(true);
    expect(broken.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(false);
    expect(broken.calls.some((c) => c.name === 'fill')).toBe(false);
    expect(broken.calls.filter((c) => c.name === 'lineTo').length).toBeGreaterThan(6);
  });

  it('drawField draws teeth and bacteria only in dental mode', () => {
    const s = { ...newRun(2), missiles: [missile], cities: [true, false, true, true, true, true] };
    const plain = mockContext();
    drawField(plain, s, paletteFor('dark', false), { crosshair: null });
    const dental = mockContext();
    drawField(dental, s, paletteFor('dark', true), { crosshair: null, dental: true });
    expect(plain.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(false);
    expect(dental.calls.some((c) => c.name === 'quadraticCurveTo')).toBe(true);
    expect(dental.calls.some((c) => c.name === 'arc' && c.args[0] === 120 && c.args[1] === 80)).toBe(true);
  });
});

/** WCAG relative luminance and contrast of #rrggbb colours. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const hue = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('palettes', () => {
  const all: [string, Palette][] = [
    ['dark', PALETTES.dark.plain],
    ['dark dental', PALETTES.dark.dental],
    ['light', PALETTES.light.plain],
    ['light dental', PALETTES.light.dental],
  ];

  it.each(all)('%s: the ammo number on its dome and the 0 of a dead site read at 4.5:1 or better', (_name, p) => {
    expect(contrast(p.bg, p.site)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.ground)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(all)('%s: the burst has a clearly different hue from the missile', (_name, p) => {
    expect(gap(hue(p.burst), hue(p.missile))).toBeGreaterThanOrEqual(60);
  });

  it('the missile, burst and outlines stand out from the sky', () => {
    for (const [, p] of all) {
      expect(contrast(p.bg, p.missile)).toBeGreaterThanOrEqual(3);
      expect(contrast(p.bg, p.burst)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('dental mode in the game', () => {
  it('sets data-dental on the field frame and has a toggle in the settings panel', () => {
    render(<MissileDefenseGame />);
    expect(frame().getAttribute('data-dental')).toBe('off');
    expect(screen.queryByText(/bacteria/)).toBeNull();
    act(() => void fireEvent.click(screen.getByRole('checkbox', { name: /Dental mode/ })));
    expect(frame().getAttribute('data-dental')).toBe('on');
    expect(document.body.textContent).toContain('bacteria');
    expect(localStorage.getItem('arcade.dental')).toBe('1');
  });

  it('follows the shared preference and toggling mid-run keeps the run', () => {
    saveRun(newRun(5), 20);
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Resume');
    tapField(150, 200);
    act(() => applyDental(true));
    expect(frame().getAttribute('data-dental')).toBe('on');
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => key('p'));
    act(() => applyDental(false));
    expect(frame().getAttribute('data-dental')).toBe('off');
    unmount();
    expect(saved()?.interceptors).toHaveLength(1);
    expect(saved()?.ammo).toEqual([10, 9, 10]);
  });

  it('says it in Hungarian and German', () => {
    applyDental(true, { silent: true });
    applyLang('hu', { silent: true });
    const hu = render(<MissileDefenseGame />);
    expect(document.body.textContent).toContain('baktérium');
    hu.unmount();
    applyLang('de', { silent: true });
    render(<MissileDefenseGame />);
    expect(document.body.textContent).toContain('Bakterien');
  });
});
