export type Side = 'light' | 'dark';
/** 0–23: outer ring 0–7, middle ring 8–15, inner ring 16–23, each clockwise from the top-left corner. */
export type Point = number;
export type Line = [number, number, number];

export const POINTS = 24;

export const opponent = (side: Side): Side => (side === 'light' ? 'dark' : 'light');

const link = (adjacent: Set<number>[], a: number, b: number) => {
  adjacent[a].add(b);
  adjacent[b].add(a);
};

function buildAdjacency(): number[][] {
  const adjacent = Array.from({ length: POINTS }, () => new Set<number>());
  for (let ring = 0; ring < 3; ring++) {
    const base = ring * 8;
    for (let i = 0; i < 8; i++) link(adjacent, base + i, base + ((i + 1) % 8));
  }
  // Odd indices are the side midpoints: they connect to the same midpoint of the neighbouring ring.
  for (let i = 1; i < 8; i += 2) {
    link(adjacent, i, 8 + i);
    link(adjacent, 8 + i, 16 + i);
  }
  return adjacent.map((set) => [...set].sort((a, b) => a - b));
}

function buildMills(): Line[] {
  const lines: Line[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const base = ring * 8;
    for (let side = 0; side < 4; side++) {
      lines.push([base + side * 2, base + side * 2 + 1, base + ((side * 2 + 2) % 8)]);
    }
  }
  for (let i = 1; i < 8; i += 2) lines.push([i, 8 + i, 16 + i]);
  return lines;
}

/** Neighbours of each point (32 edges in all). */
export const ADJACENT: number[][] = buildAdjacency();

/** The 16 lines of three: four sides on each ring plus the four cross lines. */
export const MILLS: Line[] = buildMills();

/** The mill lines through each point. */
export const MILLS_AT: Line[][] = Array.from({ length: POINTS }, (_, p) => MILLS.filter((line) => line.includes(p)));
