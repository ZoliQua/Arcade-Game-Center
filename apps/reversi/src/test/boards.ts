import type { Board } from '../logic/board';

/** Build a board from lists of dark and light square indices. */
export function boardWith(dark: number[], light: number[]): Board {
  const b: Board = Array.from({ length: 64 }, () => null);
  for (const i of dark) b[i] = 'dark';
  for (const i of light) b[i] = 'light';
  return b;
}
