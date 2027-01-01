import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MIN_AIM_Y } from './logic/constants';
import { finishWave } from './logic/waves';
import { MissileDefenseGame, WAVE_CARD_MS, STATUS_MS } from './MissileDefenseGame';
import { installGameEnv, key, lastCityFixture, noAmmoFixture, cardClick, restoreGameEnv, saved, saveRun, tapField } from './test/gameEnv';
import { newRun } from './logic/waves';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  installGameEnv();
});
afterEach(() => restoreGameEnv());

const click = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const live = () => screen.getByTestId('md-live');

describe('<MissileDefenseGame />', () => {
  it('shows the start card, starts with Space and pauses with P', () => {
    const onStatusChange = vi.fn();
    render(<MissileDefenseGame onStatusChange={onStatusChange} />);
    expect(screen.getByRole('dialog', { name: 'Missile Defence' })).toBeTruthy();
    act(() => key(' '));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onStatusChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'running' }));
    act(() => key('p'));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
  });

  it('a tap on the field launches an interceptor towards that point', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    tapField(150, 200);
    unmount();
    const s = saved();
    expect(s?.interceptors).toHaveLength(1);
    expect(s?.interceptors[0]).toMatchObject({ tx: 150, ty: 200, site: 1 });
    expect(s?.ammo).toEqual([10, 9, 10]);
  });

  it('maps the pointer through the CSS scaling of the canvas', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    tapField(30, 40); // drawn at 60, 80 CSS px on the 2× canvas
    unmount();
    expect(saved()?.interceptors[0]).toMatchObject({ tx: 30, ty: 40, site: 0 });
  });

  it('A fires from the left site at the keyboard cross-hair; arrows move it 6 units', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    act(() => key('ArrowRight'));
    act(() => key('ArrowUp', { repeat: true }));
    act(() => key('a'));
    act(() => key('3'));
    unmount();
    const s = saved();
    expect(s?.interceptors.map((i) => i.site)).toEqual([0, 2]);
    expect(s?.interceptors[0]).toMatchObject({ tx: 166, ty: 194 });
    expect(s?.ammo).toEqual([9, 10, 9]);
  });

  it('Space fires from the nearest site while playing', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    for (let i = 0; i < 20; i += 1) act(() => key('ArrowLeft', { repeat: i > 0 }));
    act(() => key(' '));
    unmount();
    expect(saved()?.interceptors[0]).toMatchObject({ site: 0, tx: 40 });
  });

  it('a tap with no ammo shows "No ammo" for a moment, announced politely', () => {
    saveRun(noAmmoFixture());
    render(<MissileDefenseGame />);
    cardClick('Resume');
    tapField(150, 150);
    expect(live().textContent).toBe('No ammo');
    expect(live().getAttribute('aria-live')).toBe('polite');
    wait(STATUS_MS + 50);
    expect(live().textContent).toBe('');
  });

  it('a tap below the aim line with no ammo left says "No ammo", not "Too low"', () => {
    saveRun(noAmmoFixture());
    render(<MissileDefenseGame />);
    cardClick('Resume');
    tapField(150, MIN_AIM_Y + 10);
    expect(live().textContent).toBe('No ammo');
  });

  it('a tap below the aim line says "Too low"', () => {
    render(<MissileDefenseGame />);
    cardClick('Start');
    tapField(150, MIN_AIM_Y + 10);
    expect(live().textContent).toBe('Too low');
  });

  it('hiding the tab pauses the run and no steps run until it resumes', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    wait(500);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    wait(1500);
    const pausedTick = saved()?.tick;
    expect(pausedTick).toBeGreaterThan(0);
    wait(3000);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    unmount();
    expect(saved()?.tick).toBe(pausedTick);
  });

  it('losing window focus pauses too', () => {
    render(<MissileDefenseGame />);
    cardClick('Start');
    act(() => void window.dispatchEvent(new Event('blur')));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
  });

  it('opening the rules pauses the run', () => {
    render(<MissileDefenseGame />);
    cardClick('Start');
    click('Rules');
    expect(screen.getByRole('dialog', { name: /rules/ })).toBeTruthy();
    expect(screen.getAllByRole('dialog').some((d) => d.getAttribute('aria-label') === 'Paused')).toBe(true);
  });

  it('a restored run starts paused on the welcome card', () => {
    saveRun({ ...newRun(4), tick: 400, score: 300 });
    const { unmount } = render(<MissileDefenseGame />);
    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy();
    wait(2000);
    unmount();
    expect(saved()?.tick).toBe(400);
  });

  it('game over reports the score once', () => {
    saveRun(lastCityFixture(1250));
    const onGameOver = vi.fn();
    render(<MissileDefenseGame onGameOver={onGameOver} />);
    cardClick('Resume');
    wait(500);
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeTruthy();
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(1250);
    wait(3000);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(saved()).toBeUndefined();
  });

  it('a cleared wave shows its bonus card, then the next wave starts', () => {
    const s = { ...newRun(5), spawnQueue: [], missiles: [], phase: 'wave-clear' as const, score: 500 };
    // A wave that cleared on the last tick before the save: the bonus is not yet banked.
    saveRun(s);
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Resume');
    const banked = finishWave(s).score; // 500 + (6 × 100 + 30 × 5) × 1
    expect(banked).toBe(1250);
    expect(screen.getByTestId('md-wave-card').textContent).toContain('Wave 1 cleared');
    expect(screen.getByTestId('md-wave-card').textContent).toContain('750');
    wait(WAVE_CARD_MS + 50);
    expect(screen.queryByTestId('md-wave-card')).toBeNull();
    unmount();
    expect(saved()?.wave).toBe(2);
    expect(saved()?.score).toBe(banked);
  });

  it('a restored, already banked wave-clear continues without banking again', () => {
    const banked = finishWave({ ...newRun(5), spawnQueue: [], missiles: [], phase: 'wave-clear' as const, score: 500 });
    saveRun(banked);
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Resume');
    wait(WAVE_CARD_MS + 50);
    unmount();
    expect(saved()?.wave).toBe(2);
    expect(saved()?.score).toBe(banked.score);
  });

  it('the stat strip shows score, wave, cities and ammo', () => {
    render(<MissileDefenseGame />);
    const strip = document.querySelector('.arc-stats')!;
    for (const label of ['Score', 'Wave', 'Cities', 'Ammo']) expect(strip.textContent).toContain(label);
    expect(strip.textContent).toContain('30');
  });
});
