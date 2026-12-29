// Scenery for the forest floor: Linnzi's Phase 4 props, scattered by a fixed
// hash of the world grid so the same spot always shows the same thing.
// Boulders, logs and crystals block movement (see COLLIDERS); crystals and
// rune pots can be broken, which the run keeps track of by each prop's key.

export type PropKind = 'tree' | 'mushrooms' | 'bush' | 'crystals' | 'log' | 'boulder' | 'arch' | 'runeStone' | 'pot';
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
  pot: { w: 52, h: 52 },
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
  ['pot', 3],
];
const WEIGHT_TOTAL = PROP_WEIGHTS.reduce((n, [, w]) => n + w, 0);

export type Placed<K> = { key: string; kind: K; x: number; y: number };

/**
 * The solid part of each blocking prop, around its ground point: a capsule from
 * (x - half, y + dy) to (x + half, y + dy) with radius r (half 0 is a circle).
 * Only the base is solid; tops and canopies are not.
 */
export const COLLIDERS: Partial<Record<PropKind, { half: number; dy: number; r: number }>> = {
  boulder: { half: 18, dy: -26, r: 34 },
  log: { half: 46, dy: -24, r: 20 },
  crystals: { half: 0, dy: -24, r: 30 },
};
/** Props that flames can break. */
export const BREAKABLE: Partial<Record<PropKind, { hp: number; embers: number }>> = {
  crystals: { hp: 40, embers: 4 },
  pot: { hp: 1, embers: 2 },
};

/**
 * Blocking props sit within this distance of their cell's centre. With the
 * biggest solid part 66 wide each side, every cell edge keeps a clear lane at
 * least 2 * (CELL / 2 - BLOCK_JITTER - 66) = 128 wide, wider than the lantern
 * (92), so the lantern can never be boxed in.
 */
export const BLOCK_JITTER = 20;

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
    const spread = COLLIDERS[kind] ? (2 * BLOCK_JITTER) / CELL : 0.6;
    const at = (n: number, salt: number) => (n + 0.5 + spread * (hash(i, j, salt) - 0.5)) * CELL;
    // A blocking prop's solid base sits a little above its ground point, so centre the base, not the point.
    out.prop = { key: `p${i},${j}`, kind, x: at(i, 3), y: at(j, 4) - (COLLIDERS[kind]?.dy ?? 0) };
  }
  const d = hash(i, j, 5);
  if (d < 0.14 || d > 0.92) {
    // Stepping stones never share a cell with something solid.
    if (d < 0.14 && out.prop && COLLIDERS[out.prop.kind]) return out;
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

/** The solid props whose cells touch the circle at (x, y) with radius r. */
export function solidsNear(x: number, y: number, r: number): Placed<PropKind>[] {
  const out: Placed<PropKind>[] = [];
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
    for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      const p = cellScenery(i, j).prop;
      if (p && COLLIDERS[p.kind]) out.push(p);
    }
  return out;
}

/** The breakable props in cells touching the circle at (x, y) with radius r. */
export function breakablesNear(x: number, y: number, r: number): Placed<PropKind>[] {
  const out: Placed<PropKind>[] = [];
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
    for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      const p = cellScenery(i, j).prop;
      if (p && BREAKABLE[p.kind]) out.push(p);
    }
  return out;
}

/** Where a prop's solid base is: the closest point on it to (x, y), and its radius. */
function closestOnBase(p: Placed<PropKind>, x: number, y: number) {
  const c = COLLIDERS[p.kind]!;
  const by = p.y + c.dy;
  const bx = Math.max(p.x - c.half, Math.min(p.x + c.half, x));
  return { bx, by, r: c.r };
}

/** Distance from (x, y) to a prop's solid base (negative when inside it). */
export function distanceToSolid(p: Placed<PropKind>, x: number, y: number): number {
  const { bx, by, r } = closestOnBase(p, x, y);
  return Math.hypot(x - bx, y - by) - r;
}

/**
 * Push a circle at (x, y) with radius r out of every solid prop, skipping any
 * listed in `gone` (broken crystals). Returns the new position.
 */
export function pushOutOfSolids(x: number, y: number, r: number, gone: Record<string, true>): { x: number; y: number } {
  for (const p of solidsNear(x, y, r + 80)) {
    if (gone[p.key]) continue;
    const { bx, by, r: pr } = closestOnBase(p, x, y);
    const dx = x - bx;
    const dy = y - by;
    const d = Math.hypot(dx, dy);
    const need = r + pr;
    if (d >= need) continue;
    // Straight on top of the base: step out upward.
    const ux = d > 0.0001 ? dx / d : 0;
    const uy = d > 0.0001 ? dy / d : -1;
    x = bx + ux * need;
    y = by + uy * need;
  }
  return { x, y };
}
