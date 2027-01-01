import { act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { saveSession } from '../arcade';
import type { Dice } from '../logic/dice';
import { newPlayState, type Mode, type PlayState } from '../logic/play';
import { SESSION_SCHEMA, toSession } from '../logic/session';
import { ROWS, type RowId, type Sheet } from '../logic/sheet';

export const key = (k: string) => fireEvent.keyDown(window, { key: k });

/** The button of die `i` (0–4). */
export const die = (container: HTMLElement, i: number): HTMLElement => {
  const el = container.querySelector<HTMLElement>(`[data-die="${i}"]`);
  if (!el) throw new Error(`no die ${i}`);
  return el;
};

export const faces = (container: HTMLElement): number[] =>
  [0, 1, 2, 3, 4].map((i) => Number(die(container, i).dataset.face));

/** The "+N" button of an empty row on the human's column, or null. */
export const pickButton = (container: HTMLElement, row: RowId): HTMLElement | null =>
  container.querySelector<HTMLElement>(`[data-pick="${row}"]`);

/** The text of a row's cell: `human` or `ai`. */
export const cell = (container: HTMLElement, row: string, col: 'human' | 'ai' = 'human'): string =>
  container.querySelector(`[data-row="${row}"] [data-col="${col}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

/** Writes a saved game (as if the page had been closed mid-game). */
export function saveGame(state: PlayState, seconds = 30): void {
  saveSession('dicepoker', { schema: SESSION_SCHEMA, data: toSession(state, seconds), seconds, score: 0 });
}

/** Every row but `except`, written with a reachable score of 0 (chance gets 5, its minimum). */
export function filledBut(except: RowId[] = []): Sheet {
  const out: Sheet = {};
  for (const r of ROWS) if (!except.includes(r)) out[r] = r === 'chance' ? 5 : 0;
  return out;
}

/** A position with the given dice already rolled on the human's turn. */
export function rolled(dice: Dice, opts: { mode?: Mode; rollsLeft?: 0 | 1 | 2; held?: boolean[]; human?: Sheet; ai?: Sheet; seed?: number } = {}): PlayState {
  const base = newPlayState(opts.mode ?? 'solo', opts.seed ?? 77);
  return {
    ...base,
    dice,
    rollsLeft: opts.rollsLeft ?? 2,
    held: opts.held ?? [false, false, false, false, false],
    sheets: { human: opts.human ?? {}, ai: opts.ai ?? {} },
  };
}

/** AI steps run one per timer: each act() flushes the next step's effect. */
export const aiSteps = (n: number, ms: number) => {
  for (let i = 0; i < n; i++) act(() => void vi.advanceTimersByTime(ms));
};
