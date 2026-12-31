// One tower defense level in play: waves along fixed paths, towers on build spots, embers, Fuzzy Sprite's Lantern
// Pulse, and stars. Pure state and functions, so the rules can be tested without drawing anything.
import type { EnemyKind } from '../sim';
import type { Sfx } from '../soundPlan';
import {
  BURN_SECONDS,
  ENEMIES,
  FUZZY_REACH,
  LANTERN_LIGHT,
  type LevelDef,
  pathLength,
  type Point,
  pointAt,
  PULSE_COOLDOWN,
  BOSS_PUSH_SHARE,
  BOSSES,
  PULSE_PUSH,
  PULSE_RADIUS,
  PULSE_STUN,
  SELL_REFUND,
  SHADE_DIM,
  SHADE_EVERY,
  SHADE_STOP,
  starsFor,
  TOWERS,
  type TowerKind,
  WAVE_HP_GROWTH,
} from './rules';

export interface TdEnemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  path: number;
  /** How far along its path it has walked. */
  dist: number;
  x: number;
  y: number;
  slow: number;
  slowUntil: number;
  freezeUntil: number;
  stunUntil: number;
  burnDps: number;
  burnUntil: number;
  /** Shades: run time of the next dimming throw. */
  nextThrowAt: number;
  bornAt: number;
  /** Run time of the last hit (-1 if none), for the flinch. */
  hitAt: number;
}

/** A defeated enemy, kept briefly so the screen can play its fall. */
export interface Fallen {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  at: number;
}

export interface TdTower {
  id: number;
  spot: number;
  kind: TowerKind;
  /** 1 to 3. */
  level: number;
  /** Embers spent on it so far, for the sell refund. */
  spent: number;
  readyAt: number;
  hits: number;
  /** Run time of the last shot (-1 if none). */
  firedAt: number;
}

export interface EmberPile {
  id: number;
  x: number;
  y: number;
  amount: number;
}

/** A shot or blast, kept briefly so the screen can draw it. */
export interface Shot {
  id: number;
  kind: TowerKind;
  from: Point;
  to: Point;
  at: number;
}

export type TdPhase = 'build' | 'wave' | 'won' | 'lost';

export interface TdState {
  level: LevelDef;
  time: number;
  phase: TdPhase;
  /** The wave being played, or the next one while building (0-based). */
  wave: number;
  waveStartedAt: number;
  /** Enemies spawned so far from each group of the current wave. */
  spawned: number[];
  embers: number;
  light: number;
  enemies: TdEnemy[];
  towers: TdTower[];
  piles: EmberPile[];
  shots: Shot[];
  fallen: Fallen[];
  /** Sound cues since the screen last played them. */
  sounds: Sfx[];
  /** Run time the lantern was last hurt (-1 if never). */
  hurtAt: number;
  pulseReadyAt: number;
  /** Run time of the last Lantern Pulse (-1 if none). */
  pulseAt: number;
  steamUnlocked: boolean;
  kills: number;
  nextId: number;
}

export const SHOT_SECONDS = 0.25;
export const FALLEN_SECONDS = 0.6;
const lengths = new WeakMap<Point[], number>();
const lengthOf = (p: Point[]) => {
  let l = lengths.get(p);
  if (l === undefined) lengths.set(p, (l = pathLength(p)));
  return l;
};

export function newLevel(level: LevelDef, opts: { steamUnlocked?: boolean } = {}): TdState {
  return {
    level,
    time: 0,
    phase: 'build',
    wave: 0,
    waveStartedAt: 0,
    spawned: [],
    embers: level.startEmbers,
    light: LANTERN_LIGHT,
    enemies: [],
    towers: [],
    piles: [],
    shots: [],
    fallen: [],
    sounds: [],
    hurtAt: -1,
    pulseReadyAt: 0,
    pulseAt: -1,
    steamUnlocked: opts.steamUnlocked ?? false,
    kills: 0,
    nextId: 1,
  };
}

const playing = (s: TdState) => s.phase === 'build' || s.phase === 'wave';

// ---- Player actions ----------------------------------------------------------

/** Call the next wave. Only while building. */
export function startWave(s: TdState): boolean {
  if (s.phase !== 'build') return false;
  s.phase = 'wave';
  s.waveStartedAt = s.time;
  s.spawned = s.level.waves[s.wave].map(() => 0);
  s.sounds.push('waveStart');
  return true;
}

export const towerAt = (s: TdState, spot: number) => s.towers.find((t) => t.spot === spot);

export function canBuild(s: TdState, spot: number, kind: TowerKind): boolean {
  return playing(s) && spot >= 0 && spot < s.level.spots.length && !towerAt(s, spot) && (kind !== 'steam' || s.steamUnlocked) && s.embers >= TOWERS[kind].cost[0];
}

/** Build a level 1 tower on an empty spot. Returns the tower, or null if it can't be built. */
export function build(s: TdState, spot: number, kind: TowerKind): TdTower | null {
  if (!canBuild(s, spot, kind)) return null;
  const cost = TOWERS[kind].cost[0];
  s.embers -= cost;
  const t: TdTower = { id: s.nextId++, spot, kind, level: 1, spent: cost, readyAt: s.time, hits: 0, firedAt: -1 };
  s.sounds.push('towerPlaced');
  s.towers.push(t);
  return t;
}

/** The cost of the tower's next level, or null at level 3. */
export const upgradeCost = (t: TdTower): number | null => (t.level >= 3 ? null : TOWERS[t.kind].cost[t.level]);

export function upgrade(s: TdState, towerId: number): boolean {
  const t = s.towers.find((x) => x.id === towerId);
  const cost = t ? upgradeCost(t) : null;
  if (!t || cost === null || !playing(s) || s.embers < cost) return false;
  s.embers -= cost;
  t.spent += cost;
  t.level += 1;
  s.sounds.push('towerUpgraded');
  return true;
}

export const sellValue = (t: TdTower) => Math.floor(t.spent * SELL_REFUND);

export function sell(s: TdState, towerId: number): boolean {
  const t = s.towers.find((x) => x.id === towerId);
  if (!t || !playing(s)) return false;
  s.embers += sellValue(t);
  s.towers = s.towers.filter((x) => x !== t);
  s.sounds.push('towerSold');
  return true;
}

export const pulseReady = (s: TdState) => playing(s) && s.time >= s.pulseReadyAt;

/** Tap on Fuzzy Sprite: push nearby enemies back along their paths and stun them. */
export function pulse(s: TdState): boolean {
  if (!pulseReady(s)) return false;
  s.pulseAt = s.time;
  s.pulseReadyAt = s.time + PULSE_COOLDOWN;
  s.sounds.push('shieldBlock');
  for (const e of s.enemies) {
    if (Math.hypot(e.x - s.level.lantern.x, e.y - s.level.lantern.y) > PULSE_RADIUS) continue;
    e.dist = Math.max(0, e.dist - PULSE_PUSH * (BOSSES.includes(e.kind) ? BOSS_PUSH_SHARE : 1));
    e.stunUntil = s.time + PULSE_STUN;
    place(s, e);
  }
  return true;
}

// ---- Stepping ----------------------------------------------------------------

function place(s: TdState, e: TdEnemy) {
  const p = pointAt(s.level.paths[e.path], e.dist);
  e.x = p.x;
  e.y = p.y;
}

function spawn(s: TdState, kind: EnemyKind, path: number, dist = 0) {
  const hp = Math.round(ENEMIES[kind].hp * (1 + WAVE_HP_GROWTH * s.wave));
  const e: TdEnemy = { id: s.nextId++, kind, hp, maxHp: hp, path, dist, x: 0, y: 0, slow: 1, slowUntil: -1, freezeUntil: -1, stunUntil: -1, burnDps: 0, burnUntil: -1, nextThrowAt: 0, bornAt: s.time, hitAt: -1 };
  place(s, e);
  s.enemies.push(e);
}

function dropEmbers(s: TdState, e: TdEnemy) {
  const amount = ENEMIES[e.kind].embers;
  // Fuzzy Sprite collects embers that fall near the lantern at once; the rest wait for the end of the wave.
  if (Math.hypot(e.x - s.level.lantern.x, e.y - s.level.lantern.y) <= FUZZY_REACH) s.embers += amount;
  else s.piles.push({ id: s.nextId++, x: e.x, y: e.y, amount });
}

function damage(s: TdState, e: TdEnemy, amount: number) {
  if (e.hp <= 0) return;
  e.hp -= amount;
  if (e.hp > 0) return;
  s.kills += 1;
  s.fallen.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, at: s.time });
  s.sounds.push('enemyDefeat');
  dropEmbers(s, e);
  if (e.kind === 'blob') {
    spawn(s, 'blobling', e.path, Math.max(0, e.dist - 10));
    spawn(s, 'blobling', e.path, e.dist + 10);
  }
}

/** A tower's shot landing (burning does not make an enemy flinch). */
function hit(s: TdState, e: TdEnemy, amount: number) {
  e.hitAt = s.time;
  damage(s, e, amount);
}

function speedOf(s: TdState, e: TdEnemy) {
  if (s.time < e.freezeUntil || s.time < e.stunUntil) return 0;
  return ENEMIES[e.kind].speed * (s.time < e.slowUntil ? e.slow : 1);
}

function fire(s: TdState, t: TdTower) {
  const st = TOWERS[t.kind].stats[t.level - 1];
  const at = s.level.spots[t.spot];
  // Aim at the enemy furthest along its path within range.
  let target: TdEnemy | null = null;
  for (const e of s.enemies) {
    if (e.hp <= 0 || Math.hypot(e.x - at.x, e.y - at.y) > st.range) continue;
    if (!target || e.dist / lengthOf(s.level.paths[e.path]) > target.dist / lengthOf(s.level.paths[target.path])) target = e;
  }
  if (!target) return;
  t.readyAt = s.time + st.every;
  t.hits += 1;
  t.firedAt = s.time;
  s.sounds.push(t.kind === 'red' ? 'fireCast' : t.kind === 'blue' ? 'iceCast' : 'fusionBlast');
  s.shots.push({ id: s.nextId++, kind: t.kind, from: at, to: { x: target.x, y: target.y }, at: s.time });
  if (t.kind === 'steam') {
    const c = { x: target.x, y: target.y };
    for (const e of s.enemies) if (Math.hypot(e.x - c.x, e.y - c.y) <= (st.splash ?? 0)) hit(s, e, st.damage);
    return;
  }
  if (t.kind === 'red') {
    target.burnDps = Math.max(target.burnDps, st.burn ?? 0);
    target.burnUntil = s.time + BURN_SECONDS;
  } else {
    target.slow = st.slow ?? 1;
    target.slowUntil = s.time + (st.slowFor ?? 0);
    if (st.freezeFor && t.hits % 3 === 0) target.freezeUntil = s.time + st.freezeFor;
  }
  hit(s, target, st.damage);
}

/** Advance the level by dt seconds. */
export function step(s: TdState, dt: number): void {
  if (!playing(s)) return;
  s.time += dt;

  if (s.phase === 'wave') {
    s.level.waves[s.wave].forEach((grp, i) => {
      while (s.spawned[i] < grp.count && s.time - s.waveStartedAt >= grp.delay + s.spawned[i] * grp.gap) {
        spawn(s, grp.kind, grp.path);
        s.spawned[i] += 1;
      }
    });
  }

  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const len = lengthOf(s.level.paths[e.path]);
    const stop = e.kind === 'shade' ? len - SHADE_STOP : len;
    e.dist = Math.min(stop, e.dist + speedOf(s, e) * dt);
    place(s, e);
    if (e.kind === 'shade' && e.dist >= stop && s.time >= e.nextThrowAt) {
      s.light -= SHADE_DIM;
      s.hurtAt = s.time;
      s.sounds.push('lanternDamage');
      e.nextThrowAt = s.time + SHADE_EVERY;
    } else if (e.dist >= len) {
      s.light -= ENEMIES[e.kind].damage;
      s.hurtAt = s.time;
      s.sounds.push('lanternReached');
      e.hp = 0; // gone into the lantern: no embers
    }
    if (s.time < e.burnUntil) damage(s, e, e.burnDps * dt);
  }

  for (const t of s.towers) if (s.time >= t.readyAt) fire(s, t);

  s.enemies = s.enemies.filter((e) => e.hp > 0);
  s.shots = s.shots.filter((x) => s.time - x.at < SHOT_SECONDS);
  s.fallen = s.fallen.filter((x) => s.time - x.at < FALLEN_SECONDS);

  if (s.light <= 0) {
    s.light = 0;
    s.phase = 'lost';
    return;
  }
  if (s.phase === 'wave' && s.enemies.length === 0 && s.level.waves[s.wave].every((grp, i) => s.spawned[i] >= grp.count)) {
    // Wave cleared: Fuzzy Sprite gathers the embers left on the field.
    if (s.piles.length > 0) s.sounds.push('emberPickup');
    for (const p of s.piles) s.embers += p.amount;
    s.piles = [];
    if (s.wave === s.level.waves.length - 1) s.phase = 'won';
    else {
      s.wave += 1;
      s.phase = 'build';
    }
  }
}

/** Stars earned: 0 unless the level is won. */
export const stars = (s: TdState) => (s.phase === 'won' ? starsFor(s.light / LANTERN_LIGHT) : 0);

/** Steam Fusion unlocks once Frozen Hollow (the second level) is beaten. */
export const STEAM_UNLOCKED_BY = 'frozen';
export const steamUnlocked = (starsByLevel: Record<string, number>) => (starsByLevel[STEAM_UNLOCKED_BY] ?? 0) > 0;
