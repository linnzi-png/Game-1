// Written by tools/prepare_fuzzy_art.py from Linnzi's Wispy Fuzzy Sprite pack. Do not edit by hand.
import type { Rig } from './anim';

/** Fuzzy Sprite's clips. Run faces right; draw it mirrored for left. */
export const FUZZY: Rig = {
  w: 150,
  h: 152,
  rx: 76,
  ry: 85,
  rw: 128,
  rh: 113,
  clips: {
    idle: { sheet: require('../../assets/anim/fuzzy-idle.png'), ms: [124, 124, 124, 124, 124, 124], loop: true },
    run: { sheet: require('../../assets/anim/fuzzy-run.png'), ms: [80, 80, 80, 80, 80, 80, 80, 80], loop: true },
    bounce: { sheet: require('../../assets/anim/fuzzy-bounce.png'), ms: [92, 92, 92, 92, 92, 92], loop: true },
    jump: { sheet: require('../../assets/anim/fuzzy-jump.png'), ms: [95, 95, 95, 95, 95, 95], loop: false },
    attack: { sheet: require('../../assets/anim/fuzzy-attack.png'), ms: [90, 90, 90, 90, 90], loop: false },
    hurt: { sheet: require('../../assets/anim/fuzzy-hurt.png'), ms: [105, 105, 105, 105], loop: false },
    defeat: { sheet: require('../../assets/anim/fuzzy-defeat.png'), ms: [115, 115, 115, 115, 115, 115], loop: false },
    celebration: { sheet: require('../../assets/anim/fuzzy-celebration.png'), ms: [110, 110, 110, 110, 110, 110], loop: true },
    worried: { sheet: require('../../assets/anim/fuzzy-worried.png'), ms: [1000], loop: true },
  },
};
