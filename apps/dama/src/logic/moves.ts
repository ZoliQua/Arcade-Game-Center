import { diagonals } from './board';
import type { Board, Piece, Side } from './types';

/**
 * One full turn. `path` lists every landing square in order (one entry for a
 * quiet move), `captures` the jumped squares in jump order. `promotes` is true
 * when the moving man ends the turn as a king.
 */
export type Move = { from: number; path: number[]; captures: number[]; promotes: boolean };

// Ray order from `diagonals`: up-left, up-right, down-left, down-right.
const UP = [0, 1];
const DOWN = [2, 3];

const RAYS = new Map<number, number[][][]>();

/** Diagonal rays of every square, computed once per board size. */
function raysFor(size: number): number[][][] {
  let rays = RAYS.get(size);
  if (!rays) {
    rays = [];
    for (let s = 0; s < (size * size) / 2; s++) rays.push(diagonals(size, s));
    RAYS.set(size, rays);
  }
  return rays;
}

/** True when `sq` lies on the row where men of `side` are crowned. */
export function isPromotionSquare(size: number, side: Side, sq: number): boolean {
  const half = size / 2;
  return side === 'white' ? sq < half : sq >= (size * size) / 2 - half;
}

/** Mutable state shared by one capture search; nothing is allocated per step except at the leaves. */
type Search = {
  squares: (Piece | null)[];
  rays: number[][][];
  size: number;
  side: Side;
  from: number;
  crownMidCapture: boolean;
  taken: boolean[];
  path: number[];
  captures: number[];
  out: Move[];
};

/** Empty for the purposes of this search: the moving piece has left its start square. */
function empty(st: Search, s: number): boolean {
  return s === st.from || st.squares[s] === null;
}

/** An enemy piece that has not been jumped yet in this sequence. */
function target(st: Search, s: number): boolean {
  const p = st.squares[s];
  return s !== st.from && p !== null && p !== undefined && p.side !== st.side && !st.taken[s];
}

/**
 * Extends the current sequence from `at`. Returns true if at least one further
 * capture was found (and recorded); otherwise the caller records its own end.
 */
function extend(st: Search, at: number, king: boolean, crowned: boolean): boolean {
  let found = false;
  const rays = st.rays[at]!;
  for (let d = 0; d < 4; d++) {
    const ray = rays[d]!;
    let i = 0;
    if (king) while (i < ray.length && empty(st, ray[i]!)) i++;
    if (i >= ray.length - 1 || !target(st, ray[i]!)) continue;
    const victim = ray[i]!;
    // landing squares beyond the victim (a man only the next one)
    const first = i + 1;
    let last = first;
    while (last < ray.length && empty(st, ray[last]!)) last++;
    if (last === first) continue;
    if (!king) last = first + 1;

    st.taken[victim] = true;
    st.captures.push(victim);
    // Pass 1: landings from which the capture goes on. Only if none, every landing ends a sequence.
    let continued = false;
    for (let j = first; j < last; j++) {
      const land = ray[j]!;
      const crownHere = !king && st.crownMidCapture && isPromotionSquare(st.size, st.side, land);
      st.path.push(land);
      if (extend(st, land, king || crownHere, crowned || crownHere)) continued = true;
      st.path.pop();
    }
    if (!continued) {
      for (let j = first; j < last; j++) {
        const land = ray[j]!;
        const promotes =
          crowned || (!king && isPromotionSquare(st.size, st.side, land));
        st.path.push(land);
        st.out.push({ from: st.from, path: st.path.slice(), captures: st.captures.slice(), promotes });
        st.path.pop();
      }
    }
    st.captures.pop();
    st.taken[victim] = false;
    found = true;
  }
  return found;
}

function quietMoves(board: Board, rays: number[][][], s: number, piece: Piece, out: Move[]): void {
  const dirs = piece.king ? [0, 1, 2, 3] : piece.side === 'white' ? UP : DOWN;
  for (const d of dirs) {
    const ray = rays[s]![d]!;
    for (let i = 0; i < ray.length && board.squares[ray[i]!] === null; i++) {
      const to = ray[i]!;
      out.push({
        from: s,
        path: [to],
        captures: [],
        promotes: !piece.king && isPromotionSquare(board.size, piece.side, to),
      });
      if (!piece.king) break;
    }
  }
}

/**
 * All legal moves for `side`. Captures are mandatory and must be played to the
 * end. `hu8`: any capturing sequence may be chosen, a man crowned mid-capture
 * goes on as a king. `intl10`: only the sequences taking the most pieces, and a
 * man is crowned only if it ends on the last row.
 */
export function legalMoves(board: Board, side: Side): Move[] {
  const rays = raysFor(board.size);
  const out: Move[] = [];
  const st: Search = {
    squares: board.squares,
    rays,
    size: board.size,
    side,
    from: -1,
    crownMidCapture: board.variant === 'hu8',
    taken: new Array<boolean>(board.squares.length).fill(false),
    path: [],
    captures: [],
    out,
  };
  for (let s = 0; s < board.squares.length; s++) {
    const p = board.squares[s];
    if (p?.side !== side) continue;
    st.from = s;
    extend(st, s, p.king, false);
  }

  if (out.length > 0) {
    let best = out;
    if (board.variant === 'intl10') {
      let max = 0;
      for (const m of out) if (m.captures.length > max) max = m.captures.length;
      best = out.filter((m) => m.captures.length === max);
    }
    return dedupe(best);
  }

  for (let s = 0; s < board.squares.length; s++) {
    const p = board.squares[s];
    if (p?.side === side) quietMoves(board, rays, s, p, out);
  }
  return out;
}

/** Drops sequences with identical from/path/captures (same squares reached by different searches). */
function dedupe(moves: Move[]): Move[] {
  if (moves.length < 2) return moves;
  const seen = new Set<string>();
  return moves.filter((m) => {
    const key = `${m.from}|${m.path.join(',')}|${m.captures.join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
