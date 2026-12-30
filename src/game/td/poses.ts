// Which animation each character plays in a tower defense level, from the level's state alone.
import { FUZZY_WORRIED_LIGHT, pose, type Pose, rigOf, within } from '../clips';
import { RIGS } from '../anim';
import { FUZZY } from '../fuzzyAnim';
import type { Track } from '../soundPlan';
import { BOSSES, LANTERN_LIGHT, pathLength, SHADE_STOP } from './rules';
import type { TdEnemy, TdState, TdTower } from './td';

/** An enemy walks, flinches when hit, holds still when frozen or stunned, and attacks close to the lantern. */
export function tdEnemyPose(s: TdState, e: TdEnemy): Pose {
  const rig = rigOf(e.kind);
  const age = (s.time - e.bornAt) * 1000;
  if (s.time < e.freezeUntil || s.time < e.stunUntil) return pose(rig, 'move', 0);
  if (within(rig, 'hit', e.hitAt, s.time)) return pose(rig, 'hit', (s.time - e.hitAt) * 1000);
  const left = pathLength(s.level.paths[e.path]) - e.dist;
  if (left <= (e.kind === 'shade' ? SHADE_STOP : 50)) return pose(rig, 'attack', age, true);
  return pose(rig, 'move', age, true);
}

/** A tower's flame swings when it fires. */
export function towerPose(s: TdState, t: TdTower, flame: 'red' | 'blue'): Pose {
  const rig = RIGS[flame === 'red' ? 'redFlame' : 'blueFlame'];
  if (within(rig, 'attack', t.firedAt, s.time)) return pose(rig, 'attack', (s.time - t.firedAt) * 1000);
  return pose(rig, 'idleMotion', s.time * 1000);
}

/** Fuzzy Sprite at the lantern's side. `endedMs` is how long ago the level ended, on the real clock. */
export function tdFuzzyPose(s: TdState, endedMs: number): Pose {
  if (s.phase === 'lost') return pose(FUZZY, 'defeat', endedMs);
  if (s.phase === 'won') return pose(FUZZY, 'celebration', endedMs);
  if (within(FUZZY, 'jump', s.pulseAt, s.time)) return pose(FUZZY, 'jump', (s.time - s.pulseAt) * 1000);
  if (within(FUZZY, 'hurt', s.hurtAt, s.time)) return pose(FUZZY, 'hurt', (s.time - s.hurtAt) * 1000);
  if (s.light / LANTERN_LIGHT < FUZZY_WORRIED_LIGHT) return pose(FUZZY, 'worried', 0);
  return pose(FUZZY, 'idle', s.time * 1000);
}

/** Boss music while a boss walks, combat music during a wave, ambience while building. */
export function tdMusic(s: TdState): Track | null {
  if (s.phase === 'won' || s.phase === 'lost') return null;
  if (s.enemies.some((e) => BOSSES.includes(e.kind))) return 'boss';
  return s.phase === 'wave' ? 'combat' : 'woodland';
}
