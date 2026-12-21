/**
 * Last Lantern game rules: one run, stepped in fixed time slices.
 * Pure TypeScript with no React, so it can be tested directly.
 * World units are screen points; the lantern starts at (0, 0).
 */

export type FlameKind = 'red' | 'blue';
export type CardId = 'blueFlame' | 'biggerFlames' | 'deepFreeze' | 'emberMagnet' | 'brighterLantern';
export type Status = 'playing' | 'choosing' | 'lost' | 'won';

export interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  /** Seconds left of each effect. */
  slow: number;
  burn: number;
  hitFlash: number;
  /** Seconds before each flame can hit this enemy again. */
  redCooldown: number;
  blueCooldown: number;
}

export interface Ember {
  id: number;
  x: number;
  y: number;
}

export interface Burst {
  id: number;
  x: number;
  y: number;
  age: number;
}

export interface RunState {
  time: number;
  status: Status;
  lantern: { x: number; y: number; light: number; maxLight: number };
  flames: FlameKind[];
  lead: FlameKind;
  swapCooldown: number;
  orbitAngle: number;
  enemies: Enemy[];
  embers: Ember[];
  bursts: Burst[];
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  cards: Record<CardId, number>;
  choices: CardId[];
  spawnTimer: number;
  nextId: number;
  seed: number;
}

export const RUN_LENGTH = 180; // seconds of survival for dawn (a win)
export const LANTERN_RADIUS = 46;
export const MOVE_SPEED = 70;
export const SWAP_COOLDOWN = 1.5;
export const ORBIT_SPEED = 2.6; // radians per second
export const LEAD_RADIUS = 120;
export const TRAIL_RADIUS = 78;
export const FLAME_HIT_RADIUS = 30;
export const ENEMY_SPEED = 38;
export const ENEMY_CONTACT_DAMAGE = 10;
export const SPAWN_DISTANCE = 460;
export const EMBER_COLLECT_RADIUS = LANTERN_RADIUS;
export const EMBER_PULL_SPEED = 260;
export const FIRST_LEVEL_XP = 3;
export const MAX_CARD_LEVEL = 5;

export const CARD_INFO: Record<CardId, { title: string; text: string }> = {
  blueFlame: { title: 'Blue Flame', text: 'Blue Flame joins the fight. Her touch slows enemies down.' },
  biggerFlames: { title: 'Bigger Flames', text: 'Red Flame hits harder and burns longer.' },
  deepFreeze: { title: 'Deep Freeze', text: "Blue Flame's slow lasts longer and bites harder." },
  emberMagnet: { title: 'Ember Magnet', text: 'Fuzzy Sprite pulls in embers from further away.' },
  brighterLantern: { title: 'Brighter Lantern', text: 'More light, and the lantern heals a little.' },
};

/** Small seeded random generator (mulberry32) so runs and tests repeat exactly. */
export function random(state: RunState): number {
  state.seed = (state.seed + 0x6d2b79f5) | 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newRun(seed = Date.now()): RunState {
  return {
    time: 0,
    status: 'playing',
    lantern: { x: 0, y: 0, light: 100, maxLight: 100 },
    flames: ['red'],
    lead: 'red',
    swapCooldown: 0,
    orbitAngle: 0,
    enemies: [],
    embers: [],
    bursts: [],
    xp: 0,
    xpToNext: FIRST_LEVEL_XP,
    level: 1,
    kills: 0,
    cards: { blueFlame: 0, biggerFlames: 0, deepFreeze: 0, emberMagnet: 0, brighterLantern: 0 },
    choices: [],
    spawnTimer: 1,
    nextId: 1,
    seed,
  };
}

// ---- Derived numbers -------------------------------------------------------

export const redDamage = (s: RunState) => 10 * (1 + 0.4 * s.cards.biggerFlames);
export const burnSeconds = (s: RunState) => 1.5 + 0.5 * s.cards.biggerFlames;
export const BURN_DPS = 4;
export const blueDamage = () => 4;
export const slowSeconds = (s: RunState) => 1.5 + 0.5 * s.cards.deepFreeze;
export const slowFactor = (s: RunState) => Math.max(0.15, 0.5 - 0.07 * s.cards.deepFreeze);
export const magnetRadius = (s: RunState) => 90 + 45 * s.cards.emberMagnet;
export const spawnInterval = (t: number) => Math.max(0.3, 1.4 - t * 0.012);
export const enemyHp = (t: number) => 14 + t * 0.25;

/** Where each flame is right now. The lead flame orbits wider and hits more often. */
export function flamePositions(s: RunState): { kind: FlameKind; x: number; y: number }[] {
  return s.flames.map((kind, i) => {
    const lead = kind === s.lead;
    const r = lead ? LEAD_RADIUS : TRAIL_RADIUS;
    const a = s.orbitAngle * (lead ? 1 : -1.2) + i * Math.PI;
    return { kind, x: s.lantern.x + Math.cos(a) * r, y: s.lantern.y + Math.sin(a) * r };
  });
}

export function lightFraction(s: RunState): number {
  return Math.max(0, s.lantern.light / s.lantern.maxLight);
}

// ---- Player actions --------------------------------------------------------

/** Tap on Fuzzy Sprite: the other flame takes the lead. Returns true if it swapped. */
export function swapLead(s: RunState): boolean {
  if (s.status !== 'playing' || s.flames.length < 2 || s.swapCooldown > 0) return false;
  s.lead = s.lead === 'red' ? 'blue' : 'red';
  s.swapCooldown = SWAP_COOLDOWN;
  return true;
}

export function chooseCard(s: RunState, card: CardId): void {
  if (s.status !== 'choosing' || !s.choices.includes(card)) return;
  s.cards[card] += 1;
  if (card === 'blueFlame') s.flames = ['red', 'blue'];
  if (card === 'brighterLantern') {
    s.lantern.maxLight += 20;
    s.lantern.light = Math.min(s.lantern.maxLight, s.lantern.light + 30);
  }
  s.choices = [];
  s.status = 'playing';
}

/** Up to 3 cards. The first level-up always offers Blue Flame (it teaches the second weapon). */
export function rollChoices(s: RunState): CardId[] {
  const open = (Object.keys(CARD_INFO) as CardId[]).filter((c) =>
    c === 'blueFlame' ? s.cards.blueFlame === 0 : c === 'deepFreeze' ? s.cards.blueFlame > 0 && s.cards[c] < MAX_CARD_LEVEL : s.cards[c] < MAX_CARD_LEVEL,
  );
  const picked: CardId[] = [];
  if (open.includes('blueFlame')) picked.push('blueFlame');
  const rest = open.filter((c) => !picked.includes(c));
  while (picked.length < 3 && rest.length > 0) {
    picked.push(rest.splice(Math.floor(random(s) * rest.length), 1)[0]);
  }
  return picked;
}

// ---- One time step ---------------------------------------------------------

/** Advance the run by dt seconds. move is the drag direction (any length; normalised here). */
export function step(s: RunState, dt: number, move: { x: number; y: number } = { x: 0, y: 0 }): void {
  if (s.status !== 'playing') return;
  s.time += dt;
  s.swapCooldown = Math.max(0, s.swapCooldown - dt);
  s.orbitAngle += ORBIT_SPEED * dt;

  const len = Math.hypot(move.x, move.y);
  if (len > 0) {
    s.lantern.x += (move.x / len) * MOVE_SPEED * dt;
    s.lantern.y += (move.y / len) * MOVE_SPEED * dt;
  }

  spawn(s, dt);
  moveEnemies(s, dt);
  hitWithFlames(s, dt);
  removeDead(s);
  pullEmbers(s, dt);
  for (const b of s.bursts) b.age += dt;
  s.bursts = s.bursts.filter((b) => b.age < 0.3);

  if (s.lantern.light <= 0) {
    s.lantern.light = 0;
    s.status = 'lost';
  } else if (s.time >= RUN_LENGTH) {
    s.status = 'won';
  } else if (s.xp >= s.xpToNext) {
    s.xp -= s.xpToNext;
    s.level += 1;
    s.xpToNext = Math.round(FIRST_LEVEL_XP + 3 * (s.level - 1) + (s.level - 1) ** 1.5);
    s.choices = rollChoices(s);
    if (s.choices.length > 0) s.status = 'choosing';
  }
}

function spawn(s: RunState, dt: number) {
  s.spawnTimer -= dt;
  while (s.spawnTimer <= 0) {
    s.spawnTimer += spawnInterval(s.time);
    const a = random(s) * Math.PI * 2;
    const hp = enemyHp(s.time);
    s.enemies.push({
      id: s.nextId++,
      x: s.lantern.x + Math.cos(a) * SPAWN_DISTANCE,
      y: s.lantern.y + Math.sin(a) * SPAWN_DISTANCE,
      hp,
      maxHp: hp,
      slow: 0,
      burn: 0,
      hitFlash: 0,
      redCooldown: 0,
      blueCooldown: 0,
    });
  }
}

function moveEnemies(s: RunState, dt: number) {
  for (const e of s.enemies) {
    e.slow = Math.max(0, e.slow - dt);
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.redCooldown = Math.max(0, e.redCooldown - dt);
    e.blueCooldown = Math.max(0, e.blueCooldown - dt);
    if (e.burn > 0) {
      e.hp -= BURN_DPS * Math.min(dt, e.burn);
      e.burn = Math.max(0, e.burn - dt);
    }
    if (e.hp <= 0) continue; // burned to death: it neither moves nor reaches the lantern
    const dx = s.lantern.x - e.x;
    const dy = s.lantern.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d <= LANTERN_RADIUS) {
      s.lantern.light -= ENEMY_CONTACT_DAMAGE;
      e.hp = -Infinity; // it bursts on the lantern and drops nothing
      continue;
    }
    const speed = ENEMY_SPEED * (e.slow > 0 ? slowFactor(s) : 1);
    e.x += (dx / d) * speed * dt;
    e.y += (dy / d) * speed * dt;
  }
}

function hitWithFlames(s: RunState, dt: number) {
  for (const f of flamePositions(s)) {
    const lead = f.kind === s.lead;
    for (const e of s.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - f.x, e.y - f.y) > FLAME_HIT_RADIUS) continue;
      if (f.kind === 'red' && e.redCooldown === 0) {
        e.hp -= redDamage(s);
        e.burn = burnSeconds(s);
        e.redCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
        s.bursts.push({ id: s.nextId++, x: e.x, y: e.y, age: 0 });
      } else if (f.kind === 'blue' && e.blueCooldown === 0) {
        e.hp -= blueDamage();
        e.slow = slowSeconds(s);
        e.blueCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
      }
    }
  }
  void dt;
}

function removeDead(s: RunState) {
  const alive: Enemy[] = [];
  for (const e of s.enemies) {
    if (e.hp > 0) alive.push(e);
    else if (e.hp !== -Infinity) {
      s.kills += 1;
      s.embers.push({ id: s.nextId++, x: e.x, y: e.y });
    }
  }
  s.enemies = alive;
}

function pullEmbers(s: RunState, dt: number) {
  const reach = magnetRadius(s);
  const kept: Ember[] = [];
  for (const m of s.embers) {
    const dx = s.lantern.x - m.x;
    const dy = s.lantern.y - m.y;
    const d = Math.hypot(dx, dy);
    if (d <= EMBER_COLLECT_RADIUS) {
      s.xp += 1;
      continue;
    }
    if (d <= reach) {
      const move = Math.min(d, EMBER_PULL_SPEED * dt);
      m.x += (dx / d) * move;
      m.y += (dy / d) * move;
    }
    kept.push(m);
  }
  s.embers = kept;
}
