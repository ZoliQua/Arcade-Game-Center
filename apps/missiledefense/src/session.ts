import { fromSaved, type SavedGame } from './logic/persist';

/** Bump when SavedGame changes shape; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

/** A save the game can resume: a valid snapshot of a run that has not ended. */
export function isSavedMissile(data: unknown): data is SavedGame {
  const s = fromSaved(data);
  return s !== null && s.phase !== 'over';
}
