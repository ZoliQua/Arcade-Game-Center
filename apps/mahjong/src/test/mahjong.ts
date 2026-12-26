import { fireEvent } from '@testing-library/react';
import { saveSession } from '../arcade';
import { findSolution } from '../logic/deal';
import type { LayoutId } from '../logic/layouts';
import { newPlay, remaining, select, type PlayState } from '../logic/play';
import { SESSION_SCHEMA, toSession } from '../logic/session';

export const key = (k: string) => fireEvent.keyDown(window, { key: k });

/** A deal with its first `steps` solution pairs taken ('last' leaves exactly one pair, free and matching). */
export function stateAfter(layout: LayoutId, seed: number, steps: number | 'last'): PlayState {
  let s = newPlay(layout, seed);
  const sol = findSolution(s.tiles);
  if (!sol) throw new Error('unsolvable fixture');
  const n = steps === 'last' ? sol.length - 1 : steps;
  for (const [a, b] of sol.slice(0, n)) s = select(select(s, a), b);
  return s;
}

/** Two tiles left, both north winds, one lying on the other: no free pair. */
export function stuckState(layout: LayoutId = 'cross', seed = 1): PlayState {
  const s = stateAfter(layout, seed, 'last');
  const [a, b] = remaining(s);
  const wind = { kind: 'wind' as const, dir: 'N' as const };
  return {
    ...s,
    tiles: s.tiles.map((t) => (t.id === a!.id ? { ...t, face: wind, slot: { x: 4, y: 4, z: 0 } } : t.id === b!.id ? { ...t, face: wind, slot: { x: 4, y: 4, z: 1 } } : t)),
  };
}

export function saveGame(play: PlayState, seconds = 0): void {
  saveSession('mahjong', { schema: SESSION_SCHEMA, data: toSession(play, seconds), seconds, score: 0 });
}

export const tileEls = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[data-tile]')];
export const tileEl = (root: ParentNode, id: number): HTMLElement => {
  const el = root.querySelector<HTMLElement>(`[data-tile="${id}"]`);
  if (!el) throw new Error(`no tile ${id}`);
  return el;
};

const sameKind = (a: string, b: string) => a === b || (a.startsWith('flower-') && b.startsWith('flower-')) || (a.startsWith('season-') && b.startsWith('season-'));

/** Two free tiles that match, read from the page; `skip` leaves out pairs already used. */
export function freePairInDom(root: ParentNode, skip: ReadonlySet<string> = new Set()): [HTMLElement, HTMLElement] {
  const free = [...root.querySelectorAll<HTMLElement>('[data-tile][data-free]')];
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      const a = free[i]!;
      const b = free[j]!;
      if (sameKind(a.dataset.face!, b.dataset.face!) && !skip.has(`${a.dataset.tile}-${b.dataset.tile}`)) return [a, b];
    }
  }
  throw new Error('no free pair on the page');
}

/** A free tile that does not match `of`. */
export function freeNonMatch(root: ParentNode, of: HTMLElement): HTMLElement {
  const other = [...root.querySelectorAll<HTMLElement>('[data-tile][data-free]')].find((el) => el !== of && !sameKind(el.dataset.face!, of.dataset.face!));
  if (!other) throw new Error('no non-matching free tile');
  return other;
}

/** A tile that is not free. */
export function blockedTile(root: ParentNode): HTMLElement {
  const el = root.querySelector<HTMLElement>('[data-tile]:not([data-free])');
  if (!el) throw new Error('no blocked tile');
  return el;
}
