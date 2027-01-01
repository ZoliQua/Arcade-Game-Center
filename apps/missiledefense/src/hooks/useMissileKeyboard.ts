import { useEffect, type MutableRefObject } from 'react';
import { ARCADE_KEYS, isKey, shouldIgnoreKey } from '../arcade';
import type { SiteIndex } from '../logic/types';

/** Cross-hair step per arrow press (a held key repeats through the browser's keydown repeat). */
export const AIM_STEP = 6;

export type MissileKeyApi = {
  /** A "Start over?" card is up: Enter confirms, Escape cancels, nothing else answers. */
  pending: boolean;
  /** A wave is being played (not paused, no card, no confirm): aim and fire keys work. */
  playing: boolean;
  /** Full screen is on: Escape then belongs to the browser while no wave is played. */
  fullscreen: boolean;
  confirmPending: () => void;
  cancelPending: () => void;
  aim: (dx: number, dy: number) => void;
  /** Fire at the cross-hair from `site`, or from the nearest site with ammo. */
  fire: (site?: SiteIndex) => void;
  /** Space / Enter when not playing: start, resume or play again. */
  primary: () => void;
  togglePause: () => void;
  requestNew: () => void;
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-AIM_STEP, 0],
  ArrowRight: [AIM_STEP, 0],
  ArrowUp: [0, -AIM_STEP],
  ArrowDown: [0, AIM_STEP],
};

const SITE_KEYS: Record<string, SiteIndex> = { a: 0, s: 1, d: 2, A: 0, S: 1, D: 2, '1': 0, '2': 1, '3': 2 };

/** Elements that answer Space / Enter themselves; the global hotkeys leave them alone. A disabled button answers nothing. */
function handlesActivationKeys(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return (el.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled) || el.tagName === 'SUMMARY' || (el.tagName === 'A' && el.hasAttribute('href'));
}

/**
 * Whether Space / Enter belong to the focused control rather than to the game. While an overlay card is shown,
 * a control outside it that took focus from a pointer press (`clickFocused`) gives the keys up to the card, so
 * the card's shortcut works and the key does not re-click that control. A control reached with the keyboard, or
 * one inside the card, keeps them. (`:focus-visible` cannot tell: Chrome turns it on with the key press itself.)
 */
export function keyStaysOnControl(target: EventTarget | null, overlayUp: boolean, clickFocused: EventTarget | null): boolean {
  if (!handlesActivationKeys(target)) return false;
  if (!overlayUp) return true;
  const el = target as HTMLElement;
  if (el.closest('.arc-overlay')) return true;
  if (el.closest('.arc-game__board')) return false;
  return target !== clickFocused;
}

/** Drops a click-focused control's focus, so the key's release cannot activate it as well (keyboard focus stays). */
function releaseFocus(target: EventTarget | null, clickFocused: EventTarget | null): void {
  if (target === clickFocused && handlesActivationKeys(target)) (target as HTMLElement).blur();
}

/**
 * The game's keys, attached once: arrows aim, A/S/D or 1/2/3 fire from a site, Space fires from the nearest
 * (or starts / resumes / plays again), P or Esc pause, R asks to start over. Every key goes through
 * `shouldIgnoreKey` first.
 */
export function useMissileKeyboard(api: MutableRefObject<MissileKeyApi>, overlayUp: MutableRefObject<boolean>): void {
  useEffect(() => {
    // The element a pointer press focused; a key press or keyboard focus clears it.
    const src: { pressing: boolean; clickFocused: EventTarget | null } = { pressing: false, clickFocused: null };
    const onPointerDown = (e: PointerEvent) => {
      src.pressing = true;
      // A press on the control that already has focus fires no focusin: it is click-focused from now on.
      const active = document.activeElement;
      if (active && active !== document.body && e.target instanceof Node && active.contains(e.target)) src.clickFocused = active;
    };
    const onFocusIn = (e: FocusEvent) => {
      src.clickFocused = src.pressing ? e.target : null;
      src.pressing = false;
    };
    const onKey = (e: KeyboardEvent) => {
      src.pressing = false;
      if (shouldIgnoreKey(e)) return;
      const a = api.current;
      if (a.pending) {
        if (e.key === 'Enter' && keyStaysOnControl(e.target, true, src.clickFocused)) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          releaseFocus(e.target, src.clickFocused);
          a.confirmPending();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          a.cancelPending();
        }
        return;
      }
      const arrow = ARROWS[e.key];
      if (arrow) {
        if (!a.playing) return;
        e.preventDefault();
        a.aim(arrow[0], arrow[1]);
        return;
      }
      const site = SITE_KEYS[e.key];
      if (site !== undefined) {
        if (!a.playing || e.repeat) return;
        e.preventDefault();
        a.fire(site);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, overlayUp.current, src.clickFocused)) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        if (a.playing) {
          if (e.key === ' ' && !e.repeat) a.fire();
        } else a.primary();
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        if (e.key === 'Escape' && a.fullscreen && !a.playing) return;
        e.preventDefault();
        a.togglePause();
      } else if (isKey(e, ARCADE_KEYS.restart)) {
        e.preventDefault();
        a.requestNew();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [api, overlayUp]);
}
