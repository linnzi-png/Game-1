// The map grid. A level is 5 x 10 square tiles; paths run through tile centres, so which path tile goes where, and
// which way round, is worked out from the paths themselves.
import type { LevelDef, Point } from './rules';

/** One map tile, in map units (Linnzi's 256 px art). */
export const TILE = 78;
export const COLS = 5;
export const ROWS = 10;
export const SIZE = { w: COLS * TILE, h: ROWS * TILE };

/** The centre of a tile. Column or row -1 (or one past the end) is just off the map, where enemies start. */
export const at = (col: number, row: number): Point => ({ x: (col + 0.5) * TILE, y: (row + 0.5) * TILE });

export type Side = 'N' | 'E' | 'S' | 'W';
export type TileShape = 'straight' | 'corner' | 'junction' | 'cross' | 'lantern';

export interface PathTile {
  col: number;
  row: number;
  shape: TileShape;
  /** The sides the path leaves by, always in N, E, S, W order. */
  open: Side[];
  /** The map edge enemies come in by, if they enter on this tile. */
  entry?: Side;
}

const SIDES: readonly [Side, number, number][] = [
  ['N', 0, -1],
  ['E', 1, 0],
  ['S', 0, 1],
  ['W', -1, 0],
];
const cellOf = (p: Point) => ({ col: Math.round(p.x / TILE - 0.5), row: Math.round(p.y / TILE - 0.5) });

/** Every path tile a level needs, from top-left to bottom-right. Paths must follow the grid. */
export function pathTiles(level: LevelDef): PathTile[] {
  const open = new Map<string, Set<Side>>();
  const entries = new Map<string, Side>();
  const key = (c: number, r: number) => `${c},${r}`;
  const add = (c: number, r: number, side: Side) => {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    const k = key(c, r);
    open.set(k, (open.get(k) ?? new Set<Side>()).add(side));
  };
  for (const path of level.paths) {
    for (let i = 1; i < path.length; i++) {
      let { col, row } = cellOf(path[i - 1]);
      const to = cellOf(path[i]);
      if (col !== to.col && row !== to.row) throw new Error(`${level.id}: a path runs diagonally between tiles`);
      const dx = Math.sign(to.col - col);
      const dy = Math.sign(to.row - row);
      const way = SIDES.findIndex(([, x, y]) => x === dx && y === dy);
      while (col !== to.col || row !== to.row) {
        const offMap = col < 0 || col >= COLS || row < 0 || row >= ROWS;
        add(col, row, SIDES[way][0]);
        col += dx;
        row += dy;
        add(col, row, SIDES[(way + 2) % 4][0]);
        if (offMap) entries.set(key(col, row), SIDES[(way + 2) % 4][0]);
      }
    }
  }
  const lantern = cellOf(level.lantern);
  return [...open]
    .map(([k, set]): PathTile => {
      const [col, row] = k.split(',').map(Number);
      const sides = SIDES.map(([n]) => n).filter((n) => set.has(n));
      const straight = sides.length === 2 && (SIDES.findIndex(([n]) => n === sides[0]) + 2) % 4 === SIDES.findIndex(([n]) => n === sides[1]);
      const shape: TileShape =
        col === lantern.col && row === lantern.row ? 'lantern'
        : sides.length === 4 ? 'cross'
        : sides.length === 3 ? 'junction'
        : straight ? 'straight'
        : 'corner';
      const entry = entries.get(k);
      return { col, row, shape, open: sides, ...(entry && { entry }) };
    })
    .sort((a, b) => a.row - b.row || a.col - b.col);
}
