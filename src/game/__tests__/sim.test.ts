import {
  type Enemy,
  ENEMY_CONTACT_DAMAGE,
  FIRST_LEVEL_XP,
  LEAD_RADIUS,
  MOVE_SPEED,
  RUN_LENGTH,
  type RunState,
  chooseCard,
  flamePositions,
  newRun,
  redDamage,
  rollChoices,
  step,
  swapLead,
} from '../sim';

function enemyAt(s: RunState, x: number, y: number, hp = 20): Enemy {
  const e: Enemy = { id: s.nextId++, x, y, hp, maxHp: hp, slow: 0, burn: 0, hitFlash: 0, redCooldown: 0, blueCooldown: 0 };
  s.enemies.push(e);
  return e;
}

/** A run with spawning switched off so each test controls every enemy. */
function quietRun(): RunState {
  const s = newRun(42);
  s.spawnTimer = 1e9;
  return s;
}

it('starts with only Red Flame, full light, and playing', () => {
  const s = newRun(1);
  expect(s.flames).toEqual(['red']);
  expect(s.lantern.light).toBe(100);
  expect(s.status).toBe('playing');
});

it('spawns enemies over time', () => {
  const s = newRun(1);
  for (let i = 0; i < 60; i++) step(s, 0.05);
  expect(s.enemies.length).toBe(2);
});

it('moves enemies toward the lantern', () => {
  const s = quietRun();
  const e = enemyAt(s, 300, 0);
  step(s, 1);
  expect(e.x).toBeCloseTo(262, 0);
  expect(e.y).toBe(0);
});

it('moves the lantern in the drag direction at a fixed speed', () => {
  const s = quietRun();
  step(s, 1, { x: 0, y: -5 });
  expect(s.lantern.x).toBeCloseTo(0);
  expect(s.lantern.y).toBeCloseTo(-MOVE_SPEED);
});

it('Red Flame damages an enemy it touches, sets it alight, and drops an ember on a kill', () => {
  const s = quietRun();
  const red = flamePositions(s)[0];
  const e = enemyAt(s, red.x, red.y, 100);
  step(s, 0.001);
  expect(e.hp).toBeCloseTo(100 - redDamage(s), 0);
  expect(e.burn).toBeGreaterThan(0);

  const weak = enemyAt(s, red.x, red.y, 1);
  weak.redCooldown = 0;
  step(s, 0.001);
  expect(s.enemies.includes(weak)).toBe(false);
  expect(s.kills).toBe(1);
  expect(s.embers.length).toBe(1);
});

it('an enemy reaching the lantern costs light and drops no ember', () => {
  const s = quietRun();
  enemyAt(s, 10, 0);
  step(s, 0.01);
  expect(s.lantern.light).toBe(100 - ENEMY_CONTACT_DAMAGE);
  expect(s.enemies).toHaveLength(0);
  expect(s.embers).toHaveLength(0);
  expect(s.kills).toBe(0);
});

it('an enemy that burns to death as it reaches the lantern costs no light and still gives its ember', () => {
  const s = quietRun();
  const e = enemyAt(s, 45.8, 0, 0.05);
  e.burn = 0.5;
  step(s, 1 / 60);
  expect(s.lantern.light).toBe(100);
  expect(s.kills).toBe(1);
  // The ember lands beside the lantern, so it is dropped and collected in the same step.
  expect(s.embers.length + s.xp).toBe(1);
});

it('the run is lost when the light runs out', () => {
  const s = quietRun();
  s.lantern.light = ENEMY_CONTACT_DAMAGE;
  enemyAt(s, 5, 0);
  step(s, 0.01);
  expect(s.status).toBe('lost');
  step(s, 1);
  expect(s.time).toBeCloseTo(0.01);
});

it('the run is won at dawn', () => {
  const s = quietRun();
  s.time = RUN_LENGTH - 0.01;
  step(s, 0.02);
  expect(s.status).toBe('won');
});

it('collecting embers fills the bar and the first level-up offers Blue Flame', () => {
  const s = quietRun();
  for (let i = 0; i < FIRST_LEVEL_XP; i++) s.embers.push({ id: s.nextId++, x: 60, y: 0 });
  step(s, 0.1); // pulled in
  step(s, 0.1); // collected
  expect(s.status).toBe('choosing');
  expect(s.level).toBe(2);
  expect(s.choices[0]).toBe('blueFlame');
  expect(s.choices).toHaveLength(3);
  expect(s.choices).not.toContain('deepFreeze');
});

it('embers outside magnet reach stay put', () => {
  const s = quietRun();
  s.embers.push({ id: 99, x: 400, y: 0 });
  step(s, 0.5);
  expect(s.embers[0].x).toBe(400);
});

it('choosing Blue Flame adds her and resumes play', () => {
  const s = quietRun();
  s.status = 'choosing';
  s.choices = ['blueFlame', 'biggerFlames', 'emberMagnet'];
  chooseCard(s, 'blueFlame');
  expect(s.flames).toEqual(['red', 'blue']);
  expect(s.status).toBe('playing');
  expect(rollChoices(s)).not.toContain('blueFlame');
});

it('ignores a card that was not offered', () => {
  const s = quietRun();
  s.status = 'choosing';
  s.choices = ['biggerFlames', 'emberMagnet'];
  chooseCard(s, 'brighterLantern');
  expect(s.cards.brighterLantern).toBe(0);
  expect(s.status).toBe('choosing');
});

it('Brighter Lantern raises max light and heals', () => {
  const s = quietRun();
  s.lantern.light = 50;
  s.status = 'choosing';
  s.choices = ['brighterLantern'];
  chooseCard(s, 'brighterLantern');
  expect(s.lantern.maxLight).toBe(120);
  expect(s.lantern.light).toBe(80);
});

it('Blue Flame slows an enemy she touches', () => {
  const s = quietRun();
  s.flames = ['red', 'blue'];
  s.cards.blueFlame = 1;
  const blue = flamePositions(s)[1];
  const e = enemyAt(s, blue.x, blue.y, 100);
  step(s, 0.001);
  expect(e.slow).toBeGreaterThan(0);
  expect(e.hp).toBeCloseTo(96, 0);
});

it('tapping Fuzzy Sprite swaps the lead flame, with a cooldown', () => {
  const s = quietRun();
  expect(swapLead(s)).toBe(false); // only one flame yet
  s.flames = ['red', 'blue'];
  expect(swapLead(s)).toBe(true);
  expect(s.lead).toBe('blue');
  expect(swapLead(s)).toBe(false);
  step(s, 2);
  expect(swapLead(s)).toBe(true);
  expect(s.lead).toBe('red');
});

it('the lead flame orbits on the wide ring', () => {
  const s = quietRun();
  s.flames = ['red', 'blue'];
  s.lead = 'blue';
  const [red, blue] = flamePositions(s);
  expect(Math.hypot(blue.x, blue.y)).toBeCloseTo(LEAD_RADIUS);
  expect(Math.hypot(red.x, red.y)).toBeLessThan(LEAD_RADIUS);
});

it('is repeatable with the same seed', () => {
  const a = newRun(7);
  const b = newRun(7);
  for (let i = 0; i < 200; i++) {
    step(a, 0.05);
    step(b, 0.05);
  }
  expect(a.enemies.map((e) => [e.x, e.y])).toEqual(b.enemies.map((e) => [e.x, e.y]));
});
