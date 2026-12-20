import type { ImageSourcePropType } from 'react-native';

/** All art is Linnzi's: the character board, the Blue Flame redesign, and the Last Lantern art pack. */
export const ART = {
  ground: require('../../assets/lantern/forest-ground.jpg'),
  lanternHealthy: require('../../assets/lantern/lantern-healthy.png'),
  lanternDamaged: require('../../assets/lantern/lantern-damaged.png'),
  lanternCritical: require('../../assets/lantern/lantern-critical.png'),
  wisp: require('../../assets/lantern/wisp-idle.png'),
  wispHit: require('../../assets/lantern/wisp-hit.png'),
  fireHit: require('../../assets/lantern/fire-hit.png'),
  ember: require('../../assets/lantern/ember.png'),
  blueFlame: require('../../assets/lantern/blue-flame.png'),
  // Red Flame and Fuzzy Sprite still come from the character board until their remakes arrive.
  redFlame: require('../../assets/characters/red-neutral.png'),
  redFierce: require('../../assets/characters/red-maniacal.png'),
  fuzzy: require('../../assets/characters/fuzzy-neutral.png'),
  fuzzyHappy: require('../../assets/characters/fuzzy-happy.png'),
  fuzzyWorried: require('../../assets/characters/fuzzy-worried.png'),
  fuzzySad: require('../../assets/characters/fuzzy-sad.png'),
} satisfies Record<string, ImageSourcePropType>;
