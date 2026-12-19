import { DENTAL_PICTURES } from './dental';
import { NORMAL_PICTURES } from './normal';
import type { Picture } from './types';

/** The set shown in the picker: dental mode swaps in the dental motifs. */
export const picturesFor = (dental: boolean): Picture[] => (dental ? DENTAL_PICTURES : NORMAL_PICTURES);

/** Any picture by id, from either set (an in-progress picture of the other set stays resumable). */
export function findPicture(id: string): Picture | undefined {
  return NORMAL_PICTURES.find((p) => p.id === id) ?? DENTAL_PICTURES.find((p) => p.id === id);
}

/** The solution as 1 (filled) / 0 (empty), row by row. */
export const solutionOf = (p: Picture): number[] => p.rows.flatMap((r) => [...r].map((c) => (c === '#' ? 1 : 0)));
