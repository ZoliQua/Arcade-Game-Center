import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang, formatNumber } from './arcade';
import { AMMO_BONUS, BONUS_CITY_SCORE, CITY_BONUS, MAX_SCORE, SPLITTER_POINTS, WAVE_AMMO } from './logic/constants';
import { missilePoints, multiplier, waveBonus } from './logic/scoring';
import { newRun, waveSpec } from './logic/waves';
import { MissileDefenseGame } from './MissileDefenseGame';
import { DIAGRAM } from './rules';
import { BRISTLES, LEG_ANGLES } from './logic/draw';
import { cardClick, installGameEnv, key, restoreGameEnv, saved, saveRun, tapField } from './test/gameEnv';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  setCoarsePointer(false);
  installGameEnv();
});
afterEach(() => {
  applyDental(false, { silent: true });
  restoreGameEnv();
});

const open = (name: RegExp = /Rules/) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const dialog = () => screen.getByRole('dialog', { name: /rules|szabályok|Regeln/ });
const headings = () =>
  within(dialog())
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);
const text = () => dialog().textContent ?? '';
const diagram = () => within(dialog()).getByRole('img');
const part = (name: string) => diagram().querySelectorAll(`[data-part="${name}"]`);

describe('Missile defence rules dialog', () => {
  it('opens with its button, pauses a running wave and leaves it paused when closed', () => {
    const onStatusChange = vi.fn();
    render(<MissileDefenseGame onStatusChange={onStatusChange} />);
    cardClick('Start');
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    open();
    expect(screen.getByRole('dialog', { name: 'Missile Defence — rules' })).toBeTruthy();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'paused' }));
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
  });

  it('has no hotkey of its own: R starts over, it does not open the rules', () => {
    render(<MissileDefenseGame />);
    expect(screen.getByRole('button', { name: /Rules/ }).getAttribute('aria-keyshortcuts')).toBeNull();
    cardClick('Start');
    act(() => key('r'));
    expect(screen.queryByRole('dialog', { name: /rules/ })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
  });

  it('lists goal, play, rules, scoring and dental; the mobile section only on touch', () => {
    const { unmount } = render(<MissileDefenseGame />);
    open();
    expect(headings()).toEqual(['Goal', 'How to play', 'Rules', 'Scoring', 'Dental mode']);
    expect(text()).toContain('Click a point in the sky');
    expect(text()).toContain('Space from the nearest');
    unmount();
    setCoarsePointer(true);
    render(<MissileDefenseGame />);
    open();
    expect(headings()).toEqual(['Goal', 'How to play', 'Rules', 'Scoring', 'Dental mode', 'On mobile']);
    expect(text()).toContain('Tap a point in the sky');
    expect(text()).toContain('A touch fires 12 units above your finger');
  });

  it('prints the wave and scoring numbers from the real helpers', () => {
    render(<MissileDefenseGame />);
    open();
    const t = text();
    const n = (v: number) => formatNumber(v, 'en');
    expect([missilePoints(1, false), SPLITTER_POINTS, multiplier(1000), CITY_BONUS, AMMO_BONUS, BONUS_CITY_SCORE, MAX_SCORE]).toEqual([25, 50, 6, 100, 5, 10000, 999999]);
    expect(t).toContain(`A missile is worth ${n(25)} points, a splitting one ${n(50)}, times the wave multiplier.`);
    expect(t).toContain('×1 in waves 1 and 2, then goes up by 1 every two waves, at most ×6');
    expect(t).toContain(`${n(100)} points per standing city and ${n(5)} per unused interceptor, times the multiplier`);
    expect(t).toContain(`Every ${n(10000)} points a destroyed city is rebuilt, the leftmost first.`);
    expect(t).toContain(`at most ${n(999999)} points`);
    expect(t).toContain(`A wave sends ${waveSpec(1).count} missiles, ${waveSpec(2).count - waveSpec(1).count} more each wave up to ${waveSpec(99).count}`);
    expect(t).toContain(`${WAVE_AMMO} interceptors per site`);
    // The same rule as the engine: a cleared wave with all cities and full ammo in wave 3 (×2).
    const s = { ...newRun(1), wave: 3, phase: 'wave-clear' as const };
    expect(waveBonus(s)).toBe((6 * CITY_BONUS + 3 * WAVE_AMMO * AMMO_BONUS) * 2);
  });

  it('has a described diagram: a missile with its trail, an interceptor with a dashed trail and target, a burst catching the missile', () => {
    render(<MissileDefenseGame />);
    open();
    const img = diagram();
    expect(img.getAttribute('aria-label')).toContain('A missile falls');
    expect(img.getAttribute('aria-label')).toContain('+25 points');
    expect(part('missile-trail')).toHaveLength(1);
    expect(part('missile-head')[0]?.getAttribute('data-shape')).toBe('diamond');
    expect(part('interceptor-trail')[0]?.getAttribute('stroke-dasharray')).toBeTruthy();
    expect(part('missile-trail')[0]?.getAttribute('stroke-dasharray')).toBeNull();
    expect(part('target')).toHaveLength(1);
    expect(part('burst')[0]?.getAttribute('data-shape')).toBe('ring');
    expect(part('burst')[0]?.getAttribute('fill')).toBe('none');
    expect(part('city')).toHaveLength(1);
    expect(part('site')).toHaveLength(1);
    expect(part('points')[0]?.getAttribute('data-score')).toBe(String(missilePoints(1, false)));
    expect(img.textContent).toContain('+25');
    for (const label of ['Missile', 'Interceptor', 'Burst']) expect(img.textContent).toContain(label);
  });

  it('draws what the engine does: the head is inside the burst ring, the target is where the interceptor is heading', () => {
    render(<MissileDefenseGame />);
    open();
    const { trail, burst, interceptor, target, site } = DIAGRAM;
    expect(Math.hypot(trail.x - burst.x, trail.y - burst.y)).toBeLessThan(burst.r);
    const head = part('missile-head')[0]!;
    expect(head.getAttribute('d')).toContain(`M${trail.x} `);
    // The interceptor is on the straight line from its site towards the target marker side (rising, leftwards).
    expect(interceptor.x).toBeLessThan(site.x);
    expect(interceptor.y).toBeLessThan(128);
    expect(target.y).toBeLessThan(interceptor.y);
    expect(target.x).toBeLessThan(interceptor.x);
  });

  it('follows dental mode: bacterium, tooth and bristles, with the dental caption', () => {
    applyDental(true, { silent: true });
    render(<MissileDefenseGame />);
    open();
    const img = diagram();
    expect(img.getAttribute('aria-label')).toContain('A bacterium falls');
    expect(part('missile-head')[0]?.getAttribute('data-shape')).toBe('bacterium');
    expect(img.querySelectorAll('[data-leg]')).toHaveLength(LEG_ANGLES.length);
    expect(part('burst')[0]?.getAttribute('data-shape')).toBe('bristle-ring');
    expect(img.querySelectorAll('[data-bristle]')).toHaveLength(BRISTLES);
    expect(part('city')[0]?.getAttribute('d')).toContain('Q');
    expect(img.textContent).toContain('Bacterium');
    expect(text()).toContain('Aim where the bacterium will be');
  });

  it('is in Hungarian and German with the same numbers', () => {
    const { unmount } = render(<MissileDefenseGame />);
    open();
    act(() => applyLang('hu'));
    expect(screen.getByRole('dialog', { name: 'Rakétavédelem — szabályok' })).toBeTruthy();
    expect(headings()).toEqual(['Cél', 'Így játssz', 'Szabályok', 'Pontozás', 'Fogas mód']);
    expect(text()).toContain(`Egy rakéta ${formatNumber(25, 'hu')} pont, egy hasadó ${formatNumber(50, 'hu')}`);
    expect(text()).toContain(`Minden ${formatNumber(10000, 'hu')} pont`);
    expect(diagram().textContent).toContain('Rakéta');
    unmount();
    applyLang('de', { silent: true });
    render(<MissileDefenseGame />);
    open(/Regeln/);
    expect(screen.getByRole('dialog', { name: 'Raketenabwehr — Regeln' })).toBeTruthy();
    expect(headings()).toEqual(['Ziel', 'So spielst du', 'Regeln', 'Punktewertung', 'Zahnmodus']);
    expect(text()).toContain(`Eine Rakete bringt ${formatNumber(25, 'de')} Punkte, eine sich teilende ${formatNumber(50, 'de')}`);
    expect(diagram().textContent).toContain('Abfangrakete');
  });

  it('keeps the run when the language changes inside the rules', () => {
    saveRun(newRun(5), 20);
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Resume');
    tapField(150, 200);
    open();
    act(() => applyLang('de'));
    expect(screen.getByRole('heading', { level: 2, name: 'Raketenabwehr — Regeln' })).toBeTruthy();
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Schließen' })));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    unmount();
    expect(saved()?.interceptors).toHaveLength(1);
    expect(saved()?.ammo).toEqual([10, 9, 10]);
  });
});
