import type { ImageSourcePropType } from 'react-native';
import type { BurstKind, CardId, EnemyKind } from './sim';

/** All art is Linnzi's: the character board, the Blue and Red Flame redesigns, and the Last Lantern art packs. */
export const ART = {
  ground: require('../../assets/lantern/forest-ground.jpg'),
  lanternHealthy: require('../../assets/lantern/lantern-healthy.png'),
  lanternDamaged: require('../../assets/lantern/lantern-damaged.png'),
  lanternCritical: require('../../assets/lantern/lantern-critical.png'),
  ember: require('../../assets/lantern/ember.png'),
  blueFlame: require('../../assets/lantern/blue-flame.png'),
  // Fuzzy Sprite still comes from the character board until its remake arrives.
  fuzzy: require('../../assets/characters/fuzzy-neutral.png'),
  fuzzyHappy: require('../../assets/characters/fuzzy-happy.png'),
  fuzzyWorried: require('../../assets/characters/fuzzy-worried.png'),
  fuzzySad: require('../../assets/characters/fuzzy-sad.png'),
} satisfies Record<string, ImageSourcePropType>;

/** Red Flame's five-frame flicker loop. */
export const RED_FLAME_FRAMES: ImageSourcePropType[] = [
  require('../../assets/lantern/red-flame-1.png'),
  require('../../assets/lantern/red-flame-2.png'),
  require('../../assets/lantern/red-flame-3.png'),
  require('../../assets/lantern/red-flame-4.png'),
  require('../../assets/lantern/red-flame-5.png'),
];

const moth = { idle: require('../../assets/lantern/moth-idle.png'), hit: require('../../assets/lantern/moth-hit.png') };
const blob = { idle: require('../../assets/lantern/blob-idle.png'), hit: require('../../assets/lantern/blob-hit.png') };

/** Idle and hit art for each enemy. Bloblings are small Gloom Blobs. */
export const ENEMY_ART: Record<EnemyKind, { idle: ImageSourcePropType; hit: ImageSourcePropType }> = {
  wisp: { idle: require('../../assets/lantern/wisp-idle.png'), hit: require('../../assets/lantern/wisp-hit.png') },
  moth,
  blob,
  blobling: blob,
  shade: { idle: require('../../assets/lantern/shade-idle.png'), hit: require('../../assets/lantern/shade-hit.png') },
  owl: { idle: require('../../assets/lantern/owl-idle.png'), hit: require('../../assets/lantern/owl-hit.png') },
  longNight: { idle: require('../../assets/lantern/long-night-idle.png'), hit: require('../../assets/lantern/long-night-hit.png') },
};

export const BURST_ART: Record<BurstKind, ImageSourcePropType> = {
  fire: require('../../assets/lantern/fire-hit.png'),
  ice: require('../../assets/lantern/ice-freeze.png'),
  steam: require('../../assets/lantern/steam-blast.png'),
};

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
  chest: {
    closed: require('../../assets/world/chest-closed.png'),
    opening: require('../../assets/world/chest-opening.png'),
    open: require('../../assets/world/chest-open.png'),
  },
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
