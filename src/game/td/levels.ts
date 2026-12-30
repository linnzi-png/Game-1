// The first four levels, one per biome (Linnzi, 2026-12-29). Paths get longer and branch as the levels go on.
// Every path runs through the middle of square map tiles (see tiles.ts), so Linnzi's path art lines up with where enemies walk.
import { at, SIZE } from './tiles';
import type { Group, LevelDef } from './rules';
import type { EnemyKind } from '../sim';

const LANTERN = at(2, 8);

const g = (kind: EnemyKind, count: number, gap: number, delay = 0, path = 0): Group => ({ kind, count, gap, delay, path });

/** A wave on every path of a level: the same groups, staggered so the paths don't arrive at once. */
const onPaths = (paths: number[], groups: Group[]): Group[] => paths.flatMap((p, i) => groups.map((x) => ({ ...x, path: p, delay: x.delay + i * 1.5 })));

export const LEVELS: LevelDef[] = [
  {
    id: 'woodland',
    name: 'Enchanted Woodland',
    biome: 'woodland',
    size: SIZE,
    lantern: LANTERN,
    // One winding path from the top.
    paths: [
      [at(0, -1), at(0, 2), at(3, 2), at(3, 4), at(1, 4), at(1, 6), at(2, 6), LANTERN],
    ],
    spots: [at(1, 1), at(2, 3), at(4, 3), at(0, 5), at(2, 5), at(3, 6)],
    startEmbers: 120,
    waves: [
      [g('wisp', 6, 1.2)],
      [g('wisp', 8, 1.0)],
      [g('wisp', 6, 1.0), g('moth', 4, 0.8, 4)],
      [g('moth', 8, 0.7)],
      [g('blob', 3, 3), g('wisp', 8, 0.8, 2)],
      [g('wisp', 12, 0.6), g('moth', 6, 0.6, 5)],
      [g('blob', 5, 2.2), g('moth', 6, 0.6, 3)],
      [g('owl', 1, 1, 0), g('wisp', 10, 0.7, 2)],
    ],
  },
  {
    id: 'frozen',
    name: 'Frozen Hollow',
    biome: 'frozen',
    size: SIZE,
    lantern: LANTERN,
    // Two entrances, left and right, that meet above the lantern.
    paths: [
      [at(-1, 1), at(1, 1), at(1, 5), at(2, 5), LANTERN],
      [at(5, 3), at(3, 3), at(3, 5), at(2, 5), LANTERN],
    ],
    spots: [at(0, 2), at(2, 1), at(2, 3), at(4, 4), at(0, 4), at(1, 6), at(3, 6)],
    startEmbers: 140,
    waves: [
      onPaths([0, 1], [g('wisp', 5, 1.2)]),
      onPaths([0, 1], [g('moth', 5, 0.8)]),
      [g('blob', 3, 2.5, 0, 0), g('wisp', 8, 0.8, 0, 1)],
      onPaths([0, 1], [g('shade', 2, 3), g('wisp', 5, 0.8, 2)]),
      onPaths([0, 1], [g('moth', 8, 0.6)]),
      [g('blob', 5, 2, 0, 1), g('shade', 3, 2.5, 2, 0)],
      onPaths([0, 1], [g('wisp', 10, 0.5), g('moth', 4, 0.6, 4)]),
      onPaths([0, 1], [g('blob', 3, 2.4), g('shade', 2, 3, 3)]),
      onPaths([0, 1], [g('moth', 10, 0.45)]),
      [g('owl', 1, 1, 0, 0), g('owl', 1, 1, 6, 1), g('wisp', 12, 0.6, 2, 0)],
    ],
  },
  {
    id: 'emberwood',
    name: 'Emberwood',
    biome: 'emberwood',
    size: SIZE,
    lantern: LANTERN,
    // One entrance that forks into two routes, which meet again above the lantern.
    paths: [
      [at(2, -1), at(2, 1), at(0, 1), at(0, 4), at(1, 4), at(1, 6), at(2, 6), LANTERN],
      [at(2, -1), at(2, 1), at(4, 1), at(4, 3), at(3, 3), at(3, 6), at(2, 6), LANTERN],
    ],
    spots: [at(1, 2), at(3, 2), at(1, 3), at(2, 4), at(0, 5), at(4, 4), at(1, 7), at(3, 7)],
    startEmbers: 160,
    waves: [
      onPaths([0, 1], [g('wisp', 6, 1)]),
      onPaths([0, 1], [g('moth', 6, 0.7)]),
      onPaths([0, 1], [g('blob', 2, 2.5), g('wisp', 6, 0.7, 2)]),
      onPaths([1, 0], [g('shade', 3, 2.5)]),
      onPaths([0, 1], [g('moth', 10, 0.5)]),
      onPaths([0, 1], [g('blob', 4, 2), g('shade', 2, 3, 4)]),
      onPaths([0, 1], [g('wisp', 14, 0.45)]),
      onPaths([1, 0], [g('blob', 5, 1.8), g('moth', 6, 0.5, 3)]),
      onPaths([0, 1], [g('shade', 4, 2), g('wisp', 10, 0.5, 2)]),
      [g('owl', 1, 1, 0, 0), g('owl', 1, 1, 4, 1), g('blob', 6, 1.5, 2, 0), g('moth', 10, 0.5, 2, 1)],
    ],
  },
  {
    id: 'longNight',
    name: 'The Long Night',
    biome: 'longNight',
    size: SIZE,
    lantern: LANTERN,
    // The top entrance forks and a third route comes in from the side near the lantern, ending with The Long Night itself.
    paths: [
      [at(2, -1), at(2, 1), at(0, 1), at(0, 3), at(1, 3), at(1, 5), at(2, 5), LANTERN],
      [at(2, -1), at(2, 1), at(4, 1), at(4, 3), at(3, 3), at(3, 5), at(2, 5), LANTERN],
      [at(5, 5), at(4, 5), at(4, 7), at(2, 7), LANTERN],
    ],
    spots: [at(1, 2), at(3, 2), at(2, 3), at(2, 4), at(0, 4), at(4, 4), at(1, 6), at(3, 6)],
    startEmbers: 180,
    waves: [
      onPaths([0, 1], [g('wisp', 8, 0.8)]),
      onPaths([0, 2], [g('moth', 8, 0.6)]),
      onPaths([0, 1, 2], [g('blob', 2, 2.5)]),
      onPaths([0, 1], [g('shade', 3, 2.2), g('moth', 6, 0.5, 3)]),
      onPaths([0, 1, 2], [g('wisp', 10, 0.5)]),
      onPaths([0, 2], [g('blob', 4, 1.8), g('shade', 2, 2.5, 4)]),
      onPaths([0, 1, 2], [g('moth', 10, 0.4)]),
      [g('owl', 1, 1, 0, 0), g('owl', 1, 1, 9, 1), g('owl', 1, 1, 18, 0)],
      onPaths([0, 1, 2], [g('blob', 4, 1.6), g('shade', 3, 2, 2), g('wisp', 8, 0.5, 4)]),
      [g('longNight', 1, 1, 0, 0), g('moth', 12, 0.5, 4, 1), g('moth', 8, 0.6, 14, 2)],
    ],
  },
];

/** Levels open in order: each one once the level before it has been beaten. */
export const levelOpen = (index: number, stars: Record<string, number>) => index === 0 || (stars[LEVELS[index - 1].id] ?? 0) > 0;
