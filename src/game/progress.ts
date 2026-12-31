// Saved progress: achievements, lifetime statistics and settings. recordRun is pure; storage is in profileStore.ts.
import type { RunState } from './sim';
import type { Sfx } from './soundPlan';

export type AchievementId = 'firstLight' | 'emberMaster' | 'frostMaster' | 'fusionMaster' | 'owlVictory' | 'longNightVictory';

export interface Achievement {
  id: AchievementId;
  title: string;
  text: string;
  /** Played when it unlocks. */
  sound: Sfx;
  /** Colour of the glow behind its emblem as it unlocks. */
  glow: string;
  earned: (run: RunState) => boolean;
}

export const EMBER_MASTER = 500;
export const FROST_MASTER = 100;
export const FUSION_MASTER = 25;

/** Linnzi's six achievements (approved 2026-12-29), in gallery order. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'firstLight', title: 'First Light', text: 'Reach dawn', sound: 'lanternRestore', glow: '#ffd27a', earned: (r) => r.status === 'won' },
  { id: 'emberMaster', title: 'Ember Master', text: `Collect ${EMBER_MASTER} embers in one run`, sound: 'emberPickup', glow: '#ff8a3c', earned: (r) => r.embersCollected >= EMBER_MASTER },
  { id: 'frostMaster', title: 'Frost Master', text: `Freeze ${FROST_MASTER} shadows in one run`, sound: 'frostPickup', glow: '#7fd4ff', earned: (r) => r.tally.freezes >= FROST_MASTER },
  { id: 'fusionMaster', title: 'Fusion Master', text: `Trigger ${FUSION_MASTER} Steam Blasts in one run`, sound: 'fusionBlast', glow: '#d79bff', earned: (r) => r.tally.steamBlasts >= FUSION_MASTER },
  { id: 'owlVictory', title: 'Hollow Owl Victory', text: 'Defeat the Hollow Owl', sound: 'chestOpen', glow: '#b9a3ff', earned: (r) => r.tally.owlsBeaten > 0 },
  { id: 'longNightVictory', title: 'Long Night Victory', text: 'Defeat The Long Night before dawn', sound: 'upgradeSelect', glow: '#8f7bff', earned: (r) => r.tally.longNightBeaten > 0 },
];

export interface LifetimeStats {
  runs: number;
  dawns: number;
  /** Longest single run, in seconds. */
  bestTime: number;
  totalTime: number;
  kills: number;
  embers: number;
  owlsBeaten: number;
  longNightsBeaten: number;
  chestsOpened: number;
}

export interface Settings {
  music: boolean;
  sfx: boolean;
}

export interface Profile {
  version: 1;
  /** When each achievement unlocked (milliseconds since 1970). */
  unlocked: Partial<Record<AchievementId, number>>;
  stats: LifetimeStats;
  settings: Settings;
  /** Best stars earned on each tower defense level, by level id. */
  stars: Record<string, number>;
}

export const newProfile = (): Profile => ({
  version: 1,
  unlocked: {},
  stats: { runs: 0, dawns: 0, bestTime: 0, totalTime: 0, kills: 0, embers: 0, owlsBeaten: 0, longNightsBeaten: 0, chestsOpened: 0 },
  settings: { music: true, sfx: true },
  stars: {},
});

/** Adds a finished run to the profile. Returns the new profile and the achievements this run unlocked for the first time. */
export function recordRun(profile: Profile, run: RunState, now: number): { profile: Profile; unlocked: AchievementId[] } {
  const st = profile.stats;
  const stats: LifetimeStats = {
    runs: st.runs + 1,
    dawns: st.dawns + (run.status === 'won' ? 1 : 0),
    bestTime: Math.max(st.bestTime, run.time),
    totalTime: st.totalTime + run.time,
    kills: st.kills + run.kills,
    embers: st.embers + run.embersCollected,
    owlsBeaten: st.owlsBeaten + run.tally.owlsBeaten,
    longNightsBeaten: st.longNightsBeaten + run.tally.longNightBeaten,
    chestsOpened: st.chestsOpened + run.tally.chestsOpened,
  };
  const unlocked = ACHIEVEMENTS.filter((a) => profile.unlocked[a.id] === undefined && a.earned(run)).map((a) => a.id);
  const times = { ...profile.unlocked };
  for (const id of unlocked) times[id] = now;
  return { profile: { ...profile, unlocked: times, stats }, unlocked };
}

/** Keeps the best stars earned on a level. */
export const recordStars = (p: Profile, levelId: string, stars: number): Profile => (stars > (p.stars[levelId] ?? 0) ? { ...p, stars: { ...p.stars, [levelId]: stars } } : p);

/** Reads a saved profile. Anything that is not a version 1 profile is an error, so a bad save is never silently replaced. */
export function parseProfile(json: string): Profile {
  const p = JSON.parse(json) as Profile;
  if (p?.version !== 1 || typeof p.stats !== 'object' || typeof p.settings !== 'object' || typeof p.unlocked !== 'object') {
    throw new Error('Saved progress is not a Last Lantern version 1 profile');
  }
  // Fill in any statistic added after the save was written.
  return { ...newProfile(), ...p, stats: { ...newProfile().stats, ...p.stats }, settings: { ...newProfile().settings, ...p.settings } };
}
