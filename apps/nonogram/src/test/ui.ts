import './touchEnv';
import { fireEvent } from '@testing-library/react';

export const cell = (root: ParentNode, i: number): HTMLElement => root.querySelector<HTMLElement>(`[data-cell="${i}"]`)!;
export const key = (k: string, init: KeyboardEventInit = {}) => void fireEvent.keyDown(window, { key: k, ...init });

type P = { button?: number; pointerType?: string; pointerId?: number; isPrimary?: boolean };
const pointer = (init: P = {}) => ({ pointerId: 1, pointerType: 'mouse', button: 0, ...init });
export const down = (el: Element, init: P = {}) => void fireEvent.pointerDown(el, pointer(init));
export const enter = (el: Element, init: P = {}) => void fireEvent.pointerEnter(el, pointer(init));
export const up = (el: Element, init: P = {}) => void fireEvent.pointerUp(el, pointer(init));
/** A press and release on one cell (a click). */
export const tap = (el: Element, init: P = {}) => {
  down(el, init);
  up(el, init);
};

/** Value of a stat in the strip, by its label. */
export const stat = (root: ParentNode, label: string): string => {
  const dt = [...root.querySelectorAll('.arc-stat dt')].find((d) => d.textContent === label);
  return dt?.nextElementSibling?.textContent ?? '';
};
