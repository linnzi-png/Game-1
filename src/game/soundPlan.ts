// Which music plays and which sound cues get through, decided from the run alone so it can be tested.
import { biomeAt, bossOnField, type RunState, type SoundId } from './sim';

export type Track = 'woodland' | 'combat' | 'boss';
/** Every sound effect in Linnzi's Phase 7 pack: the run's cues plus menu and achievement sounds. */
export type Sfx = SoundId | 'uiTap' | 'upgradeSelect' | 'frostPickup' | 'towerPlaced' | 'towerUpgraded' | 'towerSold' | 'waveStart' | 'lanternReached';

/** Woodland ambience in the first biome, rising combat in Frozen Hollow and Emberwood, the boss track for the Owl and The Long Night. */
export function musicFor(s: RunState): Track {
  if (biomeAt(s.time).id === 'longNight') return 'boss';
  if (bossOnField(s)) return 'boss';
  return biomeAt(s.time).id === 'woodland' ? 'woodland' : 'combat';
}

/** Shortest gap between two plays of the same sound, in seconds; busy sounds would turn into noise without it. */
export const SFX_GAP: Partial<Record<Sfx, number>> = {
  fireCast: 0.09,
  iceCast: 0.09,
  enemyHit: 0.07,
  enemyDefeat: 0.08,
  emberPickup: 0.06,
  potBreak: 0.1,
  lanternDamage: 0.25,
  lanternReached: 0.25,
};

/** The cues to play now: each sound once per frame at most, and not again before its gap has passed. Updates `last`. */
export function throttle(cues: readonly Sfx[], now: number, last: Partial<Record<Sfx, number>>): Sfx[] {
  const out: Sfx[] = [];
  for (const id of cues) {
    if (out.includes(id)) continue;
    const prev = last[id];
    if (prev !== undefined && now - prev < (SFX_GAP[id] ?? 0)) continue;
    last[id] = now;
    out.push(id);
  }
  return out;
}
