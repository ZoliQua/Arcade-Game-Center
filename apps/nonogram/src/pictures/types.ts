/** Side length of a square nonogram. */
export type Size = 10 | 15 | 20;

export const SIZES: readonly Size[] = [10, 15, 20];

export type Picture = {
  id: string;
  size: Size;
  names: { en: string; hu: string; de: string };
  /** One string per row, `'#'` filled, `'.'` empty; `size` rows of `size` characters. */
  rows: string[];
};
