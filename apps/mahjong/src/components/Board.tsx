import { memo, useEffect, useMemo, useRef, type CSSProperties, type MouseEvent } from 'react';
import type { Lang } from '../arcade';
import type { Tile } from '../logic/board';
import { layoutById, type LayoutId } from '../logic/layouts';
import { faceId } from '../logic/tiles';
import styles from '../MahjongGame.module.css';
import { TileView } from './TileView';

/** How far each layer sits up and to the left of the one below, and how deep the tile edge is, in half-tile units. */
const LAYER_SHIFT = 0.36;
const EDGE = 0.26;
/** A tile is drawn this many times as tall as it is wide. */
const TILE_ASPECT = 1.3;
/** The board never grows past this tile width in px, so a big screen does not blow the tiles up. */
const MAX_TILE_PX = 64;

export type TileFlags = { free: boolean; selected: boolean; hint: boolean };

export type BoardProps = {
  layoutId: LayoutId;
  /** Tiles still on the board, drawn from their own slots (a shuffle can move them away from the layout's). */
  tiles: readonly Tile[];
  free: ReadonlySet<number>;
  selected: number | null;
  hint: ReadonlySet<number>;
  /** Outline every free tile. */
  showFree: boolean;
  /** The tile the keyboard is on (roving tab stop). */
  cursor: number | null;
  /** Changes whenever the keyboard moved the cursor: the board then focuses that tile. */
  focusTick: number;
  interactive: boolean;
  /** Tiles are blurred (paused). */
  hidden: boolean;
  lang: Lang;
  /** Draw the dental faces. */
  dental?: boolean;
  /** Plain, inert tiles (the landing-page demo): no buttons, sized to fit its container. */
  inert?: boolean;
  label: string;
  /** Accessible name of a tile: face and state. */
  describe: (tile: Tile, flags: TileFlags) => string;
  onPick: (id: number) => void;
};

/** Extent of the drawing in half-tile units: the layout's own slots plus wherever the tiles are now. */
function bounds(layoutId: LayoutId, tiles: readonly Tile[]) {
  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;
  for (const s of [...layoutById(layoutId).slots, ...tiles.map((t) => t.slot)]) {
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
    maxZ = Math.max(maxZ, s.z);
  }
  return { cols: maxX + 2, rows: maxY + 2, maxZ };
}

const idOf = (el: EventTarget | null): number | null => {
  const tile = el instanceof Element ? el.closest<HTMLElement>('[data-tile]') : null;
  return tile ? Number(tile.dataset.tile) : null;
};

/**
 * The tiles of one layout, scaled to the width of their column. Positions are percentages of the board, so
 * the whole stack scales together; layers are offset up and left, with a darker edge on the right and below.
 */
function BoardView(p: BoardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const geo = useMemo(() => {
    const { cols, rows, maxZ } = bounds(p.layoutId, p.tiles);
    const width = cols + maxZ * LAYER_SHIFT + EDGE;
    const height = rows + maxZ * LAYER_SHIFT + EDGE;
    return { width, height, maxZ };
  }, [p.layoutId, p.tiles]);

  // Paint order: lower layers first, then top to bottom, left to right (a tile's edge falls on its right and lower neighbours).
  const ordered = useMemo(() => [...p.tiles].sort((a, b) => a.slot.z - b.slot.z || a.slot.y - b.slot.y || a.slot.x - b.slot.x), [p.tiles]);

  useEffect(() => {
    if (p.focusTick === 0) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-tile="${p.cursor}"]`)?.focus();
    // Only a keyboard move (a new tick) takes the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusTick]);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const id = idOf(e.target);
    if (id !== null && p.interactive) p.onPick(id);
  };

  const ratio = geo.width / (geo.height * TILE_ASPECT);
  const style: CSSProperties = {
    aspectRatio: `${geo.width} / ${geo.height * TILE_ASPECT}`,
    maxWidth: `${(geo.width / 2) * MAX_TILE_PX}px`,
    ...(p.inert ? { width: `min(94cqw, ${(90 * ratio).toFixed(3)}cqh)`, maxWidth: 'none' } : null),
  };

  return (
    <div
      ref={rootRef}
      className={styles.board}
      style={style}
      role={p.inert ? undefined : 'group'}
      aria-label={p.inert ? undefined : p.label}
      data-testid="mahjong-board"
      data-dental={p.dental ? 'true' : 'false'}
      data-hidden={p.hidden || undefined}
      onClick={p.inert ? undefined : onClick}
    >
      {ordered.map((t) => {
        const flags: TileFlags = { free: p.free.has(t.id), selected: p.selected === t.id, hint: p.hint.has(t.id) };
        const left = ((t.slot.x - t.slot.z * LAYER_SHIFT + geo.maxZ * LAYER_SHIFT) / geo.width) * 100;
        const top = ((t.slot.y - t.slot.z * LAYER_SHIFT + geo.maxZ * LAYER_SHIFT) / geo.height) * 100;
        const Tag = p.inert ? 'span' : 'button';
        return (
          <Tag
            key={t.id}
            {...(p.inert ? null : { type: 'button' as const })}
            className={styles.tile}
            style={{ left: `${left}%`, top: `${top}%`, width: `${(2 / geo.width) * 100}%`, height: `${(2 / geo.height) * 100}%` }}
            data-tile={t.id}
            data-face={faceId(t.face)}
            data-z={t.slot.z}
            data-free={flags.free || undefined}
            data-selected={flags.selected || undefined}
            data-hint={flags.hint || undefined}
            data-outline={(p.showFree && flags.free) || undefined}
            {...(p.inert
              ? null
              : {
                  tabIndex: t.id === p.cursor && p.interactive ? 0 : -1,
                  'aria-disabled': !flags.free || undefined,
                  'aria-pressed': flags.selected,
                  'aria-label': p.describe(t, flags),
                })}
          >
            <span className={styles.edge} aria-hidden="true" />
            <span className={styles.face}>
              <TileView face={t.face} lang={p.lang} dental={p.dental} className={styles.art} />
            </span>
          </Tag>
        );
      })}
    </div>
  );
}

export const Board = memo(BoardView);
