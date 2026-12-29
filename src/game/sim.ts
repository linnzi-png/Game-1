/**
 * Last Lantern game rules: one run, stepped in fixed time slices.
 * Pure TypeScript with no React, so it can be tested directly.
 * World units are screen points; the lantern starts at (0, 0).
 */

export type FlameKind = 'red' | 'blue';
export type CardId = 'blueFlame' | 'biggerFlames' | 'deepFreeze' | 'combo' | 'emberMagnet' | 'brighterLantern' | 'revive';
export type Status = 'playing' | 'choosing' | 'lost' | 'won';
export type EnemyKind = 'wisp' | 'moth' | 'blob' | 'blobling' | 'shade' | 'owl' | 'longNight';
export type BurstKind = 'fire' | 'ice' | 'steam';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  /** Seconds alive (drives the moth's zigzag). */
  age: number;
  /** Seconds left of each effect. */
  slow: number;
  frozen: number;
  burn: number;
  hitFlash: number;
  /** Seconds before each flame can hit this enemy again. */
  redCooldown: number;
  blueCooldown: number;
  /** Boss timers: next swoop / summon (Hollow Owl) and next spawn (The Long Night). */
  actTimer: number;
  callTimer: number;
  /** Hollow Owl only: circling, diving at the lantern, or flying back out. */
  mode: 'circle' | 'swoop' | 'retreat';
}

export interface EnemyStats {
  name: string;
  speed: number;
  /** Health is enemyHp(time) times this, or a flat number for bosses. */
  hpMul: number;
  flatHp?: number;
  /** Light lost when it reaches the lantern. */
  contact: number;
  /** Body size in world units; the wisp is 22. Bigger bodies are easier to hit. */
  radius: number;
  boss: boolean;
  /** Embers dropped on a kill. */
  embers: number;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  wisp: { name: 'Shadow Wisp', speed: 38, hpMul: 1, contact: 10, radius: 22, boss: false, embers: 1 },
  moth: { name: 'Dark Moth', speed: 62, hpMul: 0.6, contact: 6, radius: 20, boss: false, embers: 1 },
  blob: { name: 'Gloom Blob', speed: 24, hpMul: 2.6, contact: 14, radius: 28, boss: false, embers: 2 },
  blobling: { name: 'Gloom Blob', speed: 34, hpMul: 0.8, contact: 6, radius: 18, boss: false, embers: 1 },
  shade: { name: 'Smother Shade', speed: 34, hpMul: 1.3, contact: 10, radius: 24, boss: false, embers: 2 },
  owl: { name: 'Hollow Owl', speed: 70, hpMul: 0, flatHp: 260, contact: 15, radius: 50, boss: true, embers: 12 },
  longNight: { name: 'The Long Night', speed: 14, hpMul: 0, flatHp: 900, contact: 0, radius: 110, boss: true, embers: 25 },
};
/** Light lost when a Shadow Wisp reaches the lantern. */
export const ENEMY_CONTACT_DAMAGE = ENEMIES.wisp.contact;

export interface Ember {
  id: number;
  x: number;
  y: number;
}

export interface Burst {
  id: number;
  kind: BurstKind;
  x: number;
  y: number;
  age: number;
}

export const BURST_SECONDS: Record<BurstKind, number> = { fire: 0.3, ice: 0.4, steam: 0.5 };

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
  /** Bosses arrive once per run. */
  owlArrived: boolean;
  nightArrived: boolean;
  /** The Revive card has been used up. */
  revived: boolean;
  /** Run time when Revive relit the lantern (-1 if it hasn't). */
  revivedAt: number;
  /** Embers collected this run (the HUD counter). */
  embersCollected: number;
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
export const SPAWN_DISTANCE = 460;
export const EMBER_COLLECT_RADIUS = LANTERN_RADIUS;
export const EMBER_PULL_SPEED = 260;
export const FIRST_LEVEL_XP = 3;
export const MAX_CARD_LEVEL = 5;
/** When each new shadow starts showing up, in seconds into the run. */
export const MOTH_FROM = 20;
export const BLOB_FROM = 45;
export const SHADE_FROM = 70;
export const OWL_AT = 75;
export const LONG_NIGHT_AT = 135;
/** Smother Shade stops this far out and drains light from there. */
export const SHADE_RANGE = 170;
export const SHADE_DRAIN = 2; // light per second, per shade
export const LONG_NIGHT_DRAIN = 10; // light per second while it sits on the lantern
export const OWL_CIRCLE_RADIUS = 210;
export const OWL_SWOOP_SPEED = 150;
export const OWL_SWOOP_EVERY = 6;
export const OWL_CALL_EVERY = 8;
export const LONG_NIGHT_SPAWN_EVERY = 3;

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** title and a short line for the card face; text is the full explanation (read out by screen readers). */
export const CARD_INFO: Record<CardId, { title: string; short: string; text: string; rarity: Rarity }> = {
  blueFlame: { title: 'Blue Flame', short: 'Slows, then freezes', text: 'Blue Flame joins the fight. Her touch slows shadows, and a second touch freezes them.', rarity: 'rare' },
  biggerFlames: { title: 'Fire Power', short: 'Hotter, longer burn', text: 'Red Flame hits harder and burns longer.', rarity: 'common' },
  deepFreeze: { title: 'Freeze Power', short: 'Stronger frost', text: "Blue Flame's slow bites harder and her freeze lasts longer.", rarity: 'rare' },
  combo: { title: 'Combo', short: 'Fire + ice = steam', text: 'Red Flame hitting a frozen shadow sets off a Steam Blast that hurts everything nearby.', rarity: 'epic' },
  emberMagnet: { title: 'Ember Pull', short: 'Collect from further', text: 'Fuzzy Sprite pulls in embers from further away.', rarity: 'common' },
  brighterLantern: { title: 'Bigger Light', short: 'More light, small heal', text: 'More light, and the lantern heals a little.', rarity: 'legendary' },
  revive: { title: 'Revive', short: 'Relight once', text: 'Once per run, the lantern relights at half light instead of going out.', rarity: 'legendary' },
};
/** Cards that only make sense once (the rest level up to MAX_CARD_LEVEL). */
const ONE_TIME: CardId[] = ['blueFlame', 'revive'];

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
    cards: { blueFlame: 0, biggerFlames: 0, deepFreeze: 0, combo: 0, emberMagnet: 0, brighterLantern: 0, revive: 0 },
    choices: [],
    spawnTimer: 1,
    owlArrived: false,
    nightArrived: false,
    revived: false,
    revivedAt: -1,
    embersCollected: 0,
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
export const freezeSeconds = (s: RunState) => 1 + 0.25 * s.cards.deepFreeze;
export const steamDamage = (s: RunState) => 20 + 10 * s.cards.combo;
export const steamRadius = (s: RunState) => 70 + 10 * s.cards.combo;

/** The boss on the field, if any (The Long Night wins over the owl). */
export function bossOnField(s: RunState): Enemy | null {
  return s.enemies.find((e) => e.kind === 'longNight') ?? s.enemies.find((e) => e.kind === 'owl') ?? null;
}

/** Make a shadow of the given kind at (x, y). */
export function makeEnemy(s: RunState, kind: EnemyKind, x: number, y: number): Enemy {
  const stats = ENEMIES[kind];
  const hp = stats.flatHp ?? enemyHp(s.time) * stats.hpMul;
  return {
    id: s.nextId++,
    kind,
    x,
    y,
    hp,
    maxHp: hp,
    age: 0,
    slow: 0,
    frozen: 0,
    burn: 0,
    hitFlash: 0,
    redCooldown: 0,
    blueCooldown: 0,
    actTimer: OWL_SWOOP_EVERY,
    callTimer: kind === 'longNight' ? LONG_NIGHT_SPAWN_EVERY : OWL_CALL_EVERY,
    mode: 'circle',
  };
}

/** Which everyday shadow to send next: newer kinds join the mix as the night goes on. */
export function pickKind(s: RunState): EnemyKind {
  const pool: [EnemyKind, number][] = [['wisp', 1]];
  if (s.time >= MOTH_FROM) pool.push(['moth', 0.8]);
  if (s.time >= BLOB_FROM) pool.push(['blob', 0.45]);
  if (s.time >= SHADE_FROM) pool.push(['shade', 0.35]);
  let r = random(s) * pool.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, w] of pool) {
    r -= w;
    if (r < 0) return kind;
  }
  return 'wisp';
}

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
  const needsBlue: CardId[] = ['deepFreeze', 'combo'];
  const open = (Object.keys(CARD_INFO) as CardId[]).filter((c) => {
    if (ONE_TIME.includes(c)) return s.cards[c] === 0;
    if (needsBlue.includes(c) && s.cards.blueFlame === 0) return false;
    return s.cards[c] < MAX_CARD_LEVEL;
  });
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
  hitWithFlames(s);
  removeDead(s);
  pullEmbers(s, dt);
  for (const b of s.bursts) b.age += dt;
  s.bursts = s.bursts.filter((b) => b.age < BURST_SECONDS[b.kind]);

  if (s.lantern.light <= 0 && s.cards.revive > 0 && !s.revived) relight(s);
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

function edgePoint(s: RunState) {
  const a = random(s) * Math.PI * 2;
  return { x: s.lantern.x + Math.cos(a) * SPAWN_DISTANCE, y: s.lantern.y + Math.sin(a) * SPAWN_DISTANCE };
}

function spawn(s: RunState, dt: number) {
  if (!s.owlArrived && s.time >= OWL_AT) {
    s.owlArrived = true;
    const p = edgePoint(s);
    s.enemies.push(makeEnemy(s, 'owl', p.x, p.y));
  }
  if (!s.nightArrived && s.time >= LONG_NIGHT_AT) {
    s.nightArrived = true;
    const p = edgePoint(s);
    s.enemies.push(makeEnemy(s, 'longNight', p.x, p.y));
  }
  s.spawnTimer -= dt;
  while (s.spawnTimer <= 0) {
    s.spawnTimer += spawnInterval(s.time);
    const kind = pickKind(s);
    const p = edgePoint(s);
    s.enemies.push(makeEnemy(s, kind, p.x, p.y));
  }
}

/** A flame or the lantern touches an enemy when their centres are this close. */
const touchDistance = (e: Enemy, base: number) => base + ENEMIES[e.kind].radius - ENEMIES.wisp.radius;

function moveEnemies(s: RunState, dt: number) {
  const born: Enemy[] = []; // shadows called in this step join after everyone has moved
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
    e.age += dt;
    e.frozen = Math.max(0, e.frozen - dt);
    if (e.frozen > 0) continue; // frozen solid: no moving, draining or summoning
    const stats = ENEMIES[e.kind];
    const dx = s.lantern.x - e.x;
    const dy = s.lantern.y - e.y;
    const d = Math.max(0.001, Math.hypot(dx, dy));
    const speed = stats.speed * (e.slow > 0 ? slowFactor(s) : 1);
    const onLantern = d <= touchDistance(e, LANTERN_RADIUS);

    if (e.kind === 'owl') {
      moveOwl(s, e, born, dx / d, dy / d, d, speed, onLantern, dt);
      continue;
    }
    if (e.kind === 'longNight') {
      e.callTimer -= dt;
      if (e.callTimer <= 0) {
        e.callTimer += LONG_NIGHT_SPAWN_EVERY;
        for (const side of [-1, 1]) born.push(makeEnemy(s, 'wisp', e.x + side * 40, e.y));
      }
      if (onLantern) s.lantern.light -= LONG_NIGHT_DRAIN * dt;
      else advance(e, dx / d, dy / d, Math.min(speed * dt, d));
      continue;
    }
    if (onLantern) {
      s.lantern.light -= stats.contact;
      e.hp = -Infinity; // it bursts on the lantern and drops nothing
      continue;
    }
    if (e.kind === 'shade' && d <= SHADE_RANGE) {
      s.lantern.light -= SHADE_DRAIN * dt; // hangs back and smothers the light from a distance
      continue;
    }
    let ux = dx / d;
    let uy = dy / d;
    if (e.kind === 'moth') {
      // Zigzag: weave side to side across the straight path.
      const weave = Math.sin(e.age * 5) * 0.9;
      ux += -dy / d * weave;
      uy += (dx / d) * weave;
      const n = Math.hypot(ux, uy);
      ux /= n;
      uy /= n;
    }
    advance(e, ux, uy, speed * dt);
  }
  s.enemies.push(...born);
}

function advance(e: Enemy, ux: number, uy: number, dist: number) {
  e.x += ux * dist;
  e.y += uy * dist;
}

/** Hollow Owl circles the lantern, dives at it every few seconds, and calls in moths. */
function moveOwl(s: RunState, e: Enemy, born: Enemy[], ux: number, uy: number, d: number, speed: number, onLantern: boolean, dt: number) {
  e.callTimer -= dt;
  if (e.callTimer <= 0) {
    e.callTimer += OWL_CALL_EVERY;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      born.push(makeEnemy(s, 'moth', e.x + Math.cos(a) * 50, e.y + Math.sin(a) * 50));
    }
  }
  if (e.mode === 'swoop') {
    if (onLantern) {
      s.lantern.light -= ENEMIES.owl.contact;
      e.mode = 'retreat';
      return;
    }
    advance(e, ux, uy, Math.min(OWL_SWOOP_SPEED * (e.slow > 0 ? slowFactor(s) : 1) * dt, d));
    return;
  }
  if (e.mode === 'retreat') {
    advance(e, -ux, -uy, OWL_SWOOP_SPEED * dt);
    if (d >= OWL_CIRCLE_RADIUS) e.mode = 'circle';
    return;
  }
  // Circling: drift toward the ring while moving round it.
  const radial = (d - OWL_CIRCLE_RADIUS) / Math.max(1, Math.abs(d - OWL_CIRCLE_RADIUS));
  const toRing = Math.abs(d - OWL_CIRCLE_RADIUS) > 4 ? radial : 0;
  let vx = ux * toRing - uy;
  let vy = uy * toRing + ux;
  const n = Math.hypot(vx, vy);
  vx /= n;
  vy /= n;
  advance(e, vx, vy, speed * dt);
  e.actTimer -= dt;
  if (e.actTimer <= 0 && Math.abs(d - OWL_CIRCLE_RADIUS) < 40) {
    e.actTimer = OWL_SWOOP_EVERY;
    e.mode = 'swoop';
  }
}

function hitWithFlames(s: RunState) {
  for (const f of flamePositions(s)) {
    const lead = f.kind === s.lead;
    for (const e of s.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - f.x, e.y - f.y) > touchDistance(e, FLAME_HIT_RADIUS)) continue;
      if (f.kind === 'red' && e.redCooldown === 0) {
        if (e.frozen > 0 && s.cards.combo > 0) {
          e.frozen = 0;
          steamBlast(s, e.x, e.y);
        }
        e.hp -= redDamage(s);
        e.burn = burnSeconds(s);
        e.frozen = 0; // fire melts the ice
        e.redCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
        s.bursts.push({ id: s.nextId++, kind: 'fire', x: e.x, y: e.y, age: 0 });
      } else if (f.kind === 'blue' && e.blueCooldown === 0) {
        const alreadySlowed = e.slow > 0;
        e.hp -= blueDamage();
        e.slow = slowSeconds(s);
        if (alreadySlowed && !ENEMIES[e.kind].boss) {
          e.frozen = freezeSeconds(s);
          s.bursts.push({ id: s.nextId++, kind: 'ice', x: e.x, y: e.y, age: 0 });
        }
        e.blueCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
      }
    }
  }
}

/** Fire meets ice: a blast of steam that hurts every shadow nearby. */
function steamBlast(s: RunState, x: number, y: number) {
  const reach = steamRadius(s);
  for (const e of s.enemies) {
    if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= reach + ENEMIES[e.kind].radius) {
      e.hp -= steamDamage(s);
      e.hitFlash = 0.15;
    }
  }
  s.bursts.push({ id: s.nextId++, kind: 'steam', x, y, age: 0 });
}

/** The Revive card: the lantern flares back to half light and blows nearby shadows away. */
function relight(s: RunState) {
  s.revived = true;
  s.revivedAt = s.time;
  s.lantern.light = s.lantern.maxLight * 0.5;
  for (const e of s.enemies) {
    if (!ENEMIES[e.kind].boss && Math.hypot(e.x - s.lantern.x, e.y - s.lantern.y) <= 180) e.hp = -Infinity;
  }
  s.enemies = s.enemies.filter((e) => e.hp !== -Infinity);
  s.bursts.push({ id: s.nextId++, kind: 'steam', x: s.lantern.x, y: s.lantern.y, age: 0 });
}

function removeDead(s: RunState) {
  const alive: Enemy[] = [];
  for (const e of s.enemies) {
    if (e.hp > 0) alive.push(e);
    else if (e.hp !== -Infinity) {
      s.kills += 1;
      const drops = ENEMIES[e.kind].embers;
      for (let i = 0; i < drops; i++) {
        const a = (i / drops) * Math.PI * 2;
        const r = drops > 1 ? 10 + 4 * drops : 0;
        s.embers.push({ id: s.nextId++, x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r });
      }
      if (e.kind === 'blob') {
        // A Gloom Blob splits into two smaller blobs.
        for (const side of [-1, 1]) alive.push(makeEnemy(s, 'blobling', e.x + side * 18, e.y));
      }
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
      s.embersCollected += 1;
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
