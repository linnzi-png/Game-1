import {
  type Enemy,
  type EnemyKind,
  ENEMIES,
  LONG_NIGHT_AT,
  LONG_NIGHT_DRAIN,
  OWL_AT,
  PORTAL_WARN,
  OWL_CIRCLE_RADIUS,
  SHADE_DRAIN,
  SHADE_RANGE,
  type RunState,
  bossOnField,
  flamePositions,
  makeEnemy,
  newRun,
  redDamage,
  rollChoices,
  steamDamage,
  step,
} from '../sim';

function enemyAt(s: RunState, kind: EnemyKind, x: number, y: number, hp?: number): Enemy {
  const e = makeEnemy(s, kind, x, y);
  if (hp !== undefined) {
    e.hp = hp;
    e.maxHp = hp;
  }
  s.enemies.push(e);
  return e;
}

/** No spawning and no bosses unless a test asks for them. */
function quietRun(): RunState {
  const s = newRun(42);
  s.spawnTimer = 1e9;
  return s;
}

/** Park the flames far from (x, y) so they can't touch an enemy there. */
function flamesAway(s: RunState) {
  s.flames = [];
}

it('Dark Moth is faster than a wisp and weaves off the straight line', () => {
  const s = quietRun();
  flamesAway(s);
  const moth = enemyAt(s, 'moth', 400, 0);
  const wisp = enemyAt(s, 'wisp', 0, 400);
  let maxOff = 0;
  for (let i = 0; i < 60; i++) {
    step(s, 1 / 60);
    maxOff = Math.max(maxOff, Math.abs(moth.y));
  }
  expect(400 - Math.hypot(moth.x, moth.y)).toBeGreaterThan(400 - Math.hypot(wisp.x, wisp.y));
  expect(maxOff).toBeGreaterThan(10);
  expect(Math.abs(wisp.x)).toBeLessThan(0.001);
});

it('Gloom Blob splits into two smaller blobs when it dies', () => {
  const s = quietRun();
  const red = flamePositions(s)[0];
  const blob = enemyAt(s, 'blob', red.x, red.y, 1);
  step(s, 0.001);
  expect(s.enemies.includes(blob)).toBe(false);
  const kids = s.enemies.filter((e) => e.kind === 'blobling');
  expect(kids).toHaveLength(2);
  expect(s.embers).toHaveLength(ENEMIES.blob.embers);
});

it('Smother Shade stops at range and drains light from there', () => {
  const s = quietRun();
  flamesAway(s);
  const shade = enemyAt(s, 'shade', SHADE_RANGE - 5, 0);
  step(s, 1);
  expect(shade.x).toBeCloseTo(SHADE_RANGE - 5);
  expect(s.lantern.light).toBeCloseTo(100 - SHADE_DRAIN, 5);
});

it('Hollow Owl comes out of a portal once, at its time', () => {
  const s = newRun(3);
  s.spawnTimer = 1e9;
  s.time = OWL_AT - 0.01;
  step(s, 0.02);
  expect(s.portals).toHaveLength(1);
  expect(s.enemies).toHaveLength(0);
  for (let t = 0; t < PORTAL_WARN; t += 0.02) step(s, 0.02);
  expect(s.enemies.filter((e) => e.kind === 'owl')).toHaveLength(1);
  expect(bossOnField(s)?.kind).toBe('owl');
  step(s, 0.02);
  expect(s.enemies.filter((e) => e.kind === 'owl')).toHaveLength(1);
});

it('Hollow Owl swoops at the lantern, takes light, then flies back out', () => {
  const s = quietRun();
  flamesAway(s);
  const owl = enemyAt(s, 'owl', OWL_CIRCLE_RADIUS, 0);
  owl.actTimer = 0.01;
  owl.callTimer = 1e9;
  let t = 0;
  while (owl.mode !== 'retreat' && t < 10) {
    step(s, 1 / 60);
    t += 1 / 60;
  }
  expect(owl.mode).toBe('retreat');
  expect(s.lantern.light).toBe(100 - ENEMIES.owl.contact);
  for (let i = 0; i < 120 && owl.mode === 'retreat'; i++) step(s, 1 / 60);
  expect(owl.mode).toBe('circle');
  expect(Math.hypot(owl.x, owl.y)).toBeGreaterThanOrEqual(OWL_CIRCLE_RADIUS);
});

it('Hollow Owl calls in three moths', () => {
  const s = quietRun();
  flamesAway(s);
  const owl = enemyAt(s, 'owl', OWL_CIRCLE_RADIUS, 0);
  owl.callTimer = 0.01;
  step(s, 0.02);
  expect(s.enemies.filter((e) => e.kind === 'moth')).toHaveLength(3);
});

it('The Long Night arrives at its time, drains light on the lantern, and sends wisps', () => {
  const s = newRun(5);
  s.spawnTimer = 1e9;
  s.time = LONG_NIGHT_AT - 0.01;
  for (let t = 0; t <= PORTAL_WARN + 0.02; t += 0.02) step(s, 0.02);
  const night = s.enemies.find((e) => e.kind === 'longNight')!;
  expect(night).toBeTruthy();
  expect(bossOnField(s)).toBe(night);

  const q = quietRun();
  flamesAway(q);
  const boss = enemyAt(q, 'longNight', 50, 0);
  boss.callTimer = 0.01;
  step(q, 0.5);
  expect(boss.x).toBe(50); // sitting on the lantern, not moving
  expect(q.lantern.light).toBeCloseTo(100 - LONG_NIGHT_DRAIN * 0.5, 5);
  expect(q.enemies.filter((e) => e.kind === 'wisp')).toHaveLength(2);
});

it("Blue Flame's second touch freezes a shadow, which then stops moving", () => {
  const s = quietRun();
  s.flames = ['blue'];
  s.lead = 'blue';
  s.cards.blueFlame = 1;
  const blue = flamePositions(s)[0];
  const e = enemyAt(s, 'wisp', blue.x, blue.y, 100);
  step(s, 0.001);
  expect(e.slow).toBeGreaterThan(0);
  expect(e.frozen).toBe(0);
  e.blueCooldown = 0;
  step(s, 0.001);
  expect(e.frozen).toBeGreaterThan(0);
  expect(s.bursts.some((b) => b.kind === 'ice')).toBe(true);
  s.flames = [];
  const { x, y } = e;
  step(s, 0.5);
  expect([e.x, e.y]).toEqual([x, y]);
});

it('bosses slow down but never freeze', () => {
  const s = quietRun();
  s.flames = ['blue'];
  s.lead = 'blue';
  const blue = flamePositions(s)[0];
  const owl = enemyAt(s, 'owl', blue.x, blue.y);
  owl.slow = 1;
  step(s, 0.001);
  expect(owl.frozen).toBe(0);
  expect(owl.slow).toBeGreaterThan(0);
});

it('Red Flame on a frozen shadow with Combo sets off a Steam Blast that hits neighbours', () => {
  const s = quietRun();
  s.cards.combo = 1;
  const red = flamePositions(s)[0];
  const target = enemyAt(s, 'wisp', red.x, red.y, 200);
  target.frozen = 1;
  const neighbour = enemyAt(s, 'wisp', red.x + 60, red.y, 200);
  neighbour.redCooldown = 99; // only the steam can reach it
  step(s, 0.001);
  expect(target.frozen).toBe(0);
  expect(target.hp).toBeCloseTo(200 - redDamage(s) - steamDamage(s), 0);
  expect(neighbour.hp).toBeCloseTo(200 - steamDamage(s), 0);
  expect(s.bursts.some((b) => b.kind === 'steam')).toBe(true);
});

it('without Combo, Red Flame only melts the ice', () => {
  const s = quietRun();
  const red = flamePositions(s)[0];
  const target = enemyAt(s, 'wisp', red.x, red.y, 200);
  target.frozen = 1;
  step(s, 0.001);
  expect(target.frozen).toBe(0);
  expect(target.hp).toBeCloseTo(200 - redDamage(s), 0);
  expect(s.bursts.some((b) => b.kind === 'steam')).toBe(false);
});

it('Revive relights the lantern once, then the next loss is final', () => {
  const s = quietRun();
  flamesAway(s);
  s.cards.revive = 1;
  s.lantern.light = 5;
  enemyAt(s, 'wisp', 10, 0);
  step(s, 0.001);
  expect(s.status).toBe('playing');
  expect(s.lantern.light).toBe(50);
  s.lantern.light = 5;
  enemyAt(s, 'wisp', 10, 0);
  step(s, 0.001);
  expect(s.status).toBe('lost');
});

it('Freeze Power and Combo need Blue Flame, and Revive is offered only until taken', () => {
  const s = quietRun();
  for (let i = 0; i < 40; i++) {
    const c = rollChoices(s);
    expect(c).not.toContain('deepFreeze');
    expect(c).not.toContain('combo');
  }
  s.cards.blueFlame = 1;
  const seen = new Set<string>();
  for (let i = 0; i < 80; i++) rollChoices(s).forEach((c) => seen.add(c));
  expect(seen.has('combo')).toBe(true);
  expect(seen.has('deepFreeze')).toBe(true);
  expect(seen.has('revive')).toBe(true);
  expect(seen.has('blueFlame')).toBe(false);
  s.cards.revive = 1;
  for (let i = 0; i < 40; i++) expect(rollChoices(s)).not.toContain('revive');
});

it('a boss drops a pile of embers', () => {
  const s = quietRun();
  const red = flamePositions(s)[0];
  enemyAt(s, 'owl', red.x, red.y, 1);
  step(s, 0.001);
  expect(s.embers).toHaveLength(ENEMIES.owl.embers);
  expect(bossOnField(s)).toBeNull();
});

it('counts every ember collected, across level-ups', () => {
  const s = quietRun();
  flamesAway(s);
  for (let i = 0; i < 5; i++) s.embers.push({ id: s.nextId++, x: 5, y: 0 });
  step(s, 0.001);
  expect(s.embersCollected).toBe(5);
});

it('records when Revive relit the lantern', () => {
  const s = quietRun();
  flamesAway(s);
  s.cards.revive = 1;
  s.time = 40;
  s.lantern.light = 1;
  enemyAt(s, 'wisp', 10, 0);
  step(s, 0.01);
  expect(s.revivedAt).toBeCloseTo(40.01);
});
