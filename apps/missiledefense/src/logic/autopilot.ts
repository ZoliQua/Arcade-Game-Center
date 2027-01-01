import { BURST_GROW_TICKS, GROUND_Y, INTERCEPTOR_SPEED, MIN_AIM_Y, SITE_X } from './constants';
import type { GameState, Missile, SiteIndex } from './types';

export type Shot = { x: number; y: number; site: SiteIndex; /** The missile this shot is meant for. */ id: number };

/** Ticks the burst is aimed ahead of the missile, so the missile flies into the growing ring. */
const LEAD_TICKS = Math.round(BURST_GROW_TICKS / 2);
/** A splitter is caught this far above the line where it splits. */
const SPLIT_MARGIN = 8;

/** Where `m` is after `ticks` ticks (it stops at its target). */
export function missileAt(m: Missile, ticks: number): { x: number; y: number } {
  const dx = m.tx - m.x;
  const dy = m.ty - m.y;
  const d = Math.hypot(dx, dy);
  if (d === 0 || ticks * m.speed >= d) return { x: m.tx, y: m.ty };
  return { x: m.x + (dx / d) * m.speed * ticks, y: m.y + (dy / d) * m.speed * ticks };
}

/** The aim point and site for one missile, or null when nothing can reach it above the aim line. */
function aimAt(state: GameState, m: Missile): { x: number; y: number; site: SiteIndex } | null {
  const usable = ([0, 1, 2] as const).filter((i) => state.sitesAlive[i] && state.ammo[i] > 0);
  if (usable.length === 0) return null;
  let best: { x: number; y: number; site: SiteIndex } | null = null;
  let bestTime = Infinity;
  for (const site of usable) {
    // Fixed-point iteration: the flight time depends on the aim point, which depends on the flight time.
    let flight = Math.hypot(SITE_X[site] - m.x, GROUND_Y - m.y) / INTERCEPTOR_SPEED;
    let p = missileAt(m, flight + LEAD_TICKS);
    for (let k = 0; k < 6; k += 1) {
      p = missileAt(m, flight + LEAD_TICKS);
      flight = Math.hypot(SITE_X[site] - p.x, GROUND_Y - p.y) / INTERCEPTOR_SPEED;
    }
    // Catch a splitter before it divides.
    if (m.splitAt !== null && p.y > m.splitAt - SPLIT_MARGIN && m.y < m.splitAt - SPLIT_MARGIN) {
      const dy = m.ty - m.y;
      const frac = dy === 0 ? 0 : (m.splitAt - SPLIT_MARGIN - m.y) / dy;
      p = { x: m.x + (m.tx - m.x) * frac, y: m.splitAt - SPLIT_MARGIN };
    }
    if (p.y > MIN_AIM_Y) continue;
    if (flight < bestTime) {
      bestTime = flight;
      best = { x: p.x, y: p.y, site };
    }
  }
  return best;
}

/**
 * The next shot of the demo pilot: aim at the lowest threat's predicted position at the interceptor's arrival time,
 * from the site that gets there first. A missile whose id is in `targeted` already has an interceptor on the way and
 * is left alone, so each missile gets at most one shot (the caller records `shot.id`). Pure and deterministic.
 */
export function chooseShot(state: GameState, targeted: ReadonlySet<number> = new Set()): Shot | null {
  if (state.phase !== 'playing') return null;
  const threats = state.missiles.filter((m) => !targeted.has(m.id) && m.y <= MIN_AIM_Y).sort((a, b) => b.y - a.y || a.id - b.id);
  for (const m of threats) {
    const aim = aimAt(state, m);
    if (aim) return { x: aim.x, y: aim.y, site: aim.site, id: m.id };
  }
  return null;
}
