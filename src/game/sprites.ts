import type { ImageSourcePropType } from 'react-native';
import type { Flame } from './engine';

/** Flame tokens: Linnzi's Red Flame and Blue Flame, plus colour shifts of them. */
export const FLAME_SPRITES: Record<Flame, ImageSourcePropType> = {
  red: require('../../assets/tokens/red.png'),
  pink: require('../../assets/tokens/pink.png'),
  blue: require('../../assets/tokens/blue.png'),
  violet: require('../../assets/tokens/violet.png'),
  mint: require('../../assets/tokens/mint.png'),
};

export const BANNER = require('../../assets/characters/banner.png');

export type Mood = 'neutral' | 'happy' | 'excited' | 'sad' | 'worried' | 'inlove';

export const RED_FLAME: Record<Mood, ImageSourcePropType> = {
  neutral: require('../../assets/characters/red-neutral.png'),
  happy: require('../../assets/characters/red-happy.png'),
  excited: require('../../assets/characters/red-excited.png'),
  sad: require('../../assets/characters/red-sad.png'),
  worried: require('../../assets/characters/red-worried.png'),
  inlove: require('../../assets/characters/red-inlove.png'),
};

export const BLUE_FLAME: Record<Mood, ImageSourcePropType> = {
  neutral: require('../../assets/characters/blue-neutral.png'),
  happy: require('../../assets/characters/blue-happy.png'),
  excited: require('../../assets/characters/blue-excited.png'),
  sad: require('../../assets/characters/blue-sad.png'),
  worried: require('../../assets/characters/blue-worried.png'),
  inlove: require('../../assets/characters/blue-inlove.png'),
};

export const FUZZY_SPRITE: Record<Mood, ImageSourcePropType> = {
  neutral: require('../../assets/characters/fuzzy-neutral.png'),
  happy: require('../../assets/characters/fuzzy-happy.png'),
  excited: require('../../assets/characters/fuzzy-excited.png'),
  sad: require('../../assets/characters/fuzzy-sad.png'),
  worried: require('../../assets/characters/fuzzy-worried.png'),
  inlove: require('../../assets/characters/fuzzy-inlove.png'),
};
