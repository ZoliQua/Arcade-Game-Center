import { findPicture } from '../pictures/sets';
import type { PlayState } from './play';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type SavedPlay = Omit<PlayState, 'history'>;
export type NonogramSession = { v: 1; play: SavedPlay; seconds: number };

export function toSession(play: PlayState, seconds: number): NonogramSession {
  const { history: _history, ...rest } = play;
  void _history;
  return { v: 1, play: rest, seconds };
}

/** Back to a playable state (undo history starts empty). */
export function fromSession(session: NonogramSession): PlayState {
  return { ...session.play, history: [] };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function isSavedPlay(v: unknown): v is SavedPlay {
  if (!isRecord(v) || typeof v.pictureId !== 'string') return false;
  const picture = findPicture(v.pictureId);
  if (!picture) return false;
  const { marks } = v;
  if (!Array.isArray(marks) || marks.length !== picture.size * picture.size) return false;
  if (!marks.every((m) => m === 0 || m === 1 || m === 2)) return false;
  return typeof v.mistakeCheck === 'boolean' && isCount(v.mistakes) && isCount(v.hints) && typeof v.solved === 'boolean';
}

export function isNonogramSession(v: unknown): v is NonogramSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isSavedPlay(v.play);
}
