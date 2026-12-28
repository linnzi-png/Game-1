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
