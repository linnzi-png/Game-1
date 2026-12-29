// Scenery for the forest floor: Linnzi's Phase 4 props, scattered by a fixed
// hash of the world grid so the same spot always shows the same thing.
// Look only: nothing here blocks movement or changes the run.

export type PropKind = 'tree' | 'mushrooms' | 'bush' | 'crystals' | 'log' | 'boulder' | 'arch' | 'runeStone';
export type DecalKind = 'stones' | 'darkness';

/** On-screen size in points; props stand on their bottom-centre point. */
export const PROP_SIZE: Record<PropKind, { w: number; h: number }> = {
  tree: { w: 192, h: 210 },
  mushrooms: { w: 78, h: 84 },
  bush: { w: 96, h: 74 },
  crystals: { w: 82, h: 104 },
  log: { w: 150, h: 74 },
  boulder: { w: 120, h: 80 },
  arch: { w: 170, h: 157 },
  runeStone: { w: 79, h: 104 },
};
/** Decals lie flat on the ground, centred on their point. */
export const DECAL_SIZE: Record<DecalKind, { w: number; h: number }> = {
  stones: { w: 180, h: 84 },
  darkness: { w: 260, h: 195 },
};

export const CELL = 300;

// How often each prop shows up, out of the cells that get a prop.
const PROP_WEIGHTS: [PropKind, number][] = [
  ['mushrooms', 5],
  ['bush', 5],
  ['tree', 3],
  ['crystals', 2],
  ['boulder', 2],
  ['log', 2],
  ['runeStone', 1],
  ['arch', 1],
];
const WEIGHT_TOTAL = PROP_WEIGHTS.reduce((n, [, w]) => n + w, 0);

export type Placed<K> = { key: string; kind: K; x: number; y: number };

/** A small integer hash of a grid cell, as a number in [0, 1). */
function hash(i: number, j: number, salt: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(salt, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** What one grid cell holds. The cell the lantern starts in stays empty. */
export function cellScenery(i: number, j: number): { prop?: Placed<PropKind>; decal?: Placed<DecalKind> } {
  if (i === 0 && j === 0) return {};
  const out: { prop?: Placed<PropKind>; decal?: Placed<DecalKind> } = {};
  const r = hash(i, j, 1);
  if (r < 0.5) {
    let pick = hash(i, j, 2) * WEIGHT_TOTAL;
    let kind: PropKind = PROP_WEIGHTS[0][0];
    for (const [k, w] of PROP_WEIGHTS) {
      if (pick < w) {
        kind = k;
        break;
      }
      pick -= w;
    }
    out.prop = { key: `p${i},${j}`, kind, x: (i + 0.2 + 0.6 * hash(i, j, 3)) * CELL, y: (j + 0.2 + 0.6 * hash(i, j, 4)) * CELL };
  }
  const d = hash(i, j, 5);
  if (d < 0.14 || d > 0.92) {
    out.decal = {
      key: `d${i},${j}`,
      kind: d < 0.14 ? 'stones' : 'darkness',
      x: (i + 0.25 + 0.5 * hash(i, j, 6)) * CELL,
      y: (j + 0.25 + 0.5 * hash(i, j, 7)) * CELL,
    };
  }
  return out;
}

export type CellRange = { i0: number; i1: number; j0: number; j1: number };

/** The grid cells whose scenery may show in the world rectangle [x0, x1] x [y0, y1]. */
export function cellsInView(x0: number, y0: number, x1: number, y1: number): CellRange {
  // Widen by the biggest piece so things just off screen still poke in.
  const m = 260;
  return { i0: Math.floor((x0 - m) / CELL), i1: Math.floor((x1 + m) / CELL), j0: Math.floor((y0 - m) / CELL), j1: Math.floor((y1 + m) / CELL) };
}

/** Everything in a range of cells. Props come sorted back to front. */
export function sceneryInCells({ i0, i1, j0, j1 }: CellRange) {
  const props: Placed<PropKind>[] = [];
  const decals: Placed<DecalKind>[] = [];
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const c = cellScenery(i, j);
      if (c.prop) props.push(c.prop);
      if (c.decal) decals.push(c.decal);
    }
  }
  props.sort((a, b) => a.y - b.y);
  return { props, decals };
}

/** Everything that may be seen in the world rectangle [x0, x1] x [y0, y1]. */
export function sceneryInView(x0: number, y0: number, x1: number, y1: number) {
  return sceneryInCells(cellsInView(x0, y0, x1, y1));
}
