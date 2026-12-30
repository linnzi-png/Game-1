// The first four levels, one per biome (Linnzi, 2026-12-29). Paths get longer and branch as the levels go on.
// Map units: a 390 x 760 portrait map with the lantern near the bottom.
import type { Group, LevelDef } from './rules';
import type { EnemyKind } from '../sim';

const SIZE = { w: 390, h: 760 };
const LANTERN = { x: 195, y: 690 };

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
      [
        { x: 60, y: -20 },
        { x: 60, y: 160 },
        { x: 320, y: 160 },
        { x: 320, y: 380 },
        { x: 80, y: 380 },
        { x: 80, y: 560 },
        { x: 195, y: 560 },
        LANTERN,
      ],
    ],
    spots: [
      { x: 190, y: 90 },
      { x: 190, y: 250 },
      { x: 250, y: 290 },
      { x: 200, y: 470 },
      { x: 300, y: 500 },
      { x: 120, y: 280 },
    ],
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
      [
        { x: -20, y: 120 },
        { x: 140, y: 120 },
        { x: 140, y: 420 },
        { x: 195, y: 520 },
        LANTERN,
      ],
      [
        { x: 410, y: 260 },
        { x: 260, y: 260 },
        { x: 260, y: 420 },
        { x: 195, y: 520 },
        LANTERN,
      ],
    ],
    spots: [
      { x: 60, y: 200 },
      { x: 200, y: 190 },
      { x: 330, y: 340 },
      { x: 200, y: 360 },
      { x: 80, y: 480 },
      { x: 310, y: 480 },
      { x: 270, y: 600 },
    ],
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
    // One entrance that forks into a long and a short route.
    paths: [
      [
        { x: 195, y: -20 },
        { x: 195, y: 120 },
        { x: 60, y: 120 },
        { x: 60, y: 460 },
        { x: 195, y: 560 },
        LANTERN,
      ],
      [
        { x: 195, y: -20 },
        { x: 195, y: 120 },
        { x: 330, y: 120 },
        { x: 330, y: 300 },
        { x: 230, y: 300 },
        { x: 230, y: 460 },
        { x: 195, y: 560 },
        LANTERN,
      ],
    ],
    spots: [
      { x: 120, y: 60 },
      { x: 270, y: 60 },
      { x: 130, y: 230 },
      { x: 260, y: 200 },
      { x: 330, y: 400 },
      { x: 140, y: 400 },
      { x: 120, y: 600 },
      { x: 280, y: 610 },
    ],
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
    // Two entrances, one of which forks: three routes in all, ending with The Long Night itself.
    paths: [
      [
        { x: -20, y: 80 },
        { x: 120, y: 80 },
        { x: 120, y: 300 },
        { x: 40, y: 300 },
        { x: 40, y: 520 },
        { x: 195, y: 560 },
        LANTERN,
      ],
      [
        { x: 410, y: 80 },
        { x: 270, y: 80 },
        { x: 270, y: 260 },
        { x: 350, y: 260 },
        { x: 350, y: 520 },
        { x: 195, y: 560 },
        LANTERN,
      ],
      [
        { x: 410, y: 80 },
        { x: 270, y: 80 },
        { x: 270, y: 260 },
        { x: 195, y: 260 },
        { x: 195, y: 560 },
        LANTERN,
      ],
    ],
    spots: [
      { x: 195, y: 60 },
      { x: 60, y: 190 },
      { x: 330, y: 170 },
      { x: 120, y: 410 },
      { x: 270, y: 380 },
      { x: 120, y: 620 },
      { x: 280, y: 620 },
      { x: 195, y: 180 },
    ],
    startEmbers: 180,
    waves: [
      onPaths([0, 1], [g('wisp', 8, 0.8)]),
      onPaths([0, 2], [g('moth', 8, 0.6)]),
      onPaths([0, 1, 2], [g('blob', 2, 2.5)]),
      onPaths([0, 1], [g('shade', 3, 2.2), g('moth', 6, 0.5, 3)]),
      onPaths([0, 1, 2], [g('wisp', 10, 0.5)]),
      onPaths([0, 2], [g('blob', 4, 1.8), g('shade', 2, 2.5, 4)]),
      onPaths([0, 1, 2], [g('moth', 10, 0.4)]),
      [g('owl', 1, 1, 0, 0), g('owl', 1, 1, 3, 1), g('owl', 1, 1, 6, 2)],
      onPaths([0, 1, 2], [g('blob', 4, 1.6), g('shade', 3, 2, 2), g('wisp', 8, 0.5, 4)]),
      [g('longNight', 1, 1, 0, 2), g('moth', 12, 0.5, 4, 0), g('moth', 12, 0.5, 4, 1)],
    ],
  },
];
