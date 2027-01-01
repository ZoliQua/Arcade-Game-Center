import { act, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { loadSession, saveSession } from '../arcade';
import { GROUND_Y } from '../logic/constants';
import { toSaved, type SavedGame } from '../logic/persist';
import type { GameState } from '../logic/types';
import { newRun } from '../logic/waves';
import { SESSION_SCHEMA } from '../session';
// Side effect: a PointerEvent for jsdom, so presses keep their coordinates.
import './touchEnv';

export type Call = { name: string; args: unknown[] };

/**
 * A stand-in 2D context: jsdom has no canvas. Every method is a recording no-op, every property can be set,
 * so the drawing code runs unchanged and a test can read back what was drawn.
 */
export function mockContext(): CanvasRenderingContext2D & { calls: Call[] } {
  const calls: Call[] = [];
  const props: Record<string | symbol, unknown> = { calls, lineWidth: 1, fillStyle: '', strokeStyle: '', font: '' };
  return new Proxy(props, {
    get(target, prop) {
      if (prop in target) return target[prop];
      const fn = (...args: unknown[]) => {
        calls.push({ name: String(prop), args });
        return prop === 'measureText' ? { width: 10 } : undefined;
      };
      target[prop] = fn;
      return fn;
    },
    set(target, prop, value) {
      target[prop] = value;
      calls.push({ name: `set:${String(prop)}`, args: [value] });
      return true;
    },
  }) as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

/** The canvas is laid out at this CSS size in tests (twice the logical field). */
export const CSS_W = 640;
export const CSS_H = 800;

/** Fake canvas, layout and timers (including requestAnimationFrame) for component tests. */
export function installGameEnv(): void {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  const ctx = mockContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, top: 0, right: CSS_W, bottom: CSS_H, width: CSS_W, height: CSS_H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
  );
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
}

export function restoreGameEnv(): void {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
}

export const key = (k: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key: k, ...init });

export const field = (): HTMLCanvasElement => {
  const el = document.querySelector<HTMLCanvasElement>('[data-testid="md-field"]');
  if (!el) throw new Error('no field');
  return el;
};

/** A press on the field at logical (x, y) — the canvas is shown at twice the logical size. */
export const tapField = (x: number, y: number, pointerType = 'mouse') =>
  act(() => void fireEvent.pointerDown(field(), { clientX: x * 2, clientY: y * 2, pointerType, pointerId: 1, button: 0 }));

export const saved = (): SavedGame | undefined => loadSession<SavedGame>('missiledefense', SESSION_SCHEMA)?.data;

/** Writes a run as if the page had been closed mid-game. */
export function saveRun(state: GameState, seconds = 20): void {
  saveSession('missiledefense', { schema: SESSION_SCHEMA, data: toSaved(state), seconds, score: state.score });
}

/** Wave 1 with one city left and a missile a few ticks above it: the run ends almost at once. */
export function lastCityFixture(score = 1250): GameState {
  const s = newRun(7);
  return {
    ...s,
    score,
    cities: [true, false, false, false, false, false],
    spawnQueue: [],
    missiles: [{ id: 900, x0: 58, y0: 0, x: 58, y: GROUND_Y - 2, tx: 58, ty: GROUND_Y, speed: 1, splitAt: null }],
  };
}

/** Wave 1 with every interceptor spent and missiles still to come. */
export function noAmmoFixture(): GameState {
  return { ...newRun(9), ammo: [0, 0, 0] };
}

/** Clicks an action of the overlay card (the sidebar repeats some of its labels). */
export const cardClick = (name: string | RegExp) =>
  act(() => void fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name}`) : name })));

/** The sidebar's Start / Pause / Resume / Play again button. */
export const sidebarPrimary = (): HTMLButtonElement => screen.getByTestId('md-primary');
