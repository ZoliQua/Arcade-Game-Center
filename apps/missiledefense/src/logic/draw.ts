import type { Palette } from '../components/render';
import { CITY_X, FIELD_H, FIELD_W, GROUND_Y, SITE_X } from './constants';
import type { Burst, GameState, Interceptor, Missile } from './types';

/**
 * Canvas drawing of the field, in logical units (the caller scales the context). Every kind of object has its
 * own shape, so nothing is told apart by colour alone.
 */
export type ShapeKind = 'missile' | 'interceptor' | 'burst' | 'city' | 'rubble' | 'site';
export type Shape =
  | 'diamond'
  | 'bacterium'
  | 'crosshair'
  | 'ring'
  | 'bristle-ring'
  | 'skyline'
  | 'tooth'
  | 'rubble'
  | 'broken-tooth'
  | 'dome';

export const SHAPE_KINDS: readonly ShapeKind[] = ['missile', 'interceptor', 'burst', 'city', 'rubble', 'site'];

const SHAPES: Record<ShapeKind, [plain: Shape, dental: Shape]> = {
  missile: ['diamond', 'bacterium'],
  interceptor: ['crosshair', 'crosshair'],
  burst: ['ring', 'bristle-ring'],
  city: ['skyline', 'tooth'],
  rubble: ['rubble', 'broken-tooth'],
  site: ['dome', 'dome'],
};

/** The shape each kind of object is drawn with; the six are distinct in both modes. */
export function shapeFor(kind: ShapeKind, dental = false): Shape {
  return SHAPES[kind][dental ? 1 : 0];
}

type Ctx = CanvasRenderingContext2D;

/** Half-width of a diamond head, radius of a site dome. */
export const HEAD = 3.5;
export const DOME_R = 13;
/** Skyline: x offset and roof height of each block, relative to the city's centre and the ground. */
export const SKYLINE: readonly [number, number][] = [
  [-12, 8],
  [-8, 8],
  [-8, 15],
  [-3, 15],
  [-3, 11],
  [2, 11],
  [2, 19],
  [7, 19],
  [7, 10],
  [12, 10],
];
/** Rubble: a low, broken outline. */
const RUBBLE: readonly [number, number][] = [
  [-12, 2],
  [-7, 5],
  [-3, 2],
  [2, 6],
  [6, 3],
  [12, 1],
];

function polyline(ctx: Ctx, cx: number, pts: readonly [number, number][]): void {
  ctx.beginPath();
  ctx.moveTo(cx + pts[0][0], GROUND_Y);
  for (const [dx, h] of pts) ctx.lineTo(cx + dx, GROUND_Y - h);
  ctx.lineTo(cx + pts[pts.length - 1][0], GROUND_Y);
  ctx.closePath();
}

/** A city: a filled skyline silhouette; destroyed, a low broken heap drawn as an outline. */
export function drawCity(ctx: Ctx, x: number, standing: boolean, p: Palette): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  if (standing) {
    polyline(ctx, x, SKYLINE);
    ctx.fillStyle = p.city;
    ctx.fill();
    ctx.strokeStyle = p.edge;
    ctx.stroke();
  } else {
    polyline(ctx, x, RUBBLE);
    ctx.strokeStyle = p.dim;
    ctx.stroke();
  }
}

/** A tooth (dental city): a white crown with two bumps on top and two feet, outlined. */
export function drawTooth(ctx: Ctx, x: number, standing: boolean, p: Palette): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  const g = GROUND_Y;
  ctx.beginPath();
  if (standing) {
    ctx.moveTo(x - 10, g);
    ctx.lineTo(x - 11, g - 9);
    ctx.quadraticCurveTo(x - 11, g - 19, x - 5, g - 19);
    ctx.quadraticCurveTo(x, g - 19, x, g - 15);
    ctx.quadraticCurveTo(x, g - 19, x + 5, g - 19);
    ctx.quadraticCurveTo(x + 11, g - 19, x + 11, g - 9);
    ctx.lineTo(x + 10, g);
    ctx.lineTo(x + 4, g);
    ctx.quadraticCurveTo(x, g - 8, x - 4, g);
    ctx.closePath();
    ctx.fillStyle = p.city;
    ctx.fill();
    ctx.strokeStyle = p.edge;
    ctx.stroke();
  } else {
    // A broken tooth: a low jagged stump with a crack.
    ctx.moveTo(x - 10, g);
    ctx.lineTo(x - 10, g - 6);
    ctx.lineTo(x - 6, g - 3);
    ctx.lineTo(x - 3, g - 9);
    ctx.lineTo(x + 1, g - 4);
    ctx.lineTo(x + 5, g - 7);
    ctx.lineTo(x + 10, g - 2);
    ctx.lineTo(x + 10, g);
    ctx.closePath();
    ctx.strokeStyle = p.dim;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 3, g - 9);
    ctx.lineTo(x - 1, g - 5);
    ctx.lineTo(x - 3, g - 2);
    ctx.stroke();
  }
}

/** A launch site: a dome with its interceptors left as a number; a dead site is a flattened dome showing 0. */
export function drawSite(ctx: Ctx, x: number, ammo: number, alive: boolean, p: Palette): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (alive) ctx.arc(x, GROUND_Y, DOME_R, Math.PI, 0);
  else ctx.ellipse(x, GROUND_Y, DOME_R + 2, 4, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = alive ? p.site : p.dim;
  ctx.fill();
  ctx.strokeStyle = p.text;
  ctx.stroke();
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = alive ? 'alphabetic' : 'top';
  ctx.fillStyle = alive ? p.bg : p.text;
  ctx.fillText(String(alive ? ammo : 0), x, alive ? GROUND_Y - 3 : GROUND_Y + 4);
}

/** An enemy missile: a thin solid trail from where it entered and a filled diamond head. */
export function drawMissile(ctx: Ctx, m: Missile, p: Palette): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = p.missile;
  ctx.beginPath();
  ctx.moveTo(m.x0, m.y0);
  ctx.lineTo(m.x, m.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.x, m.y - HEAD);
  ctx.lineTo(m.x + HEAD, m.y);
  ctx.lineTo(m.x, m.y + HEAD);
  ctx.lineTo(m.x - HEAD, m.y);
  ctx.lineTo(m.x, m.y - HEAD);
  ctx.closePath();
  ctx.fillStyle = p.missile;
  ctx.fill();
}

/** Short legs (cilia) of a bacterium, in degrees around its body. */
export const LEG_ANGLES = [0, 60, 120, 180, 240, 300];
export const BLOB_R = 3.6;

/** A bacterium (dental missile): the same solid trail, a filled round blob with six short legs. */
export function drawBacterium(ctx: Ctx, m: Missile, p: Palette): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = p.missile;
  ctx.beginPath();
  ctx.moveTo(m.x0, m.y0);
  ctx.lineTo(m.x, m.y);
  ctx.stroke();
  ctx.beginPath();
  for (const deg of LEG_ANGLES) {
    const a = (deg * Math.PI) / 180;
    ctx.moveTo(m.x + Math.cos(a) * BLOB_R, m.y + Math.sin(a) * BLOB_R);
    ctx.lineTo(m.x + Math.cos(a) * (BLOB_R + 3), m.y + Math.sin(a) * (BLOB_R + 3));
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m.x, m.y, BLOB_R, 0, Math.PI * 2);
  ctx.fillStyle = p.missile;
  ctx.fill();
}

/** A cross-hair: a circle with four ticks through it. */
export function drawCrosshair(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r - 3, y);
  ctx.lineTo(x - r + 2, y);
  ctx.moveTo(x + r - 2, y);
  ctx.lineTo(x + r + 3, y);
  ctx.moveTo(x, y - r - 3);
  ctx.lineTo(x, y - r + 2);
  ctx.moveTo(x, y + r - 2);
  ctx.lineTo(x, y + r + 3);
  ctx.stroke();
}

/** An interceptor: a dashed trail from its site and a cross-hair on the point it will burst at. */
export function drawInterceptor(ctx: Ctx, i: Interceptor, p: Palette): void {
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = p.interceptor;
  ctx.beginPath();
  ctx.moveTo(SITE_X[i.site], GROUND_Y - DOME_R);
  ctx.lineTo(i.x, i.y);
  ctx.stroke();
  drawCrosshair(ctx, i.tx, i.ty, 4, p.interceptor);
}

/** Bristles of a toothbrush burst: how many, and how long they stick out. */
export const BRISTLES = 16;
export const BRISTLE_LEN = 4;

/** A toothbrush burst (dental): the same outlined ring with short bristles pointing outwards all round. */
export function drawBristleBurst(ctx: Ctx, b: Burst, p: Palette): void {
  if (b.r <= 0) return;
  drawBurst(ctx, b, p);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < BRISTLES; i += 1) {
    const a = (i / BRISTLES) * Math.PI * 2;
    ctx.moveTo(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r);
    ctx.lineTo(b.x + Math.cos(a) * (b.r + BRISTLE_LEN), b.y + Math.sin(a) * (b.r + BRISTLE_LEN));
  }
  ctx.stroke();
}

/** A burst: an outlined ring (the blast that destroys missiles inside it). */
export function drawBurst(ctx: Ctx, b: Burst, p: Palette): void {
  if (b.r <= 0) return;
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.burst;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.stroke();
}

export type DrawOptions = {
  /** The keyboard cross-hair, once the keyboard has been used; null hides it. */
  crosshair: { x: number; y: number } | null;
  /** Bacteria, teeth, broken teeth and toothbrush bursts instead of missiles, skylines, rubble and plain rings. */
  dental?: boolean;
};

/** The whole field: sky, ground, cities, sites, missiles, interceptors, bursts and the keyboard cross-hair. */
export function drawField(ctx: Ctx, s: GameState, p: Palette, opts: DrawOptions): void {
  const dental = opts.dental === true;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Ground: a solid band with a line on top.
  ctx.fillStyle = p.ground;
  ctx.fillRect(0, GROUND_Y, FIELD_W, FIELD_H - GROUND_Y);
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = p.dim;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(FIELD_W, GROUND_Y);
  ctx.stroke();

  CITY_X.forEach((x, i) => (dental ? drawTooth(ctx, x, s.cities[i], p) : drawCity(ctx, x, s.cities[i], p)));
  SITE_X.forEach((x, i) => drawSite(ctx, x, s.ammo[i], s.sitesAlive[i], p));
  for (const m of s.missiles) (dental ? drawBacterium : drawMissile)(ctx, m, p);
  for (const i of s.interceptors) drawInterceptor(ctx, i, p);
  for (const b of s.bursts) (dental ? drawBristleBurst : drawBurst)(ctx, b, p);
  if (opts.crosshair) drawCrosshair(ctx, opts.crosshair.x, opts.crosshair.y, 7, p.text);
}
