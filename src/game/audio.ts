// Music and sound effects with expo-audio. The screens call into this one shared player.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { throttle, type Sfx, type Track } from './soundPlan';

const SFX_FILES: Record<Sfx, number> = {
  fireCast: require('../../assets/audio/fire-cast.mp3'),
  iceCast: require('../../assets/audio/ice-cast.mp3'),
  enemyHit: require('../../assets/audio/enemy-hit.mp3'),
  enemyDefeat: require('../../assets/audio/enemy-defeat.mp3'),
  emberPickup: require('../../assets/audio/ember-pickup.mp3'),
  chestOpen: require('../../assets/audio/chest-open.mp3'),
  potBreak: require('../../assets/audio/pot-break.mp3'),
  lanternDamage: require('../../assets/audio/lantern-damage.mp3'),
  lanternRestore: require('../../assets/audio/lantern-restore.mp3'),
  bossWarning: require('../../assets/audio/boss-warning.mp3'),
  fusionBlast: require('../../assets/audio/fusion-blast.mp3'),
  shadowCast: require('../../assets/audio/shadow-cast.mp3'),
  shieldBlock: require('../../assets/audio/shield-block.mp3'),
  uiTap: require('../../assets/audio/ui-tap.mp3'),
  upgradeSelect: require('../../assets/audio/upgrade-select.mp3'),
  frostPickup: require('../../assets/audio/frost-pickup.mp3'),
  towerPlaced: require('../../assets/audio/tower-placed.mp3'),
  towerUpgraded: require('../../assets/audio/tower-upgraded.mp3'),
  towerSold: require('../../assets/audio/tower-sold.mp3'),
  waveStart: require('../../assets/audio/wave-start.mp3'),
  lanternReached: require('../../assets/audio/enemy-reaches-lantern.mp3'),
};
const MUSIC_FILES: Record<Track, number> = {
  woodland: require('../../assets/audio/woodland-ambience.mp3'),
  combat: require('../../assets/audio/rising-combat.mp3'),
  boss: require('../../assets/audio/the-long-night-boss.mp3'),
};
/** Players per sound, so quick repeats overlap instead of cutting each other off. */
const VOICES = 3;
const SFX_VOLUME = 0.8;
const MUSIC_VOLUME = 0.45;
const FADE_MS = 900;
const FADE_STEP_MS = 50;

const pools: Partial<Record<Sfx, { players: AudioPlayer[]; next: number }>> = {};
const lastPlayed: Partial<Record<Sfx, number>> = {};
let music: { track: Track; player: AudioPlayer } | null = null;
let musicOn = true;
let sfxOn = true;
let started = false;

function start() {
  if (started) return;
  started = true;
  // Respect the phone's silent switch and let other apps' audio keep playing.
  void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false });
}

function fade(player: AudioPlayer, from: number, to: number, done?: () => void) {
  const steps = Math.max(1, Math.round(FADE_MS / FADE_STEP_MS));
  let n = 0;
  player.volume = from;
  const timer = setInterval(() => {
    n++;
    player.volume = from + ((to - from) * n) / steps;
    if (n >= steps) {
      clearInterval(timer);
      done?.();
    }
  }, FADE_STEP_MS);
}

export const audio = {
  /** Plays sound effects, skipping repeats that come too close together. `now` is in seconds. */
  play(ids: readonly Sfx[], now = Date.now() / 1000) {
    if (!sfxOn || ids.length === 0) return;
    start();
    for (const id of throttle(ids, now, lastPlayed)) {
      let pool = pools[id];
      if (!pool) {
        pool = { players: Array.from({ length: VOICES }, () => createAudioPlayer(SFX_FILES[id])), next: 0 };
        for (const p of pool.players) p.volume = SFX_VOLUME;
        pools[id] = pool;
      }
      const p = pool.players[pool.next];
      pool.next = (pool.next + 1) % VOICES;
      void p.seekTo(0);
      p.play();
    }
  },
  /** Crossfades to a looping track, or fades the music out with null. Asking for the playing track does nothing. */
  music(track: Track | null) {
    if (!musicOn) track = null;
    if ((music?.track ?? null) === track) return;
    start();
    if (music) {
      const old = music.player;
      fade(old, old.volume, 0, () => old.remove());
      music = null;
    }
    if (track) {
      const player = createAudioPlayer(MUSIC_FILES[track]);
      player.loop = true;
      player.play();
      fade(player, 0, MUSIC_VOLUME);
      music = { track, player };
    }
  },
  setEnabled(opts: { music: boolean; sfx: boolean }) {
    musicOn = opts.music;
    sfxOn = opts.sfx;
    if (!musicOn) audio.music(null);
  },
  get musicOn() {
    return musicOn;
  },
  get sfxOn() {
    return sfxOn;
  },
};
