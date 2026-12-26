/**
 * The three dental suit pips on a 100 x 100 box (drawn scaled and centred by the tile view). They must differ by
 * silhouette alone, at 6 px: a tall narrow incisor with a flat chisel edge and one root; a wide squat molar with a
 * cusped crown and two splayed roots; a canine with a pointed crown and a short root. Absolute commands only
 * (M L H V C Z), so the bounding box can be read from the numbers.
 */
export const TOOTH_PATH = {
  incisor: 'M34 6 H66 C70 6 71 10 70 16 L66 52 C65 68 60 92 50 95 C40 92 35 68 34 52 L30 16 C29 10 30 6 34 6 Z',
  molar:
    'M6 30 C6 18 14 14 22 18 L32 24 L42 16 L50 24 L58 16 L68 24 L78 18 C86 14 94 18 94 30 C94 46 88 54 84 62 C82 74 80 92 72 92 C64 92 62 74 60 66 L40 66 C38 74 36 92 28 92 C20 92 18 74 16 62 C12 54 6 46 6 30 Z',
  canine: 'M50 4 C60 22 80 32 78 54 C76 68 70 74 66 90 C64 98 58 96 55 88 L50 72 L45 88 C42 96 36 98 34 90 C30 74 24 68 22 54 C20 32 40 22 50 4 Z',
} as const;

export type ToothKind = keyof typeof TOOTH_PATH;

/** Bounding box of an absolute-command path (control points included, which only ever widens it a little). */
export function pathBox(d: string): { w: number; h: number } {
  let x = 0;
  let y = 0;
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (px: number, py: number) => {
    xs.push(px);
    ys.push(py);
  };
  for (const [, cmd, args] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
    const n = (args ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === 'H') x = n[0]!;
    else if (cmd === 'V') y = n[0]!;
    else if (cmd === 'Z') continue;
    else {
      for (let i = 0; i + 1 < n.length; i += 2) {
        x = n[i]!;
        y = n[i + 1]!;
        if (cmd === 'C') add(x, y);
      }
      if (cmd !== 'C') add(x, y);
      continue;
    }
    add(x, y);
  }
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
