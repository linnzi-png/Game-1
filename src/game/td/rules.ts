// Last Lantern tower defense: the rules of one level, with no drawing. Every number here is a starting value to
// balance in play. Linnzi's design (2026-12-29): fixed paths, set build spots, Red / Blue / Steam Fusion towers with
// three upgrade levels bought with embers, selling for part of the cost, Fuzzy Sprite collecting embers and firing a
// Lantern Pulse, and 1 to 3 stars from the lantern's light left.
import type { EnemyKind } from '../sim';

export interface Point {
  x: number;
  y: number;
}

export type TowerKind = 'red' | 'blue' | 'steam';

/** One group of enemies in a wave: `count` of `kind`, `gap` seconds apart, starting `delay` seconds in, on `path`. */
export interface Group {
  kind: EnemyKind;
  count: number;
  gap: number;
  delay: number;
  path: number;
}

export interface LevelDef {
  id: string;
  name: string;
  biome: 'woodland' | 'frozen' | 'emberwood' | 'longNight';
  /** The map's size in map units; the screen scales it to fit. */
  size: { w: number; h: number };
  lantern: Point;
  /** Each path runs from where enemies enter to the lantern. Paths that start together are a branch. */
  paths: Point[][];
  spots: Point[];
  startEmbers: number;
  waves: Group[][];
}

// ---- Towers ----------------------------------------------------------------

export interface TowerStats {
  range: number;
  /** Seconds between shots. */
  every: number;
  damage: number;
  /** Red: burn damage per second, for BURN_SECONDS. */
  burn?: number;
  /** Blue: speed multiplier while slowed, and how long. */
  slow?: number;
  slowFor?: number;
  /** Blue level 3: every third hit freezes for this long. */
  freezeFor?: number;
  /** Steam: the blast radius around the target. */
  splash?: number;
}

/** Index 0 is level 1. */
export const TOWERS: Record<TowerKind, { cost: number[]; stats: TowerStats[] }> = {
  red: {
    cost: [50, 45, 80],
    stats: [
      { range: 150, every: 0.8, damage: 10, burn: 3 },
      { range: 165, every: 0.7, damage: 15, burn: 5 },
      { range: 180, every: 0.6, damage: 22, burn: 8 },
    ],
  },
  blue: {
    cost: [50, 40, 75],
    stats: [
      { range: 140, every: 1.0, damage: 4, slow: 0.55, slowFor: 2 },
      { range: 155, every: 0.9, damage: 6, slow: 0.45, slowFor: 2.5 },
      { range: 170, every: 0.8, damage: 8, slow: 0.4, slowFor: 3, freezeFor: 1.2 },
    ],
  },
  steam: {
    cost: [90, 70, 110],
    stats: [
      { range: 130, every: 1.6, damage: 12, splash: 70 },
      { range: 140, every: 1.5, damage: 18, splash: 80 },
      { range: 150, every: 1.4, damage: 26, splash: 95 },
    ],
  },
};
export const BURN_SECONDS = 3;
/** Selling gives back this share of everything spent on the tower. */
export const SELL_REFUND = 0.6;

// ---- Enemies ---------------------------------------------------------------

/** hp, speed (map units per second), embers dropped, light taken on reaching the lantern. */
export const ENEMIES: Record<EnemyKind, { hp: number; speed: number; embers: number; damage: number }> = {
  wisp: { hp: 22, speed: 42, embers: 4, damage: 4 },
  moth: { hp: 14, speed: 78, embers: 4, damage: 3 },
  blob: { hp: 70, speed: 28, embers: 8, damage: 8 },
  blobling: { hp: 18, speed: 40, embers: 2, damage: 3 },
  shade: { hp: 45, speed: 34, embers: 8, damage: 6 },
  owl: { hp: 420, speed: 46, embers: 60, damage: 25 },
  longNight: { hp: 1400, speed: 20, embers: 150, damage: 60 },
};
/** A shade stops this far from the lantern (along its path) and dims it from there. */
export const SHADE_STOP = 150;
export const SHADE_EVERY = 2;
export const SHADE_DIM = 3;
/** Each wave a level goes on, enemies get this much more health. */
export const WAVE_HP_GROWTH = 0.08;

// ---- Lantern, Fuzzy Sprite and stars ---------------------------------------

export const LANTERN_LIGHT = 100;
/** Fuzzy Sprite picks up embers dropped this close to the lantern straight away; the rest at the end of each wave. */
export const FUZZY_REACH = 220;
/** Lantern Pulse: pushes enemies near the lantern back along their path and stuns them. */
export const PULSE_RADIUS = 200;
export const PULSE_PUSH = 120;
export const PULSE_STUN = 1.5;
export const PULSE_COOLDOWN = 25;
/** Bosses resist the push: they move back only this share of it. The stun still lands in full. */
export const BOSS_PUSH_SHARE = 0.25;
export const BOSSES: readonly EnemyKind[] = ['owl', 'longNight'];

/** Stars from the share of light left when the level is won. */
export function starsFor(lightShare: number): 0 | 1 | 2 | 3 {
  if (lightShare <= 0) return 0;
  if (lightShare >= 0.9) return 3;
  if (lightShare >= 0.5) return 2;
  return 1;
}

// ---- Path geometry ---------------------------------------------------------

export function pathLength(path: Point[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return d;
}

/** The point `dist` along a path (clamped to its ends). */
export function pointAt(path: Point[], dist: number): Point {
  let left = Math.max(0, dist);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= seg) {
      const t = seg === 0 ? 0 : left / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= seg;
  }
  return { ...path[path.length - 1] };
}
