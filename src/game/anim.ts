// Written by tools/prepare_phase5_7_art.py from Linnzi's Phase 5 pack. Do not edit by hand.
import type { ImageSourcePropType } from 'react-native';

export interface Clip {
  sheet: ImageSourcePropType;
  /** Milliseconds each frame shows. */
  ms: number[];
  loop: boolean;
}
export interface Rig {
  /** Frame size in source pixels (every clip of a character shares it). */
  w: number;
  h: number;
  /** The resting pose's centre and size inside a frame, in source pixels. */
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  clips: Record<string, Clip>;
}

export const RIGS: Record<string, Rig> = {
  redFlame: {
    w: 129,
    h: 117,
    rx: 63,
    ry: 58,
    rw: 78,
    rh: 112,
    clips: {
      idleMotion: { sheet: require('../../assets/anim/redFlame-idle-motion.png'), ms: [105, 105, 105, 105, 105], loop: true },
      attack: { sheet: require('../../assets/anim/redFlame-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/redFlame-hit.png'), ms: [75, 90, 100], loop: false },
    },
  },
  blueFlame: {
    w: 130,
    h: 116,
    rx: 64,
    ry: 57,
    rw: 78,
    rh: 112,
    clips: {
      idleMotion: { sheet: require('../../assets/anim/blueFlame-idle-motion.png'), ms: [105, 105, 105, 105, 105], loop: true },
      attack: { sheet: require('../../assets/anim/blueFlame-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/blueFlame-hit.png'), ms: [75, 90, 100], loop: false },
    },
  },
  wisp: {
    w: 149,
    h: 137,
    rx: 75,
    ry: 69,
    rw: 132,
    rh: 123,
    clips: {
      move: { sheet: require('../../assets/anim/wisp-move.png'), ms: [90, 90, 90, 90, 90, 90], loop: true },
      attack: { sheet: require('../../assets/anim/wisp-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/wisp-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/wisp-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/wisp-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
    },
  },
  moth: {
    w: 122,
    h: 84,
    rx: 60,
    ry: 40,
    rw: 120,
    rh: 73,
    clips: {
      move: { sheet: require('../../assets/anim/moth-move.png'), ms: [90, 90, 90, 90, 90, 90], loop: true },
      attack: { sheet: require('../../assets/anim/moth-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/moth-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/moth-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/moth-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
    },
  },
  blob: {
    w: 174,
    h: 128,
    rx: 86,
    ry: 64,
    rw: 168,
    rh: 82,
    clips: {
      move: { sheet: require('../../assets/anim/blob-move.png'), ms: [120, 120, 120, 120, 120, 120], loop: true },
      attack: { sheet: require('../../assets/anim/blob-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/blob-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/blob-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/blob-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
    },
  },
  shade: {
    w: 164,
    h: 138,
    rx: 84,
    ry: 60,
    rw: 144,
    rh: 117,
    clips: {
      move: { sheet: require('../../assets/anim/shade-move.png'), ms: [120, 120, 120, 120, 120, 120], loop: true },
      attack: { sheet: require('../../assets/anim/shade-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/shade-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/shade-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/shade-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
    },
  },
  owl: {
    w: 224,
    h: 197,
    rx: 111,
    ry: 103,
    rw: 220,
    rh: 148,
    clips: {
      move: { sheet: require('../../assets/anim/owl-move.png'), ms: [120, 120, 120, 120, 120, 120], loop: true },
      attack: { sheet: require('../../assets/anim/owl-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/owl-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/owl-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/owl-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
      specialAttack: { sheet: require('../../assets/anim/owl-special-attack.png'), ms: [140, 140, 140, 110, 95, 85, 120, 160], loop: false },
    },
  },
  longNight: {
    w: 524,
    h: 460,
    rx: 255,
    ry: 245,
    rw: 484,
    rh: 361,
    clips: {
      move: { sheet: require('../../assets/anim/longNight-move.png'), ms: [120, 120, 120, 120, 120, 120], loop: true },
      attack: { sheet: require('../../assets/anim/longNight-attack.png'), ms: [95, 110, 75, 95, 110, 100], loop: false },
      hit: { sheet: require('../../assets/anim/longNight-hit.png'), ms: [75, 90, 100], loop: false },
      spawn: { sheet: require('../../assets/anim/longNight-spawn.png'), ms: [90, 90, 105, 110, 90], loop: false },
      defeat: { sheet: require('../../assets/anim/longNight-defeat.png'), ms: [100, 85, 85, 90, 105, 120], loop: false },
      specialAttack: { sheet: require('../../assets/anim/longNight-special-attack.png'), ms: [140, 140, 140, 110, 95, 85, 120, 160], loop: false },
    },
  },
  lantern: {
    w: 198,
    h: 232,
    rx: 99,
    ry: 116,
    rw: 153,
    rh: 232,
    clips: {
      restore: { sheet: require('../../assets/anim/lantern-restore.png'), ms: [110, 100, 100, 100, 120, 130], loop: false },
    },
  },
  ember: {
    w: 65,
    h: 52,
    rx: 33,
    ry: 26,
    rw: 35,
    rh: 48,
    clips: {
      pickup: { sheet: require('../../assets/anim/ember-pickup.png'), ms: [70, 70, 85, 95, 110], loop: false },
    },
  },
};
