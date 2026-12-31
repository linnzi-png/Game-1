import type { ImageSourcePropType } from 'react-native';
import type { BurstKind, CardId, Rarity } from './sim';

/** All art is Linnzi's: the character board, the Blue and Red Flame redesigns, and the Last Lantern art packs. */
export const ART = {
  ground: require('../../assets/lantern/forest-ground.jpg'),
  lanternHealthy: require('../../assets/lantern/lantern-healthy.png'),
  lanternDamaged: require('../../assets/lantern/lantern-damaged.png'),
  lanternCritical: require('../../assets/lantern/lantern-critical.png'),
  // Refined ember (Phase 6 refined items): the sharper item style Linnzi chose.
  ember: require('../../assets/world/ember.png'),
  lightEssence: require('../../assets/world/light-essence.png'),
  blueFlame: require('../../assets/lantern/blue-flame.png'),
} satisfies Record<string, ImageSourcePropType>;

// Characters and enemies animate from the Phase 5 sprite sheets in anim.ts.

export const BURST_ART: Record<BurstKind, ImageSourcePropType> = {
  fire: require('../../assets/lantern/fire-hit.png'),
  ice: require('../../assets/lantern/ice-freeze.png'),
  steam: require('../../assets/lantern/steam-blast.png'),
  crit: require('../../assets/fx/critical-burst.png'),
  dark: require('../../assets/fx/darkness-explosion.png'),
  heal: require('../../assets/fx/healing-pulse.png'),
  shield: require('../../assets/fx/protective-shield.png'),
};

/** Linnzi's Phase 5 combat effects, sized by tools/prepare_phase5_7_art.py. */
export const FX = {
  fireStreak: require('../../assets/fx/fire-projectile.png'),
  iceStreak: require('../../assets/fx/ice-projectile.png'),
  shadowOrb: require('../../assets/fx/shadow-orb.png'),
  burn: require('../../assets/fx/burn-status.png'),
  frozen: require('../../assets/fx/frozen-status.png'),
  warning: require('../../assets/fx/attack-warning-ring.png'),
  shield: require('../../assets/fx/protective-shield.png'),
  frostTrap: require('../../assets/fx/frost-trap.png'),
} as const;

/** The ice overlay drawn on a frozen enemy. */
export const ICE_ART: ImageSourcePropType = BURST_ART.ice;

export const CARD_ART: Record<CardId, ImageSourcePropType> = {
  blueFlame: ART.blueFlame,
  biggerFlames: require('../../assets/lantern/card-fire-power.png'),
  deepFreeze: require('../../assets/lantern/card-freeze-power.png'),
  combo: require('../../assets/lantern/card-combo.png'),
  emberMagnet: require('../../assets/lantern/card-ember-pull.png'),
  brighterLantern: require('../../assets/lantern/card-bigger-light.png'),
  revive: require('../../assets/lantern/card-revive.png'),
  shield: require('../../assets/lantern/card-shield.png'),
  frostTrap: require('../../assets/lantern/card-frost-trap.png'),
  critical: require('../../assets/lantern/card-critical.png'),
};

/** Linnzi's Phase 3 interface art (2x PNGs; logical sizes from her manifest). */
export const UI = {
  healthFrame: require('../../assets/ui/lantern-health-frame.png'),
  healthFill: {
    gold: require('../../assets/ui/lantern-health-fill-gold.png'),
    red: require('../../assets/ui/lantern-health-fill-red.png'),
    pink: require('../../assets/ui/lantern-health-fill-pink.png'),
  },
  emberCounter: require('../../assets/ui/ember-counter.png'),
  card: {
    common: require('../../assets/ui/upgrade-card-common.png'),
    rare: require('../../assets/ui/upgrade-card-rare.png'),
    epic: require('../../assets/ui/upgrade-card-epic.png'),
    legendary: require('../../assets/ui/upgrade-card-legendary.png'),
  },
  button: require('../../assets/ui/button-normal.png'),
  buttonPressed: require('../../assets/ui/button-pressed.png'),
  round: require('../../assets/ui/round-normal.png'),
  roundPressed: require('../../assets/ui/round-pressed.png'),
  iconPause: require('../../assets/ui/icon-pause.png'),
  enemyBar: {
    standard: { frame: require('../../assets/ui/enemy-standard-frame.png'), fill: require('../../assets/ui/enemy-standard-fill.png') },
    miniBoss: { frame: require('../../assets/ui/enemy-mini-boss-frame.png'), fill: require('../../assets/ui/enemy-mini-boss-fill.png') },
    boss: { frame: require('../../assets/ui/enemy-boss-frame.png'), fill: require('../../assets/ui/enemy-boss-fill.png') },
  },
  notice: {
    warning: require('../../assets/ui/notification-warning.png'),
    tutorial: require('../../assets/ui/notification-tutorial.png'),
    reward: require('../../assets/ui/notification-reward.png'),
  },
  resultsVictory: require('../../assets/ui/results-victory.png'),
  resultsDefeat: require('../../assets/ui/results-defeat.png'),
} as const;

/** Logical (1x) sizes and inner areas, from Linnzi's manifest.json: [x, y, width, height]. */
export const UI_SIZE = {
  health: { w: 620, h: 100, fill: [86, 33, 502, 34] },
  emberCounter: { w: 320, h: 96, text: [88, 0, 202, 96] },
  card: { w: 320, h: 456, icon: [30, 42, 260, 226], text: [30, 286, 260, 137] },
  button: { w: 312, h: 104 },
  enemyBar: {
    standard: { w: 240, h: 36, fill: [12, 12, 216, 12] },
    miniBoss: { w: 420, h: 56, fill: [58, 18, 350, 20] },
    boss: { w: 620, h: 80, fill: [82, 18, 526, 44] },
  },
  notice: { w: 512, h: 128, text: [118, 24, 371, 80] },
  results: { w: 760, h: 780, content: [64, 128, 632, 532] },
} as const;

/** Phase 3 ability icons, used as power indicators (look only, not buttons), and the milestone banners. */
export const POWER_ART = {
  fire: require('../../assets/ui/ability-fire.png'),
  ice: require('../../assets/ui/ability-ice.png'),
  combo: require('../../assets/ui/ability-combo.png'),
  dim: require('../../assets/ui/ability-cooldown.png'),
} as const;
export const MILESTONE_ART = {
  incoming: require('../../assets/ui/milestone-incoming.png'),
  complete: require('../../assets/ui/milestone-complete.png'),
} as const;
/** Milestone banner: 412 x 96 points, text goes in [96, 20, 285, 56]. */
export const MILESTONE_SIZE = { w: 412, h: 96, text: [96, 20, 285, 56] } as const;

/** Phase 4 environment art (Linnzi), trimmed and sized by tools/prepare_phase4_art.py. */
export const WORLD_ART = {
  props: {
    tree: require('../../assets/world/tree.png'),
    mushrooms: require('../../assets/world/mushrooms.png'),
    bush: require('../../assets/world/bush.png'),
    crystals: require('../../assets/world/crystals.png'),
    log: require('../../assets/world/log.png'),
    boulder: require('../../assets/world/boulder.png'),
    arch: require('../../assets/world/arch.png'),
    runeStone: require('../../assets/world/rune-stone.png'),
    pot: require('../../assets/world/pot-intact.png'),
  },
  potBroken: require('../../assets/world/pot-broken.png'),
  portal: require('../../assets/world/portal.png'),
  ground: {
    woodland: require('../../assets/lantern/forest-ground.jpg'),
    frost: require('../../assets/world/frost-ground.jpg'),
    ember: require('../../assets/world/ember-ground.jpg'),
    longNight: require('../../assets/lantern/forest-ground.jpg'),
  },
  decals: {
    stones: require('../../assets/world/stepping-stones.png'),
    darkness: require('../../assets/world/darkness-pool.png'),
  },
  lightPool: require('../../assets/world/light-pool.png'),
  fog: require('../../assets/world/fog.png'),
  spores: require('../../assets/world/spores.png'),
} as const;

/** Phase 6 rarity chests: the refined chest on a rarity ring, in three states. Ground line at 0.814 of the height. */
const chest = (closed: ImageSourcePropType, opening: ImageSourcePropType, open: ImageSourcePropType) => ({ closed, opening, open });
export const CHEST_ART: Record<Rarity, { closed: ImageSourcePropType; opening: ImageSourcePropType; open: ImageSourcePropType }> = {
  common: chest(require('../../assets/world/chest-common-closed.png'), require('../../assets/world/chest-common-opening.png'), require('../../assets/world/chest-common-open.png')),
  rare: chest(require('../../assets/world/chest-rare-closed.png'), require('../../assets/world/chest-rare-opening.png'), require('../../assets/world/chest-rare-open.png')),
  epic: chest(require('../../assets/world/chest-epic-closed.png'), require('../../assets/world/chest-epic-opening.png'), require('../../assets/world/chest-epic-open.png')),
  legendary: chest(require('../../assets/world/chest-legendary-closed.png'), require('../../assets/world/chest-legendary-opening.png'), require('../../assets/world/chest-legendary-open.png')),
};
/** Chest art is 240 x 236 px; the chest stands on this share of its height. */
export const CHEST_GROUND = 0.814;
export const CHEST_ASPECT = 236 / 240;

/** Phase 7 branding. */
export const BRAND = {
  logo: require('../../assets/brand/logo.png'),
  title: require('../../assets/brand/title-art.jpg'),
  loading: require('../../assets/brand/loading-art.jpg'),
  achievements: {
    firstLight: require('../../assets/brand/achievement-first-light.png'),
    emberMaster: require('../../assets/brand/achievement-ember-master.png'),
    frostMaster: require('../../assets/brand/achievement-frost-master.png'),
    fusionMaster: require('../../assets/brand/achievement-fusion-master.png'),
    owlVictory: require('../../assets/brand/achievement-hollow-owl-victory.png'),
    longNightVictory: require('../../assets/brand/achievement-long-night-victory.png'),
  },
} as const;

/** Linnzi's Tower Defense Core pack (2026-12-29), copied in by tools/prepare_td_art.py. */
export const TD = {
  pad: require('../../assets/td/build-pad-empty.png'),
  padSelected: require('../../assets/td/build-pad-selected.png'),
  /** Pedestals by level. Steam Fusion only has its level 1 pedestal so far. */
  pedestal: {
    red: [require('../../assets/td/red-flame-l1.png'), require('../../assets/td/red-flame-l2.png'), require('../../assets/td/red-flame-l3.png')],
    blue: [require('../../assets/td/blue-flame-l1.png'), require('../../assets/td/blue-flame-l2.png'), require('../../assets/td/blue-flame-l3.png')],
    steam: [require('../../assets/td/steam-fusion-l1.png')],
  },
  icon: { red: require('../../assets/td/build-red-flame.png'), blue: require('../../assets/td/build-blue-flame.png'), steam: require('../../assets/td/build-steam-fusion.png') },
  range: { red: require('../../assets/td/range-fire.png'), blue: require('../../assets/td/range-ice.png'), steam: require('../../assets/td/range-steam.png') },
  costTag: require('../../assets/td/ember-cost-tag.png'),
  upgrade: require('../../assets/td/upgrade-button.png'),
  upgradeOff: require('../../assets/td/upgrade-disabled.png'),
  sell: require('../../assets/td/sell-button.png'),
  startWave: require('../../assets/td/start-wave.png'),
  startWavePressed: require('../../assets/td/start-wave-pressed.png'),
  speed1: require('../../assets/td/speed-1x.png'),
  speed2: require('../../assets/td/speed-2x.png'),
  waveCounter: require('../../assets/td/wave-counter-frame.png'),
  incoming: require('../../assets/td/incoming-wave-marker.png'),
  marker: { unlocked: require('../../assets/td/level-unlocked.png'), locked: require('../../assets/td/level-locked.png'), completed: require('../../assets/td/level-completed.png') },
  star: { on: require('../../assets/td/star-filled.png'), off: require('../../assets/td/star-empty.png') },
} as const;

/** Sizes and anchor points in the pack's own pixels, from its manifest. */
export const TD_SIZE = {
  pedestal: { size: 384, ground: [192, 338], flame: { red: [125, 125, 114], blue: [126, 127, 123], steam: [119, 119, 119] } },
  /** The ring's radius inside its 512 px image. */
  range: { size: 512, radius: 241 },
  costTag: { w: 192, h: 96, text: [66, 0, 112, 96] },
  waveCounter: { w: 320, h: 96, text: [160, 0, 140, 96] },
  button: { w: 256, h: 128 },
} as const;
