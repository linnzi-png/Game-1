import { LEVELS } from '../td/levels';
import { ENEMIES, LANTERN_LIGHT, PULSE_COOLDOWN, type Point, pathLength, pointAt, SELL_REFUND, starsFor, type TowerKind, TOWERS } from '../td/rules';
import { pathTiles, TILE } from '../td/tiles';
import { build, newLevel, pulse, sell, sellValue, stars, startWave, steamUnlocked, step, type TdState, upgrade, upgradeCost } from '../td/td';

const woodland = LEVELS[0];

function play(s: TdState, seconds: number) {
  for (let t = 0; t < seconds && (s.phase === 'build' || s.phase === 'wave'); t += 1 / 30) step(s, 1 / 30);
}

/** Play every wave, calling each one as soon as the last is cleared. */
function playAll(s: TdState) {
  for (let guard = 0; guard < 50 && (s.phase === 'build' || s.phase === 'wave'); guard++) {
    if (s.phase === 'build') startWave(s);
    play(s, 240);
  }
}

function distToSegment(p: Point, a: Point, b: Point) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

describe('levels', () => {
  test('there are four, one per biome, as Linnzi chose', () => {
    expect(LEVELS.map((l) => l.biome)).toEqual(['woodland', 'frozen', 'emberwood', 'longNight']);
  });

  test.each(LEVELS.map((l) => [l.name, l] as const))('%s: every path ends at the lantern and no build spot sits on a path', (_, l) => {
    for (const p of l.paths) expect(p[p.length - 1]).toEqual(l.lantern);
    for (const spot of l.spots) {
      expect(spot.x).toBeGreaterThan(0);
      expect(spot.x).toBeLessThan(l.size.w);
      for (const p of l.paths) for (let i = 1; i < p.length; i++) expect(distToSegment(spot, p[i - 1], p[i])).toBeGreaterThanOrEqual(30);
    }
    for (const w of l.waves) for (const g of w) expect(g.path).toBeLessThan(l.paths.length);
  });

  test('later levels branch: Emberwood and The Long Night have routes that share an entrance', () => {
    for (const l of [LEVELS[2], LEVELS[3]]) {
      const starts = l.paths.map((p) => `${p[0].x},${p[0].y}`);
      expect(new Set(starts).size).toBeLessThan(starts.length);
    }
  });
});

describe('map tiles', () => {
  const key = (l: (typeof LEVELS)[number]) => [...new Set(pathTiles(l).map((t) => `${t.shape} ${t.open.join('')}`))].sort();

  test('each level needs only these path tiles', () => {
    expect(Object.fromEntries(LEVELS.map((l) => [l.id, key(l)]))).toEqual({
      woodland: ['corner ES', 'corner NE', 'corner NW', 'corner SW', 'lantern N', 'straight EW', 'straight NS'],
      frozen: ['corner ES', 'corner NE', 'corner NW', 'corner SW', 'junction ESW', 'lantern N', 'straight EW', 'straight NS'],
      emberwood: ['corner ES', 'corner NE', 'corner NW', 'corner SW', 'junction ESW', 'junction NEW', 'lantern N', 'straight EW', 'straight NS'],
      longNight: ['corner ES', 'corner NE', 'corner NW', 'corner SW', 'junction ESW', 'junction NES', 'junction NEW', 'lantern N', 'straight EW', 'straight NS'],
    });
  });

  test.each(LEVELS.map((l) => [l.name, l] as const))('%s: neighbouring path tiles always connect, and no build spot shares a tile with the path', (_, l) => {
    const tiles = new Map(pathTiles(l).map((t) => [`${t.col},${t.row}`, t]));
    const next = { N: [0, -1, 'S'], E: [1, 0, 'W'], S: [0, 1, 'N'], W: [-1, 0, 'E'] } as const;
    for (const t of tiles.values())
      for (const side of t.open) {
        const [dx, dy, back] = next[side];
        const other = tiles.get(`${t.col + dx},${t.row + dy}`);
        if (other) expect(other.open).toContain(back);
        else expect(t.entry).toBe(side);
      }
    for (const p of l.spots) expect(tiles.has(`${p.x / TILE - 0.5},${p.y / TILE - 0.5}`)).toBe(false);
    expect(new Set(l.spots.map((p) => `${p.x},${p.y}`)).size).toBe(l.spots.length);
  });
});

describe('path geometry', () => {
  const path = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 50 },
  ];
  test('length and points along it', () => {
    expect(pathLength(path)).toBe(150);
    expect(pointAt(path, 120)).toEqual({ x: 100, y: 20 });
    expect(pointAt(path, 999)).toEqual({ x: 100, y: 50 });
  });
});

describe('towers', () => {
  test('building costs embers and needs an empty spot', () => {
    const s = newLevel(woodland);
    const t = build(s, 0, 'red');
    expect(t?.level).toBe(1);
    expect(s.embers).toBe(woodland.startEmbers - TOWERS.red.cost[0]);
    expect(build(s, 0, 'blue')).toBeNull();
  });

  test('you cannot build without enough embers', () => {
    const s = newLevel(woodland);
    s.embers = TOWERS.blue.cost[0] - 1;
    expect(build(s, 1, 'blue')).toBeNull();
  });

  test('Steam Fusion is locked until Frozen Hollow is beaten', () => {
    expect(build(newLevel(woodland), 0, 'steam')).toBeNull();
    expect(build(newLevel(woodland, { steamUnlocked: true }), 0, 'steam')?.kind).toBe('steam');
    expect(steamUnlocked({ woodland: 3 })).toBe(false);
    expect(steamUnlocked({ woodland: 3, frozen: 1 })).toBe(true);
  });

  test('three upgrade levels, then no more', () => {
    const s = newLevel(woodland);
    s.embers = 1000;
    const t = build(s, 0, 'blue')!;
    expect(upgrade(s, t.id)).toBe(true);
    expect(upgrade(s, t.id)).toBe(true);
    expect(t.level).toBe(3);
    expect(upgradeCost(t)).toBeNull();
    expect(upgrade(s, t.id)).toBe(false);
    expect(t.spent).toBe(TOWERS.blue.cost.reduce((a, b) => a + b, 0));
  });

  test('selling gives back part of everything spent and frees the spot', () => {
    const s = newLevel(woodland);
    s.embers = 1000;
    const t = build(s, 2, 'red')!;
    upgrade(s, t.id);
    const before = s.embers;
    expect(sellValue(t)).toBe(Math.floor((TOWERS.red.cost[0] + TOWERS.red.cost[1]) * SELL_REFUND));
    expect(sell(s, t.id)).toBe(true);
    expect(s.embers).toBe(before + sellValue(t));
    expect(build(s, 2, 'blue')).not.toBeNull();
  });

  test('Blue Flame slows what it hits', () => {
    const s = newLevel(woodland);
    build(s, 0, 'blue');
    startWave(s);
    play(s, 6);
    expect(s.enemies.some((e) => e.slowUntil > s.time)).toBe(true);
  });

  test('Steam Fusion hits several enemies at once', () => {
    const s = newLevel(woodland, { steamUnlocked: true });
    build(s, 0, 'steam');
    startWave(s);
    // Bunch the first wave together so one blast reaches more than one.
    s.level = { ...s.level, waves: [[{ kind: 'blob', count: 3, gap: 0.05, delay: 0, path: 0 }], ...s.level.waves.slice(1)] };
    s.spawned = [0];
    play(s, 6);
    const hurt = s.enemies.filter((e) => e.hp < e.maxHp).length;
    expect(hurt).toBeGreaterThanOrEqual(2);
  });
});

describe('waves, Fuzzy Sprite and stars', () => {
  test('a wave only starts when called, and the next waits until it is cleared', () => {
    const s = newLevel(woodland);
    play(s, 5);
    expect(s.enemies).toHaveLength(0);
    expect(startWave(s)).toBe(true);
    expect(startWave(s)).toBe(false);
    play(s, 3);
    expect(s.enemies.length).toBeGreaterThan(0);
  });

  test('with no towers the enemies reach the lantern and the level is lost', () => {
    const s = newLevel(woodland);
    playAll(s);
    expect(s.phase).toBe('lost');
    expect(stars(s)).toBe(0);
  });

  test('a sensible defence wins Enchanted Woodland, and clearing waves pays embers', () => {
    const s = newLevel(woodland);
    build(s, 1, 'red');
    build(s, 3, 'blue');
    // Spend the embers between waves on more towers and upgrades, in a fixed order.
    const plan: (() => unknown)[] = [
      () => build(s, 2, 'red'),
      () => build(s, 4, 'red'),
      () => upgrade(s, s.towers[0].id),
      () => build(s, 5, 'blue'),
      () => upgrade(s, s.towers[2].id),
      () => upgrade(s, s.towers[0].id),
      () => upgrade(s, s.towers[1].id),
      () => build(s, 0, 'red'),
    ];
    for (let guard = 0; guard < 50 && (s.phase === 'build' || s.phase === 'wave'); guard++) {
      while (plan.length && s.phase === 'build' && plan[0]()) plan.shift();
      if (s.phase === 'build') startWave(s);
      play(s, 240);
    }
    expect(s.phase).toBe('won');
    expect(s.kills).toBeGreaterThan(50);
    expect(stars(s)).toBeGreaterThanOrEqual(1);
  });

  test('Fuzzy Sprite gathers every dropped ember by the end of a wave', () => {
    const s = newLevel(woodland);
    build(s, 0, 'red');
    build(s, 1, 'blue');
    const kills = () => s.kills;
    startWave(s);
    play(s, 240);
    expect(s.phase).toBe('build');
    expect(s.piles).toHaveLength(0);
    expect(kills()).toBe(woodland.waves[0][0].count);
    expect(s.embers).toBe(woodland.startEmbers - 100 + kills() * ENEMIES.wisp.embers);
  });

  test('Lantern Pulse pushes nearby enemies back and stuns them, then cools down', () => {
    const s = newLevel(woodland);
    startWave(s);
    play(s, 1);
    const e = s.enemies[0];
    e.dist = pathLength(woodland.paths[0]) - 40;
    step(s, 0);
    const before = e.dist;
    expect(pulse(s)).toBe(true);
    expect(e.dist).toBeLessThan(before);
    expect(e.stunUntil).toBeGreaterThan(s.time);
    expect(pulse(s)).toBe(false);
    play(s, PULSE_COOLDOWN + 0.1);
    expect(s.time).toBeGreaterThanOrEqual(s.pulseReadyAt);
  });

  test.each([
    ['wisp', 120],
    ['owl', 30],
    ['longNight', 30],
  ] as const)('Lantern Pulse moves a %s back %i and stuns it for 1.5 seconds', (kind, push) => {
    const s = newLevel(woodland);
    startWave(s);
    play(s, 1);
    const e = s.enemies[0];
    e.kind = kind;
    e.dist = pathLength(woodland.paths[0]) - 40;
    step(s, 0);
    const before = e.dist;
    pulse(s);
    expect(before - e.dist).toBeCloseTo(push);
    expect(e.stunUntil - s.time).toBeCloseTo(1.5);
  });

  test('Lantern Pulse is ready again after 25 seconds and never heals', () => {
    const s = newLevel(woodland);
    s.light = 40;
    pulse(s);
    expect(s.light).toBe(40);
    play(s, 24.9);
    expect(pulse(s)).toBe(false);
    play(s, 0.2);
    expect(pulse(s)).toBe(true);
  });

  test('stars come from the light left', () => {
    expect(starsFor(1)).toBe(3);
    expect(starsFor(0.9)).toBe(3);
    expect(starsFor(0.89)).toBe(2);
    expect(starsFor(0.5)).toBe(2);
    expect(starsFor(0.49)).toBe(1);
    expect(starsFor(0.2)).toBe(1);
    expect(starsFor(0)).toBe(0);
    expect(LANTERN_LIGHT).toBe(100);
  });
});

describe('balance', () => {
  /** A simple player: fills the spots in the order given, then upgrades the weakest tower, and pulses when enemies get close. */
  function simplePlayer(level: (typeof LEVELS)[number], kinds: TowerKind[], order = level.spots.map((_, i) => i)) {
    const s = newLevel(level);
    const spend = () => {
      for (;;) {
        const n = s.towers.length;
        if (n < level.spots.length ? !build(s, order[n], kinds[n % kinds.length]) : !upgrade(s, [...s.towers].sort((a, b) => a.level - b.level)[0].id)) return;
      }
    };
    for (let t = 0; t < 60 * 900 && (s.phase === 'build' || s.phase === 'wave'); t++) {
      if (t % 30 === 0) spend();
      if (s.phase === 'build') startWave(s);
      if (s.enemies.some((e) => Math.hypot(e.x - level.lantern.x, e.y - level.lantern.y) < 120)) pulse(s);
      step(s, 1 / 60);
    }
    return s;
  }

  test.each(LEVELS.map((l) => [l.name, l] as const))('%s can be beaten without Steam Fusion by a simple player', (_, l) => {
    // The Long Night's side entrance is close to the lantern, so its guard towers come first.
    const order = l.id === 'longNight' ? [7, 5, 2, 3, 0, 1, 6, 4] : undefined;
    expect(simplePlayer(l, ['red', 'red', 'blue'], order).phase).toBe('won');
  });
});
