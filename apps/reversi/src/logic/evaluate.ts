import { type Board, type Side } from './board';

/** Raw search board: 0 empty, 1 dark, -1 light. */
export type RawBoard = Int8Array;

const DIRS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

/** RAYS[sq] = squares along each of the 8 directions from sq (outward); empty rays dropped. */
export const RAYS: number[][][] = Array.from({ length: 64 }, (_, sq) => {
  const r0 = Math.floor(sq / 8);
  const c0 = sq % 8;
  const rays: number[][] = [];
  for (const [dr, dc] of DIRS) {
    const ray: number[] = [];
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      ray.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (ray.length >= 2) rays.push(ray);
  }
  return rays;
});

const CORNERS = [0, 7, 56, 63];
const X_SQUARES = [9, 14, 49, 54];
const C_SQUARES = [1, 6, 8, 15, 48, 55, 57, 62];

/** Positional weights: corner +100, X-square −50, C-square −20. */
export const WEIGHTS: number[] = (() => {
  const w = new Array<number>(64).fill(0);
  for (let sq = 0; sq < 64; sq++) {
    const r = Math.floor(sq / 8);
    const c = sq % 8;
    const ring = Math.min(r, c, 7 - r, 7 - c);
    if (ring === 0) w[sq] = 5;
    else if (ring === 1) w[sq] = -5;
    else if (ring === 2) w[sq] = 1;
    else w[sq] = 0;
  }
  for (const sq of [2, 5, 16, 23, 40, 47, 58, 61]) w[sq] = 10;
  for (const sq of [18, 21, 42, 45]) w[sq] = 2;
  for (const sq of CORNERS) w[sq] = 100;
  for (const sq of X_SQUARES) w[sq] = -50;
  for (const sq of C_SQUARES) w[sq] = -20;
  return w;
})();

export function toRaw(board: Board): RawBoard {
  const raw = new Int8Array(64);
  for (let i = 0; i < 64; i++) raw[i] = board[i] === 'dark' ? 1 : board[i] === 'light' ? -1 : 0;
  return raw;
}

/** Count `me`'s legal moves (cheap, no flips list). */
export function mobility(b: RawBoard, me: number): number {
  let n = 0;
  for (let sq = 0; sq < 64; sq++) {
    if (b[sq] !== 0) continue;
    const rays = RAYS[sq];
    for (let d = 0; d < rays.length; d++) {
      const ray = rays[d];
      if (b[ray[0]] !== -me) continue;
      let i = 1;
      while (i < ray.length && b[ray[i]] === -me) i++;
      if (i < ray.length && b[ray[i]] === me) {
        n++;
        break;
      }
    }
  }
  return n;
}

/** Discs anchored along an edge from an owned corner (cannot be flipped along that edge). */
function stableEdgeDiscs(b: RawBoard, me: number): number {
  const edges: [number, number][] = [
    [0, 1], [0, 8], [7, -1], [7, 8], [56, 1], [56, -8], [63, -1], [63, -8],
  ];
  let n = 0;
  for (const [start, step] of edges) {
    if (b[start] === 0) continue;
    const owner = b[start];
    let sq = start;
    for (let i = 0; i < 8 && b[sq] === owner; i++, sq += step) {
      if (owner === me) n++;
      else n--;
    }
  }
  return n;
}

/** Evaluation from `me`'s point of view (1 dark, -1 light) on a raw board. */
export function evaluateRaw(b: RawBoard, me: number): number {
  let positional = 0;
  let mine = 0;
  let theirs = 0;
  let empties = 0;
  for (let sq = 0; sq < 64; sq++) {
    const v = b[sq];
    if (v === 0) empties++;
    else if (v === me) {
      positional += WEIGHTS[sq];
      mine++;
    } else {
      positional -= WEIGHTS[sq];
      theirs++;
    }
  }
  // Corner-adjacent squares stop being a liability once that corner is taken.
  for (let k = 0; k < 4; k++) {
    const corner = CORNERS[k];
    if (b[corner] === 0) continue;
    const x = X_SQUARES[k];
    if (b[x] !== 0) positional += (b[x] === me ? 1 : -1) * 50;
  }
  let corners = 0;
  for (const sq of CORNERS) corners += b[sq] === me ? 1 : b[sq] === 0 ? 0 : -1;
  const myMob = mobility(b, me);
  const theirMob = mobility(b, -me);
  const mob = myMob + theirMob === 0 ? 0 : (100 * (myMob - theirMob)) / (myMob + theirMob + 2);
  let score = positional + 25 * corners + mob * 0.6 + 6 * stableEdgeDiscs(b, me);
  if (empties <= 14) score += 3 * (mine - theirs);
  return score;
}

/** Heuristic value of `board` for `side` (positive is good for `side`). */
export function evaluate(board: Board, side: Side): number {
  return evaluateRaw(toRaw(board), side === 'dark' ? 1 : -1);
}
