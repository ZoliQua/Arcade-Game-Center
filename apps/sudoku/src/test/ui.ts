import { fireEvent } from '@testing-library/react';

export const cell = (root: ParentNode, i: number): HTMLElement => root.querySelector<HTMLElement>(`[data-cell="${i}"]`)!;
export const key = (k: string, init: KeyboardEventInit = {}) => void fireEvent.keyDown(window, { key: k, ...init });
