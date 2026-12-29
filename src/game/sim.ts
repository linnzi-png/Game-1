/**
 * Last Lantern game rules: one run, stepped in fixed time slices.
 * Pure TypeScript with no React, so it can be tested directly.
 * World units are screen points; the lantern starts at (0, 0).
 */

import { BREAKABLE, breakablesNear, COLLIDERS, type PropKind, pushOutOfSolids } from './scenery';

export type FlameKind = 'red' | 'blue';
export type CardId = 'blueFlame' | 'biggerFlames' | 'deepFreeze' | 'combo' | 'emberMagnet' | 'brighterLantern' | 'revive' | 'shield' | 'frostTrap' | 'critical';
export type Status = 'playing' | 'choosing' | 'lost' | 'won';
export type EnemyKind = 'wisp' | 'moth' | 'blob' | 'blobling' | 'shade' | 'owl' | 'longNight';
export type BurstKind = 'fire' | 'ice' | 'steam' | 'crit' | 'dark' | 'heal' | 'shield';
/** Sound cues the run asks for; the screen plays and clears them (see src/game/audio.ts). */
export type SoundId =
  | 'fireCast'
  | 'iceCast'
  | 'enemyHit'
  | 'enemyDefeat'
  | 'emberPickup'
  | 'chestOpen'
  | 'potBreak'
  | 'lanternDamage'
  | 'lanternRestore'
  | 'bossWarning'
  | 'fusionBlast'
  | 'shadowCast'
  | 'shieldBlock';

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
  /** Run time it was last hit, and when its last special move (owl dive, Long Night summon) began; -1 if never. */
  hitAt: number;
  actAt: number;
  /** Seconds before each flame can hit this enemy again. */
  redCooldown: number;
  blueCooldown: number;
  /** Boss timers: next swoop / summon (Hollow Owl) and next spawn (The Long Night). */
  actTimer: number;
  callTimer: number;
  /** Hollow Owl only: circling, rearing up to warn, diving at the lantern, or flying back out. */
  mode: 'circle' | 'telegraph' | 'swoop' | 'retreat';
  /** A tougher, bigger version that comes out of portal ambushes. */
  elite: boolean;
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
  owl: { name: 'Hollow Owl', speed: 70, hpMul: 8, contact: 15, radius: 50, boss: true, embers: 12 },
  longNight: { name: 'The Long Night', speed: 14, hpMul: 0, flatHp: 1600, contact: 0, radius: 110, boss: true, embers: 25 },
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
  /** Direction for the flame streak drawn with a hit, in radians. */
  angle?: number;
}

export const BURST_SECONDS: Record<BurstKind, number> = { fire: 0.3, ice: 0.4, steam: 0.5, crit: 0.35, dark: 0.7, heal: 0.8, shield: 0.5 };

/** A shadow that was just beaten, kept briefly so its defeat can play. */
export interface Fallen {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  at: number;
  elite: boolean;
}
export const FALLEN_SECONDS = 0.6;
/** Where an ember or Light Essence was just collected, for the pickup sparkle. */
export interface Pickup {
  id: number;
  kind: 'ember' | 'essence';
  x: number;
  y: number;
  at: number;
}
export const PICKUP_SECONDS = 0.45;
/** A Frost Trap ring left on the ground. */
export interface Trap {
  id: number;
  x: number;
  y: number;
  age: number;
}

/** Counts for achievements and lifetime statistics. */
export interface Tally {
  freezes: number;
  steamBlasts: number;
  owlsBeaten: number;
  longNightBeaten: number;
  chestsOpened: number;
}

export interface Chest {
  id: number;
  x: number;
  y: number;
  rarity: Rarity;
  /** Run time it was opened, or -1 while closed. */
  openedAt: number;
}

/** A portal opens, warns for PORTAL_WARN seconds, lets its shadows out, then closes. */
export interface Portal {
  id: number;
  x: number;
  y: number;
  age: number;
  spawns: { kind: EnemyKind; elite: boolean }[];
  done: boolean;
}

export type BiomeId = 'woodland' | 'frost' | 'ember' | 'longNight';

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
  /** Light Essence pickups on the ground. */
  essences: Ember[];
  bursts: Burst[];
  fallen: Fallen[];
  pickups: Pickup[];
  traps: Trap[];
  /** Seconds to the next Frost Trap. */
  trapTimer: number;
  /** Run time the Shield is next up (it is up when the run time has reached this). */
  shieldReadyAt: number;
  /** Run time each flame last hit something, the lantern last took a hit, and last healed (-1 if never). */
  flameHitAt: Record<FlameKind, number>;
  hurtAt: number;
  healedAt: number;
  /** Run time the player last swapped the lead flame (-1 if never). */
  swappedAt: number;
  sounds: SoundId[];
  tally: Tally;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  cards: Record<CardId, number>;
  choices: CardId[];
  spawnTimer: number;
  chests: Chest[];
  portals: Portal[];
  /** Keys of crystals and rune pots that have been broken (see scenery.ts). */
  broken: Record<string, true>;
  /** Crystals' health once they have been hit. */
  propHp: Record<string, number>;
  /** Run time each breakable prop can next be hit. */
  propReadyAt: Record<string, number>;
  /** Run time a rare chest's elemental surge ends. */
  surgeUntil: number;
  /** The last chest opened, for the reward banner. */
  lastReward: { text: string; rarity: Rarity; at: number } | null;
  /** The Revive card has been used up. */
  revived: boolean;
  /** Run time when Revive relit the lantern (-1 if it hasn't). */
  revivedAt: number;
  /** Embers collected this run (the HUD counter). */
  embersCollected: number;
  nextId: number;
  seed: number;
}

export const RUN_LENGTH = 600; // seconds of survival for dawn (a win)

/**
 * The run's timeline. One continuous run through four biomes; every time here
 * is in seconds and can be changed in one place.
 */
export const BIOMES: { id: BiomeId; name: string; from: number; blurb: string }[] = [
  { id: 'woodland', name: 'Enchanted Woodland', from: 0, blurb: '' },
  { id: 'frost', name: 'Frozen Hollow', from: 150, blurb: 'Ice is stronger here' },
  { id: 'ember', name: 'Emberwood', from: 300, blurb: 'Fire is stronger here' },
  { id: 'longNight', name: 'The Long Night', from: 450, blurb: 'Darker, and shadows are faster' },
];
/** Hollow Owl (mini-boss) arrivals, and The Long Night (final boss). */
export const MINI_BOSS_AT = [240, 390];
/** Portal ambushes: a pack of shadows and one elite. */
export const AMBUSH_AT = [100, 200, 280, 350, 420, 520, 570];
/** Survival milestones that may leave a chest (each biome change). */
export const MILESTONE_CHEST_AT = [150, 300, 450];
export const MILESTONE_CHEST_CHANCE = 0.6;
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
export const MOTH_FROM = 50;
export const BLOB_FROM = 120;
export const SHADE_FROM = 200;
export const OWL_AT = MINI_BOSS_AT[0];
export const LONG_NIGHT_AT = 480;
/** Everyday spawning pauses while this many shadows are out (ambushes and bosses still come). Keeps phones smooth. */
export const MAX_ENEMIES = 140;
export const PORTAL_WARN = 2;
export const PORTAL_LINGER = 3;
export const PORTAL_DISTANCE = 240;
export const AMBUSH_SIZE = 4;
export const ELITE_HP = 4;
export const ELITE_SIZE = 1.35;
export const ELITE_EMBERS = 3;
export const CHEST_OPEN_RADIUS = 70;
export const CHEST_OPEN_SECONDS = 1.2;
export const MAX_CHESTS = 3;
export const SURGE_SECONDS = 20;
export const SURGE_MUL = 1.5;
/** A rune pot sometimes leaves a Light Essence, which restores this share of the lantern's light. */
export const POT_ESSENCE_CHANCE = 0.2;
export const LIGHT_ESSENCE_HEAL = 0.15;
/** Light Essences a common chest leaves when it heals. */
export const CHEST_ESSENCES = 2;
/** New cards (Linnzi's starting values, 2026-12-29); each level improves them. */
export const SHIELD_RECHARGE = 30;
export const FROST_TRAP_EVERY = 12;
export const TRAP_RADIUS = 70;
export const TRAP_SECONDS = 4;
export const CRIT_CHANCE = 0.15;
/** The Hollow Owl rears up this long (warning ring on the lantern) before it dives. */
export const OWL_TELEGRAPH = 0.6;
/** Chance a chest drops from an everyday shadow, and from an elite. */
export const CHEST_DROP_CHANCE = 0.002;
export const ELITE_CHEST_CHANCE = 0.1;
/** Chest rarity odds (weights) by where the chest came from. */
export const CHEST_ODDS: Record<'enemy' | 'milestone' | 'miniBoss' | 'boss', Record<Rarity, number>> = {
  enemy: { common: 70, rare: 25, epic: 5, legendary: 0 },
  milestone: { common: 50, rare: 40, epic: 10, legendary: 0 },
  miniBoss: { common: 0, rare: 55, epic: 35, legendary: 10 },
  boss: { common: 0, rare: 0, epic: 60, legendary: 40 },
};
/** Biome bonuses. */
export const FROST_BONUS = 1.5;
export const EMBER_BONUS = 1.3;
export const NIGHT_SPEED = 1.2;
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
  shield: { title: 'Shield', short: 'Blocks one hit', text: 'A shield absorbs the next hit on the lantern, then recharges. Each level recharges it sooner.', rarity: 'rare' },
  frostTrap: { title: 'Frost Trap', short: 'Freezing ring', text: 'Every few seconds the lantern leaves a freezing ring behind it. Shadows that walk in freeze.', rarity: 'rare' },
  critical: { title: 'Critical Burst', short: 'Chance of double hit', text: 'Flame hits sometimes do double damage. Each level makes it more likely.', rarity: 'epic' },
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
    essences: [],
    bursts: [],
    fallen: [],
    pickups: [],
    traps: [],
    trapTimer: 0,
    shieldReadyAt: 0,
    flameHitAt: { red: -1, blue: -1 },
    hurtAt: -1,
    healedAt: -1,
    swappedAt: -1,
    sounds: [],
    tally: { freezes: 0, steamBlasts: 0, owlsBeaten: 0, longNightBeaten: 0, chestsOpened: 0 },
    xp: 0,
    xpToNext: FIRST_LEVEL_XP,
    level: 1,
    kills: 0,
    cards: { blueFlame: 0, biggerFlames: 0, deepFreeze: 0, combo: 0, emberMagnet: 0, brighterLantern: 0, revive: 0, shield: 0, frostTrap: 0, critical: 0 },
    choices: [],
    spawnTimer: 1,
    chests: [],
    portals: [],
    broken: {},
    propHp: {},
    propReadyAt: {},
    surgeUntil: -1,
    lastReward: null,
    revived: false,
    revivedAt: -1,
    embersCollected: 0,
    nextId: 1,
    seed,
  };
}

// ---- Derived numbers -------------------------------------------------------

export function biomeAt(t: number) {
  let b = BIOMES[0];
  for (const x of BIOMES) if (t >= x.from) b = x;
  return b;
}
const surge = (s: RunState) => (s.time < s.surgeUntil ? SURGE_MUL : 1);
export const redDamage = (s: RunState) => 10 * (1 + 0.4 * s.cards.biggerFlames) * surge(s) * (biomeAt(s.time).id === 'ember' ? EMBER_BONUS : 1);
export const burnSeconds = (s: RunState) => 1.5 + 0.5 * s.cards.biggerFlames + (biomeAt(s.time).id === 'ember' ? 0.5 : 0);
export const BURN_DPS = 4;
export const blueDamage = (s: RunState) => 4 * surge(s) * (biomeAt(s.time).id === 'frost' ? FROST_BONUS : 1);
export const slowSeconds = (s: RunState) => 1.5 + 0.5 * s.cards.deepFreeze + (biomeAt(s.time).id === 'frost' ? 0.5 : 0);
export const slowFactor = (s: RunState) => Math.max(0.15, 0.5 - 0.07 * s.cards.deepFreeze);
export const magnetRadius = (s: RunState) => 90 + 45 * s.cards.emberMagnet;
export const spawnInterval = (t: number) => Math.max(0.45, 1.4 - t * 0.0028);
export const enemyHp = (t: number) => 14 + t * 0.1;
export const freezeSeconds = (s: RunState) => 1 + 0.25 * s.cards.deepFreeze + (biomeAt(s.time).id === 'frost' ? 0.5 : 0);
/** Body size, bigger for elites. */
export const radiusOf = (e: Enemy) => ENEMIES[e.kind].radius * (e.elite ? ELITE_SIZE : 1);
export const steamDamage = (s: RunState) => 20 + 10 * s.cards.combo;
export const steamRadius = (s: RunState) => 70 + 10 * s.cards.combo;
export const shieldRecharge = (s: RunState) => Math.max(14, SHIELD_RECHARGE - 4 * (s.cards.shield - 1));
export const trapEvery = (s: RunState) => Math.max(6, FROST_TRAP_EVERY - 1.5 * (s.cards.frostTrap - 1));
export const critChance = (s: RunState) => (s.cards.critical > 0 ? CRIT_CHANCE + 0.05 * (s.cards.critical - 1) : 0);
/** The Shield card is taken and charged. */
export const shieldUp = (s: RunState) => s.cards.shield > 0 && s.time >= s.shieldReadyAt;

/** Ask the screen to play a sound (the queue is capped so a test run without a screen stays small). */
export function cue(s: RunState, id: SoundId) {
  if (s.sounds.length >= 32) s.sounds.shift();
  s.sounds.push(id);
}

/** A single blow to the lantern (not a steady drain): the Shield takes it if it is up. */
export function hurt(s: RunState, amount: number) {
  if (shieldUp(s)) {
    s.shieldReadyAt = s.time + shieldRecharge(s);
    s.bursts.push({ id: s.nextId++, kind: 'shield', x: s.lantern.x, y: s.lantern.y, age: 0 });
    cue(s, 'shieldBlock');
    return;
  }
  s.lantern.light -= amount;
  s.hurtAt = s.time;
  cue(s, 'lanternDamage');
}

/** The boss on the field, if any (The Long Night wins over the owl). */
export function bossOnField(s: RunState): Enemy | null {
  return s.enemies.find((e) => e.kind === 'longNight') ?? s.enemies.find((e) => e.kind === 'owl') ?? null;
}

/** Make a shadow of the given kind at (x, y). */
export function makeEnemy(s: RunState, kind: EnemyKind, x: number, y: number, elite = false): Enemy {
  const stats = ENEMIES[kind];
  const hp = (stats.flatHp ?? enemyHp(s.time) * stats.hpMul) * (elite ? ELITE_HP : 1);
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
    hitAt: -1,
    actAt: -1,
    redCooldown: 0,
    blueCooldown: 0,
    actTimer: OWL_SWOOP_EVERY,
    callTimer: kind === 'longNight' ? LONG_NIGHT_SPAWN_EVERY : OWL_CALL_EVERY,
    mode: 'circle',
    elite,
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
  s.swappedAt = s.time;
  return true;
}

export function chooseCard(s: RunState, card: CardId): void {
  if (s.status !== 'choosing' || !s.choices.includes(card)) return;
  applyCard(s, card);
  s.choices = [];
  s.status = 'playing';
}

/** Give one level of a card. */
function applyCard(s: RunState, card: CardId): void {
  s.cards[card] += 1;
  if (card === 'blueFlame') s.flames = ['red', 'blue'];
  if (card === 'shield' && s.cards.shield === 1) s.shieldReadyAt = s.time;
  if (card === 'frostTrap' && s.cards.frostTrap === 1) s.trapTimer = 1;
  if (card === 'brighterLantern') {
    s.lantern.maxLight += 20;
    s.lantern.light = Math.min(s.lantern.maxLight, s.lantern.light + 30);
  }
}

/** Up to 3 cards. The first level-up always offers Blue Flame (it teaches the second weapon). */
function openCards(s: RunState): CardId[] {
  const needsBlue: CardId[] = ['deepFreeze', 'combo'];
  return (Object.keys(CARD_INFO) as CardId[]).filter((c) => {
    if (ONE_TIME.includes(c)) return s.cards[c] === 0;
    if (needsBlue.includes(c) && s.cards.blueFlame === 0) return false;
    return s.cards[c] < MAX_CARD_LEVEL;
  });
}

export function rollChoices(s: RunState): CardId[] {
  const open = openCards(s);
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
    const p = pushOutOfSolids(s.lantern.x + (move.x / len) * MOVE_SPEED * dt, s.lantern.y + (move.y / len) * MOVE_SPEED * dt, LANTERN_RADIUS, s.broken);
    s.lantern.x = p.x;
    s.lantern.y = p.y;
  }

  timeline(s, s.time - dt);
  spawn(s, dt);
  stepPortals(s, dt);
  moveEnemies(s, dt);
  stepTraps(s, dt);
  hitWithFlames(s);
  hitProps(s);
  removeDead(s);
  pullEmbers(s, dt);
  openChests(s);
  for (const b of s.bursts) b.age += dt;
  s.bursts = s.bursts.filter((b) => b.age < BURST_SECONDS[b.kind]);
  s.fallen = s.fallen.filter((f) => s.time - f.at < FALLEN_SECONDS);
  s.pickups = s.pickups.filter((p) => s.time - p.at < PICKUP_SECONDS);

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

/** A clear spot at distance d from the lantern, in a random direction. */
function nearPoint(s: RunState, d: number, r: number) {
  const a = random(s) * Math.PI * 2;
  return pushOutOfSolids(s.lantern.x + Math.cos(a) * d, s.lantern.y + Math.sin(a) * d, r, s.broken);
}

/** Fire the timeline's events whose time falls in (prev, now]. */
function timeline(s: RunState, prev: number) {
  const hits = (at: number) => prev < at && s.time >= at;
  for (const at of MINI_BOSS_AT) {
    if (!hits(at)) continue;
    openPortal(s, [{ kind: 'owl', elite: false }]);
    cue(s, 'bossWarning');
  }
  if (hits(LONG_NIGHT_AT)) {
    openPortal(s, [{ kind: 'longNight', elite: false }]);
    cue(s, 'bossWarning');
  }
  for (const at of AMBUSH_AT) {
    if (!hits(at)) continue;
    const pack: Portal['spawns'] = [];
    for (let i = 0; i < AMBUSH_SIZE; i++) pack.push({ kind: pickKind(s), elite: false });
    pack.push({ kind: pickKind(s), elite: true });
    openPortal(s, pack);
  }
  for (const at of MILESTONE_CHEST_AT) {
    if (hits(at) && random(s) < MILESTONE_CHEST_CHANCE) {
      const p = nearPoint(s, 150, 30);
      dropChest(s, p.x, p.y, 'milestone');
    }
  }
}

export function openPortal(s: RunState, spawns: Portal['spawns']): Portal {
  const p = nearPoint(s, PORTAL_DISTANCE, 40);
  const portal = { id: s.nextId++, x: p.x, y: p.y, age: 0, spawns, done: false };
  s.portals.push(portal);
  return portal;
}

function stepPortals(s: RunState, dt: number) {
  for (const p of s.portals) {
    p.age += dt;
    if (!p.done && p.age >= PORTAL_WARN) {
      p.done = true;
      p.spawns.forEach((sp, i) => {
        const a = (i / p.spawns.length) * Math.PI * 2;
        const r = p.spawns.length > 1 ? 30 : 0;
        s.enemies.push(makeEnemy(s, sp.kind, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, sp.elite));
      });
    }
  }
  s.portals = s.portals.filter((p) => p.age < PORTAL_WARN + PORTAL_LINGER);
}

function rollRarity(s: RunState, from: keyof typeof CHEST_ODDS): Rarity {
  const odds = CHEST_ODDS[from];
  const total = Object.values(odds).reduce((a, b) => a + b, 0);
  let r = random(s) * total;
  for (const k of ['common', 'rare', 'epic', 'legendary'] as Rarity[]) {
    r -= odds[k];
    if (r < 0) return k;
  }
  return 'common';
}

export function dropChest(s: RunState, x: number, y: number, from: keyof typeof CHEST_ODDS): Chest | null {
  if (s.chests.filter((c) => c.openedAt < 0).length >= MAX_CHESTS) return null;
  const chest = { id: s.nextId++, x, y, rarity: rollRarity(s, from), openedAt: -1 };
  s.chests.push(chest);
  return chest;
}

function openChests(s: RunState) {
  for (const c of s.chests) {
    if (c.openedAt < 0 && Math.hypot(c.x - s.lantern.x, c.y - s.lantern.y) <= CHEST_OPEN_RADIUS) {
      c.openedAt = s.time;
      s.tally.chestsOpened += 1;
      cue(s, 'chestOpen');
      s.lastReward = { text: openChest(s, c.rarity, c), rarity: c.rarity, at: s.time };
    }
  }
  s.chests = s.chests.filter((c) => c.openedAt < 0 || s.time - c.openedAt < CHEST_OPEN_SECONDS);
}

function heal(s: RunState, amount: number) {
  s.lantern.light = Math.min(s.lantern.maxLight, s.lantern.light + amount);
  s.healedAt = s.time;
  s.bursts.push({ id: s.nextId++, kind: 'heal', x: s.lantern.x, y: s.lantern.y, age: 0 });
  cue(s, 'lanternRestore');
}

/** Leave Light Essences in a little ring around (x, y). */
function dropEssences(s: RunState, x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    const r = n > 1 ? 26 : 0;
    s.essences.push({ id: s.nextId++, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
  }
}

/** Give a chest's reward and say what it was. */
export function openChest(s: RunState, rarity: Rarity, at: { x: number; y: number } = s.lantern): string {
  const freeCard = () => {
    const open = openCards(s);
    if (open.length === 0) return null;
    const c = open[Math.floor(random(s) * open.length)];
    applyCard(s, c);
    return CARD_INFO[c].title;
  };
  if (rarity === 'common') {
    if (random(s) < 0.5) {
      s.xp += 6;
      s.embersCollected += 6;
      return '+6 embers';
    }
    dropEssences(s, at.x, at.y, CHEST_ESSENCES);
    return `${CHEST_ESSENCES} Light Essences`;
  }
  if (rarity === 'rare') {
    s.surgeUntil = s.time + SURGE_SECONDS;
    return 'Elemental surge! Flames hit harder';
  }
  if (rarity === 'epic') {
    const c = freeCard();
    if (c) return `${c} +1`;
    heal(s, s.lantern.maxLight);
    return 'Full light!';
  }
  const pick = random(s);
  if (pick < 1 / 3 && (s.cards.revive === 0 || s.revived)) {
    if (s.cards.revive === 0) s.cards.revive = 1;
    s.revived = false;
    return 'Extra life!';
  }
  if (pick < 2 / 3) {
    const a = freeCard();
    const b = freeCard();
    if (a) return b ? `${a} +1, ${b} +1` : `${a} +1`;
  }
  heal(s, s.lantern.maxLight);
  return 'Full light!';
}

function spawn(s: RunState, dt: number) {
  s.spawnTimer -= dt;
  while (s.spawnTimer <= 0) {
    s.spawnTimer += spawnInterval(s.time);
    if (s.enemies.length >= MAX_ENEMIES) continue;
    const kind = pickKind(s);
    const p = edgePoint(s);
    s.enemies.push(makeEnemy(s, kind, p.x, p.y));
  }
}

/** A flame or the lantern touches an enemy when their centres are this close. */
const touchDistance = (e: Enemy, base: number) => base + radiusOf(e) - ENEMIES.wisp.radius;
/** Shadows that fly over rocks and logs. */
const FLIES: EnemyKind[] = ['moth', 'owl', 'longNight'];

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
    const speed = stats.speed * (e.slow > 0 ? slowFactor(s) : 1) * (biomeAt(s.time).id === 'longNight' ? NIGHT_SPEED : 1);
    const onLantern = d <= touchDistance(e, LANTERN_RADIUS);

    if (e.kind === 'owl') {
      moveOwl(s, e, born, dx / d, dy / d, d, speed, onLantern, dt);
      continue;
    }
    if (e.kind === 'longNight') {
      e.callTimer -= dt;
      if (e.callTimer <= 0) {
        e.callTimer += LONG_NIGHT_SPAWN_EVERY;
        e.actAt = s.time;
        s.bursts.push({ id: s.nextId++, kind: 'dark', x: e.x, y: e.y, age: 0 });
        cue(s, 'shadowCast');
        for (const side of [-1, 1]) born.push(makeEnemy(s, 'wisp', e.x + side * 40, e.y));
      }
      if (onLantern) s.lantern.light -= LONG_NIGHT_DRAIN * dt;
      else advance(e, dx / d, dy / d, Math.min(speed * dt, d));
      continue;
    }
    if (onLantern) {
      hurt(s, stats.contact);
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
    if (FLIES.includes(e.kind)) advance(e, ux, uy, speed * dt);
    else walk(s, e, ux, uy, speed * dt);
  }
  s.enemies.push(...born);
}

/** Move on foot: slide round rocks and logs, and turn aside when stuck straight behind one. */
function walk(s: RunState, e: Enemy, ux: number, uy: number, dist: number) {
  const r = radiusOf(e) * 0.7;
  const tryMove = (vx: number, vy: number) => pushOutOfSolids(e.x + vx * dist, e.y + vy * dist, r, s.broken);
  let p = tryMove(ux, uy);
  if (Math.hypot(p.x - e.x, p.y - e.y) < dist * 0.3) {
    const side = e.id % 2 ? 1 : -1;
    p = tryMove(-uy * side, ux * side);
  }
  e.x = p.x;
  e.y = p.y;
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
  if (e.mode === 'telegraph') {
    if (s.time - e.actAt >= OWL_TELEGRAPH) e.mode = 'swoop';
    return;
  }
  if (e.mode === 'swoop') {
    if (onLantern) {
      hurt(s, ENEMIES.owl.contact);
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
    e.mode = 'telegraph';
    e.actAt = s.time;
    cue(s, 'shadowCast');
  }
}

/** Critical Burst: sometimes a flame hit counts double. */
function critical(s: RunState, e: Enemy): number {
  if (s.cards.critical === 0 || random(s) >= critChance(s)) return 1;
  s.bursts.push({ id: s.nextId++, kind: 'crit', x: e.x, y: e.y, age: 0 });
  cue(s, 'enemyHit');
  return 2;
}

function hitWithFlames(s: RunState) {
  for (const f of flamePositions(s)) {
    const lead = f.kind === s.lead;
    for (const e of s.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - f.x, e.y - f.y) > touchDistance(e, FLAME_HIT_RADIUS)) continue;
      // The streak points from the lantern out through the shadow.
      const angle = Math.atan2(e.y - s.lantern.y, e.x - s.lantern.x);
      if (f.kind === 'red' && e.redCooldown === 0) {
        if (e.frozen > 0 && s.cards.combo > 0) {
          e.frozen = 0;
          steamBlast(s, e.x, e.y);
        }
        e.hp -= redDamage(s) * critical(s, e);
        e.burn = burnSeconds(s);
        e.frozen = 0; // fire melts the ice
        e.redCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
        e.hitAt = s.time;
        s.flameHitAt.red = s.time;
        s.bursts.push({ id: s.nextId++, kind: 'fire', x: e.x, y: e.y, age: 0, angle });
        cue(s, 'fireCast');
      } else if (f.kind === 'blue' && e.blueCooldown === 0) {
        const alreadySlowed = e.slow > 0;
        e.hp -= blueDamage(s) * critical(s, e);
        e.slow = slowSeconds(s);
        if (alreadySlowed && !ENEMIES[e.kind].boss) {
          freeze(s, e);
          s.bursts.push({ id: s.nextId++, kind: 'ice', x: e.x, y: e.y, age: 0, angle });
        }
        e.blueCooldown = lead ? 0.35 : 0.6;
        e.hitFlash = 0.15;
        e.hitAt = s.time;
        s.flameHitAt.blue = s.time;
        cue(s, 'iceCast');
      }
    }
  }
}

function freeze(s: RunState, e: Enemy) {
  e.frozen = freezeSeconds(s);
  s.tally.freezes += 1;
}

/** Frost Trap: every few seconds a freezing ring is left where the lantern is; it freezes shadows that come in. */
function stepTraps(s: RunState, dt: number) {
  if (s.cards.frostTrap > 0) {
    s.trapTimer -= dt;
    if (s.trapTimer <= 0) {
      s.trapTimer += trapEvery(s);
      s.traps.push({ id: s.nextId++, x: s.lantern.x, y: s.lantern.y, age: 0 });
      cue(s, 'iceCast');
    }
  }
  for (const t of s.traps) {
    t.age += dt;
    for (const e of s.enemies) {
      if (e.hp > 0 && e.frozen <= 0 && !ENEMIES[e.kind].boss && Math.hypot(e.x - t.x, e.y - t.y) <= TRAP_RADIUS + radiusOf(e)) freeze(s, e);
    }
  }
  s.traps = s.traps.filter((t) => t.age < TRAP_SECONDS);
}

/** Where a breakable prop can be hit: the middle of its body. */
function propCentre(p: { kind: PropKind; x: number; y: number }) {
  return { x: p.x, y: p.y + (COLLIDERS[p.kind]?.dy ?? -22) };
}
const PROP_HIT_RADIUS = 30;

/** Flames break crystals and rune pots they pass through. */
function hitProps(s: RunState) {
  for (const f of flamePositions(s)) {
    for (const p of breakablesNear(f.x, f.y, 60)) {
      if (s.broken[p.key] || (s.propReadyAt[p.key] ?? 0) > s.time) continue;
      const c = propCentre(p);
      if (Math.hypot(c.x - f.x, c.y - f.y) > FLAME_HIT_RADIUS + PROP_HIT_RADIUS) continue;
      const info = BREAKABLE[p.kind]!;
      const hp = (s.propHp[p.key] ?? info.hp) - (f.kind === 'red' ? redDamage(s) : blueDamage(s));
      s.propReadyAt[p.key] = s.time + 0.35;
      s.bursts.push({ id: s.nextId++, kind: f.kind === 'red' ? 'fire' : 'ice', x: c.x, y: c.y, age: 0 });
      if (hp > 0) {
        s.propHp[p.key] = hp;
        continue;
      }
      s.broken[p.key] = true;
      delete s.propHp[p.key];
      cue(s, 'potBreak');
      for (let i = 0; i < info.embers; i++) {
        const a = (i / info.embers) * Math.PI * 2;
        s.embers.push({ id: s.nextId++, x: c.x + Math.cos(a) * 18, y: c.y + Math.sin(a) * 18 });
      }
      if (p.kind === 'pot' && random(s) < POT_ESSENCE_CHANCE) dropEssences(s, c.x, c.y + 20, 1);
    }
  }
}

/** Fire meets ice: a blast of steam that hurts every shadow nearby. */
function steamBlast(s: RunState, x: number, y: number) {
  const reach = steamRadius(s);
  for (const e of s.enemies) {
    if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= reach + radiusOf(e)) {
      e.hp -= steamDamage(s);
      e.hitFlash = 0.15;
      e.hitAt = s.time;
    }
  }
  s.tally.steamBlasts += 1;
  s.bursts.push({ id: s.nextId++, kind: 'steam', x, y, age: 0 });
  cue(s, 'fusionBlast');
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
    if (e.hp > 0) {
      alive.push(e);
      continue;
    }
    if (s.fallen.length < 40) s.fallen.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, at: s.time, elite: e.elite });
    if (e.hp !== -Infinity) {
      s.kills += 1;
      cue(s, 'enemyDefeat');
      if (e.kind === 'owl') s.tally.owlsBeaten += 1;
      if (e.kind === 'longNight') {
        s.tally.longNightBeaten += 1;
        s.bursts.push({ id: s.nextId++, kind: 'dark', x: e.x, y: e.y, age: 0 });
      }
      const drops = ENEMIES[e.kind].embers * (e.elite ? ELITE_EMBERS : 1);
      if (e.kind === 'owl') dropChest(s, e.x, e.y, 'miniBoss');
      else if (e.kind === 'longNight') dropChest(s, e.x, e.y, 'boss');
      else if (random(s) < (e.elite ? ELITE_CHEST_CHANCE : CHEST_DROP_CHANCE)) dropChest(s, e.x, e.y, 'enemy');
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
  s.embers = pull(s, s.embers, dt, (m) => {
    s.xp += 1;
    s.embersCollected += 1;
    if (s.pickups.length < 30) s.pickups.push({ id: m.id, kind: 'ember', x: m.x, y: m.y, at: s.time });
    cue(s, 'emberPickup');
  });
  s.essences = pull(s, s.essences, dt, (m) => {
    s.pickups.push({ id: m.id, kind: 'essence', x: m.x, y: m.y, at: s.time });
    heal(s, s.lantern.maxLight * LIGHT_ESSENCE_HEAL);
  });
}

/** Drift pickups in reach toward the lantern; collect the ones that touch it. Returns those left. */
function pull(s: RunState, items: Ember[], dt: number, collect: (m: Ember) => void): Ember[] {
  const reach = magnetRadius(s);
  const kept: Ember[] = [];
  for (const m of items) {
    const dx = s.lantern.x - m.x;
    const dy = s.lantern.y - m.y;
    const d = Math.hypot(dx, dy);
    if (d <= EMBER_COLLECT_RADIUS) {
      collect(m);
      continue;
    }
    if (d <= reach) {
      const move = Math.min(d, EMBER_PULL_SPEED * dt);
      m.x += (dx / d) * move;
      m.y += (dy / d) * move;
    }
    kept.push(m);
  }
  return kept;
}
