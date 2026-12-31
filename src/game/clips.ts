// Picks which Phase 5 animation clip each character plays, from the run state alone.
import { RIGS, type Clip, type Rig } from './anim';
import { FUZZY } from './fuzzyAnim';
import { LANTERN_RADIUS, SHADE_RANGE, lightFraction, radiusOf, type Enemy, type FlameKind, type RunState } from './sim';

export interface Pose {
  rig: Rig;
  clip: Clip;
  frame: number;
}

export const clipMs = (clip: Clip) => clip.ms.reduce((a, b) => a + b, 0);

/** The frame showing `ms` into a clip. A looping clip wraps; any other holds its last frame. */
export function frameAt(clip: Clip, ms: number, loop = clip.loop): number {
  const total = clipMs(clip);
  let t = Math.max(0, ms);
  if (loop) t %= total;
  else if (t >= total) return clip.ms.length - 1;
  for (let i = 0; i < clip.ms.length; i++) {
    if (t < clip.ms[i]) return i;
    t -= clip.ms[i];
  }
  return clip.ms.length - 1;
}

export const pose = (rig: Rig, name: string, ms: number, loop?: boolean): Pose => {
  const clip = rig.clips[name];
  return { rig, clip, frame: frameAt(clip, ms, loop) };
};

export const within = (rig: Rig, name: string, since: number, now: number) =>
  since >= 0 && rig.clips[name] !== undefined && (now - since) * 1000 < clipMs(rig.clips[name]);

/** Bloblings are small blobs, so they share the Gloom Blob's animations. */
export const rigOf = (kind: Enemy['kind']): Rig => RIGS[kind === 'blobling' ? 'blob' : kind];

/** An enemy's current pose: spawning, its special move, being hit, attacking, frozen still, or moving. */
export function enemyPose(s: RunState, e: Enemy): Pose {
  const rig = rigOf(e.kind);
  const now = s.time;
  if (e.age * 1000 < clipMs(rig.clips.spawn)) return pose(rig, 'spawn', e.age * 1000);
  if (e.frozen > 0) return pose(rig, 'move', 0);
  if (e.kind === 'owl' && (e.mode === 'telegraph' || e.mode === 'swoop')) return pose(rig, 'specialAttack', (now - e.actAt) * 1000, false);
  if (e.kind === 'longNight' && within(rig, 'specialAttack', e.actAt, now)) return pose(rig, 'specialAttack', (now - e.actAt) * 1000);
  if (within(rig, 'hit', e.hitAt, now)) return pose(rig, 'hit', (now - e.hitAt) * 1000);
  const d = Math.hypot(e.x - s.lantern.x, e.y - s.lantern.y);
  const attacking = e.kind === 'shade' ? d <= SHADE_RANGE : d <= LANTERN_RADIUS + radiusOf(e) + 40;
  if (attacking) return pose(rig, 'attack', now * 1000, true);
  return pose(rig, 'move', e.age * 1000, true);
}

/** A defeated enemy's fall, `ms` after it died. */
export const defeatPose = (kind: Enemy['kind'], ms: number): Pose => pose(rigOf(kind), 'defeat', ms);

/** A flame swings when it hits something and flinches when the lantern is hurt. */
export function flamePose(s: RunState, kind: FlameKind): Pose {
  const rig = RIGS[kind === 'red' ? 'redFlame' : 'blueFlame'];
  if (within(rig, 'hit', s.hurtAt, s.time)) return pose(rig, 'hit', (s.time - s.hurtAt) * 1000);
  const hitAt = s.flameHitAt[kind];
  if (within(rig, 'attack', hitAt, s.time)) return pose(rig, 'attack', (s.time - hitAt) * 1000);
  return pose(rig, 'idleMotion', s.time * 1000);
}

/** The lantern plays its restore clip right after it is healed; null means draw the still lantern. */
export function lanternPose(s: RunState): Pose | null {
  const rig = RIGS.lantern;
  return within(rig, 'restore', s.healedAt, s.time) ? pose(rig, 'restore', (s.time - s.healedAt) * 1000) : null;
}

/** An ember's pickup sparkle, `ms` after it was collected. */
export const pickupPose = (ms: number): Pose => pose(RIGS.ember, 'pickup', ms);

/** Below this share of light, a resting Fuzzy Sprite looks worried. */
export const FUZZY_WORRIED_LIGHT = 0.35;

/**
 * Fuzzy Sprite's pose. `sinceMs` is how long the run has been in its current state on the real clock (the run's own
 * clock stops when it ends or a card is being chosen). It celebrates on a level-up and at dawn, fades away when the
 * lantern goes out, flinches when the lantern is hit, hops when you swap flames, runs while the lantern moves, and
 * otherwise idles, looking worried when the light is low.
 */
export function fuzzyPose(s: RunState, moving: boolean, sinceMs: number): Pose {
  if (s.status === 'lost') return pose(FUZZY, 'defeat', sinceMs);
  if (s.status === 'won' || s.status === 'choosing') return pose(FUZZY, 'celebration', sinceMs);
  if (within(FUZZY, 'hurt', s.hurtAt, s.time)) return pose(FUZZY, 'hurt', (s.time - s.hurtAt) * 1000);
  if (within(FUZZY, 'jump', s.swappedAt, s.time)) return pose(FUZZY, 'jump', (s.time - s.swappedAt) * 1000);
  if (moving) return pose(FUZZY, 'run', s.time * 1000);
  if (lightFraction(s) < FUZZY_WORRIED_LIGHT) return pose(FUZZY, 'worried', 0);
  return pose(FUZZY, 'idle', s.time * 1000);
}
