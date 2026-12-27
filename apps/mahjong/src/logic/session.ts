import type { Tile } from './board';
import { LAYOUTS, layoutById, type LayoutId } from './layouts';
import type { PlayState } from './play';
import { FULL_SET, faceId, type Face } from './tiles';

/** Bump when the saved shape changes; older saves are then discarded. */
export const SESSION_SCHEMA = 1;

export type SavedPlay = Omit<PlayState, 'history' | 'selected'>;
export type MahjongSession = { v: 1; play: SavedPlay; seconds: number };

export function toSession(s: PlayState, seconds: number): MahjongSession {
  const { history: _history, selected: _selected, ...play } = s;
  void _history;
  void _selected;
  return { v: 1, play, seconds };
}

/** The play state a save restores: no selection, no undo history. */
export function fromSession(saved: MahjongSession): PlayState {
  return { ...saved.play, selected: null, history: [] };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const FACE_IDS = new Set(FULL_SET.map(faceId));
const LAYOUT_IDS = new Set<string>(LAYOUTS.map((l) => l.id));

function isFace(v: unknown): v is Face {
  if (!isRecord(v)) return false;
  switch (v.kind) {
    case 'suit':
      return FACE_IDS.has(`suit-${String(v.suit)}-${String(v.rank)}`);
    case 'wind':
      return FACE_IDS.has(`wind-${String(v.dir)}`);
    case 'dragon':
      return FACE_IDS.has(`dragon-${String(v.which)}`);
    case 'flower':
    case 'season':
      return FACE_IDS.has(`${v.kind}-${String(v.n)}`);
    default:
      return false;
  }
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function isTile(v: unknown): v is Tile {
  if (!isRecord(v) || !isCount(v.id) || !isRecord(v.slot) || !isFace(v.face)) return false;
  const { x, y, z } = v.slot;
  return isInt(x) && isInt(y) && isInt(z) && x >= 0 && y >= 0 && z >= 0 && x < 100 && y < 100 && z < 10;
}

function isSavedPlay(v: unknown): v is SavedPlay {
  if (!isRecord(v) || typeof v.layoutId !== 'string' || !LAYOUT_IDS.has(v.layoutId)) return false;
  if (!isCount(v.seed) || !isCount(v.pairs) || !isCount(v.hints) || !isCount(v.shuffles)) return false;
  if (!Array.isArray(v.tiles) || !Array.isArray(v.removed)) return false;
  const size = layoutById(v.layoutId as LayoutId).slots.length;
  if (v.tiles.length !== size || !v.tiles.every(isTile)) return false;
  // Ids are the tile's index: the UI looks tiles up as tiles[id].
  if (!(v.tiles as Tile[]).every((t, i) => t.id === i)) return false;
  const ids = new Set((v.tiles as Tile[]).map((t) => t.id));
  const gone = new Set<unknown>(v.removed);
  // Pairs only: an even number of distinct ids that exist on the board, with one pair counted per two.
  if (gone.size !== v.removed.length || v.removed.length % 2 !== 0 || v.pairs !== v.removed.length / 2) return false;
  return v.removed.every((id) => ids.has(id as number));
}

export function isMahjongSession(v: unknown): v is MahjongSession {
  if (!isRecord(v) || v.v !== 1) return false;
  if (typeof v.seconds !== 'number' || !Number.isFinite(v.seconds) || v.seconds < 0) return false;
  return isSavedPlay(v.play);
}
