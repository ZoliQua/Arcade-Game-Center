export type Suit = 'circles' | 'bars' | 'stars';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type Wind = 'N' | 'E' | 'S' | 'W';
export type Dragon = 'sun' | 'moon' | 'cloud';
export type Bonus = 1 | 2 | 3 | 4;

export type Face =
  | { kind: 'suit'; suit: Suit; rank: Rank }
  | { kind: 'wind'; dir: Wind }
  | { kind: 'dragon'; which: Dragon }
  | { kind: 'flower'; n: Bonus }
  | { kind: 'season'; n: Bonus };

export const SUITS: Suit[] = ['circles', 'bars', 'stars'];
export const RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const WINDS: Wind[] = ['N', 'E', 'S', 'W'];
export const DRAGONS: Dragon[] = ['sun', 'moon', 'cloud'];
export const BONUSES: Bonus[] = [1, 2, 3, 4];

/** Unique string for a face (flowers and seasons each have four distinct ids). */
export function faceId(face: Face): string {
  switch (face.kind) {
    case 'suit':
      return `suit-${face.suit}-${face.rank}`;
    case 'wind':
      return `wind-${face.dir}`;
    case 'dragon':
      return `dragon-${face.which}`;
    case 'flower':
      return `flower-${face.n}`;
    case 'season':
      return `season-${face.n}`;
  }
}

function buildFullSet(): Face[] {
  const kinds: Face[] = [];
  for (const suit of SUITS) for (const rank of RANKS) kinds.push({ kind: 'suit', suit, rank });
  for (const dir of WINDS) kinds.push({ kind: 'wind', dir });
  for (const which of DRAGONS) kinds.push({ kind: 'dragon', which });
  const set: Face[] = [];
  for (let copy = 0; copy < 4; copy++) for (const k of kinds) set.push({ ...k });
  for (const n of BONUSES) set.push({ kind: 'flower', n });
  for (const n of BONUSES) set.push({ kind: 'season', n });
  return set;
}

/** The standard 144 tiles: 34 kinds x 4, plus 4 flowers and 4 seasons. */
export const FULL_SET: Face[] = buildFullSet();

/** Flowers match any flower and seasons any season; every other face matches only an identical one. */
export function matches(a: Face, b: Face): boolean {
  if (a.kind === 'flower' || a.kind === 'season') return a.kind === b.kind;
  return faceId(a) === faceId(b);
}
