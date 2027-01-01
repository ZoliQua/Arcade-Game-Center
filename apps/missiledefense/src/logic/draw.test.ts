import { describe, expect, it } from 'vitest';
import { FALLBACK_PALETTE } from '../components/render';
import { mockContext, type Call } from '../test/gameEnv';
import { CITY_X, GROUND_Y, SITE_X } from './constants';
import { drawBurst, drawCity, drawField, drawInterceptor, drawMissile, drawSite, shapeFor, SHAPE_KINDS } from './draw';
import { newRun } from './waves';

const P = FALLBACK_PALETTE;
const names = (calls: Call[]) => calls.map((c) => c.name);
const texts = (calls: Call[]) => calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
const dashes = (calls: Call[]) => calls.filter((c) => c.name === 'setLineDash').map((c) => (c.args[0] as number[]).length);

describe('shapes', () => {
  it('shapeFor gives six distinct shapes', () => {
    const shapes = SHAPE_KINDS.map((k) => shapeFor(k));
    expect(shapes).toEqual(['diamond', 'crosshair', 'ring', 'skyline', 'rubble', 'dome']);
    expect(new Set(shapes).size).toBe(6);
  });

  it('a missile is a solid trail with a filled diamond head', () => {
    const ctx = mockContext();
    drawMissile(ctx, { id: 1, x0: 100, y0: 0, x: 120, y: 80, tx: 160, ty: GROUND_Y, speed: 1, splitAt: null }, P);
    expect(dashes(ctx.calls)).toContain(0); // solid
    expect(names(ctx.calls)).toContain('fill');
    // Four corners of the diamond around the head.
    const pts = ctx.calls.filter((c) => c.name === 'lineTo').map((c) => c.args);
    expect(pts.length).toBeGreaterThanOrEqual(4);
  });

  it('an interceptor is a dashed trail with a cross-hair at its target', () => {
    const ctx = mockContext();
    drawInterceptor(ctx, { id: 2, site: 1, x: 160, y: 300, tx: 200, ty: 120 }, P);
    expect(dashes(ctx.calls).some((n) => n > 0)).toBe(true);
    // The cross-hair: a circle plus two strokes through the target.
    expect(ctx.calls.some((c) => c.name === 'arc' && c.args[0] === 200 && c.args[1] === 120)).toBe(true);
  });

  it('a burst is an outlined ring', () => {
    const ctx = mockContext();
    drawBurst(ctx, { x: 50, y: 60, r: 12, age: 10 }, P);
    expect(ctx.calls.some((c) => c.name === 'arc' && c.args[2] === 12)).toBe(true);
    expect(names(ctx.calls)).toContain('stroke');
  });

  it('a city and its rubble draw different outlines', () => {
    const a = mockContext();
    const b = mockContext();
    drawCity(a, CITY_X[0], true, P);
    drawCity(b, CITY_X[0], false, P);
    const pa = a.calls.filter((c) => c.name === 'lineTo').length;
    const pb = b.calls.filter((c) => c.name === 'lineTo').length;
    expect(pa).toBeGreaterThan(0);
    expect(pb).toBeGreaterThan(0);
    expect(pa).not.toBe(pb);
  });

  it('a site shows its ammo as a number; a dead site is a flattened dome with 0', () => {
    const live = mockContext();
    drawSite(live, SITE_X[1], 7, true, P);
    expect(texts(live.calls)).toEqual(['7']);
    expect(live.calls.some((c) => c.name === 'arc')).toBe(true);
    const dead = mockContext();
    drawSite(dead, SITE_X[1], 0, false, P);
    expect(texts(dead.calls)).toEqual(['0']);
    expect(dead.calls.some((c) => c.name === 'ellipse')).toBe(true);
    expect(dead.calls.some((c) => c.name === 'arc')).toBe(false);
  });

  it('the field draws the ammo of every site and the keyboard cross-hair only when asked', () => {
    const s = { ...newRun(3), ammo: [3, 10, 0] as [number, number, number] };
    const plain = mockContext();
    drawField(plain, s, P, { crosshair: null });
    expect(texts(plain.calls)).toEqual(['3', '10', '0']);
    const aimed = mockContext();
    drawField(aimed, s, P, { crosshair: { x: 40, y: 50 } });
    expect(aimed.calls.length).toBeGreaterThan(plain.calls.length);
    expect(aimed.calls.some((c) => c.name === 'arc' && c.args[0] === 40 && c.args[1] === 50)).toBe(true);
  });
});
