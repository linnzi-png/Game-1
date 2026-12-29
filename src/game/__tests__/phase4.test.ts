import { BREAKABLE, CELL, cellScenery, COLLIDERS, distanceToSolid, type PropKind, type Placed, pushOutOfSolids } from '../scenery';
import {
  AMBUSH_AT,
  biomeAt,
  BIOMES,
  blueDamage,
  CHEST_OPEN_RADIUS,
  CHEST_OPEN_SECONDS,
  dropChest,
  ELITE_HP,
  LANTERN_RADIUS,
  makeEnemy,
  MAX_CHESTS,
  newRun,
  openChest,
  PORTAL_WARN,
  redDamage,
  type RunState,
  step,
  SURGE_MUL,
} from '../sim';

function quietRun(seed = 7): RunState {
  const s = newRun(seed);
  s.spawnTimer = 1e9;
  return s;
}

/** The first cell (scanning outward) holding a prop of this kind. */
function findProp(kind: PropKind): Placed<PropKind> {
  for (let n = 1; n < 60; n++)
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const p = cellScenery(i, j).prop;
        if (p?.kind === kind) return p;
      }
  throw new Error(`no ${kind}`);
}

describe('obstacles', () => {
  it('stop the lantern at rocks and logs', () => {
    for (const kind of ['boulder', 'log', 'crystals'] as PropKind[]) {
      const p = findProp(kind);
      const c = COLLIDERS[kind]!;
      const s = quietRun();
      s.flames = [];
      // Start just above the solid base and drive straight down into it.
      s.lantern.x = p.x;
      s.lantern.y = p.y + c.dy - c.r - LANTERN_RADIUS - 40;
      for (let i = 0; i < 240; i++) step(s, 1 / 60, { x: 0, y: 1 });
      expect(distanceToSolid(p, s.lantern.x, s.lantern.y)).toBeGreaterThanOrEqual(LANTERN_RADIUS - 0.5);
    }
  });

  it('let the lantern through once a crystal is broken', () => {
    const p = findProp('crystals');
    const gone = { [p.key]: true } as Record<string, true>;
    const at = pushOutOfSolids(p.x, p.y + COLLIDERS.crystals!.dy, LANTERN_RADIUS, gone);
    expect(at).toEqual({ x: p.x, y: p.y + COLLIDERS.crystals!.dy });
  });

  it('never trap the lantern: every cell edge leaves a lane wider than the lantern', () => {
    for (let i = -40; i <= 40; i++)
      for (let j = -40; j <= 40; j++) {
        const p = cellScenery(i, j).prop;
        if (!p || !COLLIDERS[p.kind]) continue;
        // Walk each edge of this cell: a lantern there touches nothing solid.
        for (let k = 0; k <= 20; k++) {
          const t = (k / 20) * CELL;
          for (const [x, y] of [
            [i * CELL + t, j * CELL],
            [i * CELL + t, (j + 1) * CELL],
            [i * CELL, j * CELL + t],
            [(i + 1) * CELL, j * CELL + t],
          ])
            expect(distanceToSolid(p, x, y)).toBeGreaterThan(LANTERN_RADIUS);
        }
      }
  });

  it('make walking shadows go round them, while moths fly over', () => {
    const p = findProp('boulder');
    const base = { x: p.x, y: p.y + COLLIDERS.boulder!.dy };
    for (const kind of ['wisp', 'moth'] as const) {
      const s = quietRun();
      s.flames = [];
      s.lantern.x = base.x;
      s.lantern.y = base.y + 200;
      const e = makeEnemy(s, kind, base.x, base.y - 120);
      e.hp = e.maxHp = 1e6;
      s.enemies.push(e);
      let inside = false;
      for (let i = 0; i < 60 * 20 && s.lantern.light === 100; i++) {
        step(s, 1 / 60);
        if (distanceToSolid(p, e.x, e.y) < -5) inside = true;
      }
      if (kind === 'wisp') expect(inside).toBe(false);
      expect(s.lantern.light).toBeLessThan(100); // it still got there
    }
  });
});

describe('breakables', () => {
  function flameOn(s: RunState, x: number, y: number) {
    // Lead red flame orbits at LEAD_RADIUS; put the lantern so the flame sweeps through (x, y).
    s.lantern.x = x - 120;
    s.lantern.y = y;
  }

  it('crystals break under flames and drop embers', () => {
    const p = findProp('crystals');
    const s = quietRun();
    flameOn(s, p.x, p.y + COLLIDERS.crystals!.dy);
    // Keep the lantern still; let the flame circle a few times.
    for (let i = 0; i < 60 * 8 && !s.broken[p.key]; i++) step(s, 1 / 60);
    expect(s.broken[p.key]).toBe(true);
    expect(s.embers.length).toBeGreaterThanOrEqual(BREAKABLE.crystals!.embers - 1);
  });

  it('rune pots break on the first hit', () => {
    const p = findProp('pot');
    const s = quietRun();
    flameOn(s, p.x, p.y - 22);
    for (let i = 0; i < 60 * 4 && !s.broken[p.key]; i++) step(s, 1 / 60);
    expect(s.broken[p.key]).toBe(true);
    expect(s.propHp[p.key]).toBeUndefined();
  });
});

describe('portals', () => {
  it('ambushes send a pack with one elite', () => {
    const s = quietRun();
    s.time = AMBUSH_AT[0] - 0.01;
    for (let t = 0; t <= PORTAL_WARN + 0.05; t += 0.02) step(s, 0.02);
    expect(s.enemies.length).toBe(5);
    const elite = s.enemies.filter((e) => e.elite);
    expect(elite).toHaveLength(1);
    const plain = makeEnemy(s, elite[0].kind, 0, 0);
    expect(elite[0].maxHp).toBeCloseTo(plain.maxHp * ELITE_HP, 0);
  });
});

describe('chests', () => {
  it('a mini-boss always leaves a chest, and the lantern opens it by coming close', () => {
    const s = quietRun();
    s.flames = [];
    const owl = makeEnemy(s, 'owl', 300, 0);
    owl.hp = 0.01;
    owl.burn = 1;
    owl.callTimer = 1e9;
    s.enemies.push(owl);
    s.xpToNext = 1e9; // its embers must not pause the run for a level-up
    step(s, 1 / 60);
    expect(s.chests).toHaveLength(1);
    expect(s.chests[0].rarity).not.toBe('common');
    s.lantern.x = 300 - CHEST_OPEN_RADIUS + 1;
    step(s, 1 / 60);
    expect(s.chests[0].openedAt).toBeGreaterThan(0);
    expect(s.lastReward?.rarity).toBe(s.chests[0].rarity);
    for (let t = 0; t < CHEST_OPEN_SECONDS + 0.1; t += 0.05) step(s, 0.05);
    expect(s.chests).toHaveLength(0);
  });

  it('never piles up more than a few closed chests', () => {
    const s = quietRun();
    for (let i = 0; i < 10; i++) dropChest(s, 1000 + i * 10, 1000, 'enemy');
    expect(s.chests).toHaveLength(MAX_CHESTS);
  });

  it('rewards match the rarity', () => {
    const rare = quietRun();
    openChest(rare, 'rare');
    expect(redDamage(rare)).toBeCloseTo(10 * SURGE_MUL);

    const epic = quietRun();
    const before = Object.values(epic.cards).reduce((a, b) => a + b, 0);
    openChest(epic, 'epic');
    expect(Object.values(epic.cards).reduce((a, b) => a + b, 0)).toBe(before + 1);

    for (let seed = 1; seed < 30; seed++) {
      const leg = quietRun(seed);
      leg.lantern.light = 10;
      const text = openChest(leg, 'legendary');
      const cards = Object.values(leg.cards).reduce((a, b) => a + b, 0);
      if (text === 'Full light!') expect(leg.lantern.light).toBe(leg.lantern.maxLight);
      else if (text === 'Extra life!') expect(leg.cards.revive).toBe(1);
      else expect(cards).toBe(2);
    }

    const common = quietRun();
    common.lantern.light = 10;
    const t = openChest(common, 'common');
    if (t === '+6 embers') expect(common.embersCollected).toBe(6);
    else {
      expect(t).toBe('2 Light Essences');
      expect(common.essences).toHaveLength(2);
    }
  });
});

describe('biomes', () => {
  it('run in order through the night', () => {
    expect(BIOMES.map((b) => b.id)).toEqual(['woodland', 'frost', 'ember', 'longNight']);
    expect(biomeAt(0).id).toBe('woodland');
    expect(biomeAt(BIOMES[1].from).id).toBe('frost');
    expect(biomeAt(BIOMES[3].from + 1).id).toBe('longNight');
  });

  it('boost ice in Frozen Hollow and fire in Emberwood', () => {
    const s = quietRun();
    const baseRed = redDamage(s);
    const baseBlue = blueDamage(s);
    s.time = BIOMES[1].from + 1;
    expect(blueDamage(s)).toBeGreaterThan(baseBlue);
    expect(redDamage(s)).toBe(baseRed);
    s.time = BIOMES[2].from + 1;
    expect(redDamage(s)).toBeGreaterThan(baseRed);
    expect(blueDamage(s)).toBe(baseBlue);
  });
});
