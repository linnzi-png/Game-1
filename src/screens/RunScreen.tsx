import { memo, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Image, type ImageSourcePropType, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BURST_SECONDS,
  CARD_INFO,
  AMBUSH_AT,
  biomeAt,
  BIOMES,
  CHEST_OPEN_SECONDS,
  ENEMIES,
  LONG_NIGHT_AT,
  MINI_BOSS_AT,
  PORTAL_LINGER,
  PORTAL_WARN,
  type Rarity,
  type RunState,
  RUN_LENGTH,
  bossOnField,
  ELITE_SIZE,
  FALLEN_SECONDS,
  PICKUP_SECONDS,
  SHADE_RANGE,
  shieldUp,
  TRAP_RADIUS,
  TRAP_SECONDS,
  radiusOf,
  chooseCard,
  flamePositions,
  lightFraction,
  newRun,
  step,
  swapLead,
} from '../game/sim';
import { ART, BURST_ART, CARD_ART, CHEST_ART, CHEST_ASPECT, CHEST_GROUND, FX, ICE_ART, MILESTONE_ART, MILESTONE_SIZE, POWER_ART, UI, UI_SIZE, WORLD_ART } from '../game/sprites';
import { defeatPose, enemyPose, flamePose, fuzzyPose, lanternPose, pickupPose } from '../game/clips';
import { Sprite } from './Sprite';
import { Unlocks } from './Unlocks';
import { audio } from '../game/audio';
import { musicFor } from '../game/soundPlan';
import type { AchievementId, Settings } from '../game/progress';
import { ArtButton, clock } from './ui';
import { type CellRange, cellsInView, DECAL_SIZE, PROP_SIZE, sceneryInCells } from '../game/scenery';

const TICK = 1 / 60;
const TILE = 256;
const SPORE_W = 512;
const SPORE_H = 256;
/** Two slow fog banks: speed in points per second, start offset (0-1), height on screen (0-1). */
const FOG_BANKS = [
  { speed: 9, phase: 0.1, top: 0.32 },
  { speed: 6, phase: 0.6, top: 0.74 },
];
/** Art box size for an enemy: a square a little wider than its body. */
const enemyBox = (radius: number) => Math.round(radius * 2.2);
/** Burst art size, by kind. Steam covers the blast's reach. */
const BURST_BOX: Record<keyof typeof BURST_SECONDS, number> = { fire: 40, ice: 52, steam: 150, crit: 72, dark: 200, heal: 170, shield: 140 };
/** Fire and ice hits also draw a short streak coming in from the flame. */
const STREAK = { w: 56, h: 28 };
const STATUS_ICON = 22;
const SHIELD_BOX = 140;
/** Fuzzy Sprite's resting size, and how far above the lantern's centre it sits, in points. */
const FUZZY_SIZE = 64;
const FUZZY_Y = 88;
const WARNING_BOX = 170;
const ORB_BOX = 24;
const ORB_PERIOD = 0.8;
const NOTICE_SECONDS = 3;
const MILESTONE_SECONDS = 3.5;
const BIOME_FADE = 4;
/** Chest glow colours, matching the upgrade card frames. */
const RARITY_COLOR: Record<Rarity, string> = { common: '#d8d4e8', rare: '#5ab4e0', epic: '#c064d8', legendary: '#f0c050' };
const RARITY_NAME: Record<Rarity, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
const CHEST_W = 110;
const PORTAL_W = 130;

/** The milestone banner to show at time t, if any: new biomes, ambushes and bosses. */
export function milestoneAt(t: number): { kind: 'incoming' | 'complete'; text: string } | null {
  const within = (at: number) => t >= at && t < at + MILESTONE_SECONDS;
  for (const at of MINI_BOSS_AT) if (within(at)) return { kind: 'incoming', text: 'The Hollow Owl is coming!' };
  if (within(LONG_NIGHT_AT)) return { kind: 'incoming', text: 'The Long Night falls!' };
  for (const at of AMBUSH_AT) if (within(at)) return { kind: 'incoming', text: 'Ambush! A portal opens' };
  for (const b of BIOMES) if (b.from > 0 && within(b.from)) return { kind: 'complete', text: `${b.name}: ${b.blurb}` };
  return null;
}
const ENEMY_BAR_W = 56;

type Rect = readonly [number, number, number, number];

/** Ground decals (stepping stones, darkness pools) in world space. Redraws only when the visible cells change. */
const Decals = memo(function Decals(range: CellRange) {
  return sceneryInCells(range).decals.map((d) => {
    const z = DECAL_SIZE[d.kind];
    return <Image key={d.key} testID={`decal-${d.kind}`} source={WORLD_ART.decals[d.kind]} style={{ position: 'absolute', width: z.w, height: z.h, left: d.x - z.w / 2, top: d.y - z.h / 2 }} />;
  });
});

/**
 * Standing props in world space, back to front, each standing on its point.
 * Broken crystals are gone and broken pots show their broken art; brokenCount
 * changes when something breaks, which is what makes this redraw.
 */
const Props = memo(function Props({ broken, brokenCount: _count, ...range }: CellRange & { broken: Record<string, true>; brokenCount: number }) {
  return sceneryInCells(range).props.map((p) => {
    const gone = broken[p.key];
    if (gone && p.kind === 'crystals') return null;
    const z = PROP_SIZE[p.kind];
    const art = gone && p.kind === 'pot' ? WORLD_ART.potBroken : WORLD_ART.props[p.kind];
    return <Image key={p.key} testID={`prop-${p.kind}${gone ? '-broken' : ''}`} source={art} style={{ position: 'absolute', width: z.w, height: z.h, left: p.x - z.w / 2, top: p.y - z.h }} />;
  });
});

/** A grid of firefly tiles; the parent layer slides it. */
const Spores = memo(function Spores({ cols, rows }: { cols: number; rows: number }) {
  const tiles = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) tiles.push(<Image key={`${c},${r}`} source={WORLD_ART.spores} style={{ position: 'absolute', left: c * SPORE_W, top: r * SPORE_H, width: SPORE_W, height: SPORE_H, opacity: 0.8 }} />);
  return tiles;
});

/** Fire, ice and combo powers: lit once owned, bigger while boosted. Look only; they are not buttons. */
const Powers = memo(function Powers(p: { bottom: number; ice: boolean; combo: boolean; fireBoost: boolean; iceBoost: boolean }) {
  const list = [
    { key: 'fire', label: 'Fire', art: POWER_ART.fire, on: true, boost: p.fireBoost },
    { key: 'ice', label: 'Ice', art: POWER_ART.ice, on: p.ice, boost: p.iceBoost },
    { key: 'combo', label: 'Combo', art: POWER_ART.combo, on: p.combo, boost: false },
  ];
  return (
    <View pointerEvents="none" style={[styles.powers, { bottom: p.bottom }]}>
      {list.map((x) => (
        <View
          key={x.key}
          testID={`power-${x.key}`}
          accessible
          accessibilityLabel={`${x.label} power${x.on ? (x.boost ? ', boosted' : '') : ', not yet'}`}
          style={[styles.power, x.boost && styles.powerBoost]}
        >
          <Image source={x.art} style={styles.fill} />
          {!x.on && <Image source={POWER_ART.dim} style={[styles.fill, { opacity: 0.75 }]} />}
        </View>
      ))}
    </View>
  );
});

/** A frame image with a fill strip clipped to `fraction`, all scaled to `width`. */
function Meter(props: { frame: ImageSourcePropType; fill: ImageSourcePropType; size: { w: number; h: number; fill: Rect }; width: number; fraction: number; children?: React.ReactNode; testID?: string }) {
  const k = props.width / props.size.w;
  const [fx, fy, fw, fh] = props.size.fill.map((n) => n * k);
  const f = Math.max(0, Math.min(1, props.fraction));
  return (
    <View testID={props.testID} style={{ width: props.width, height: props.size.h * k }}>
      <Image source={props.frame} style={styles.fill} />
      <View style={{ position: 'absolute', left: fx, top: fy, width: fw * f, height: fh, overflow: 'hidden' }}>
        <Image source={props.fill} style={{ width: fw, height: fh }} />
      </View>
      {props.children && <View style={{ position: 'absolute', left: fx, top: 0, width: fw, height: props.size.h * k, justifyContent: 'center' }}>{props.children}</View>}
    </View>
  );
}

export interface RunScreenProps {
  initialRun?: RunState;
  /** Called once when a run ends; returns the achievements it unlocked so the results can show them. */
  onFinish?: (run: RunState) => AchievementId[];
  /** Back to the start screen. */
  onHome?: () => void;
  settings?: Settings;
  onSettings?: (s: Settings) => void;
}

export function RunScreen({ initialRun, onFinish, onHome, settings, onSettings }: RunScreenProps) {
  const insets = useSafeAreaInsets();
  const run = useRef<RunState>(initialRun ?? newRun());
  const move = useRef({ x: 0, y: 0 });
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [size, setSize] = useState({ w: 390, h: 844 });
  const blueSince = useRef<number | null>(null);
  const paused = useRef(false);
  const [unlocked, setUnlocked] = useState<AchievementId[]>([]);
  // Real time (ms) from the animation loop, and when the run last changed state, for Fuzzy Sprite's clips
  // that play while the run's own clock is stopped (a level-up choice, the end of the run).
  const wall = useRef(0);
  const statusSince = useRef<{ run: RunState | null; status: RunState['status']; at: number }>({ run: null, status: 'playing', at: 0 });
  const facingLeft = useRef(false);

  // Game loop: fixed 1/60 s steps, drawn once per animation frame.
  useEffect(() => {
    let raf = 0;
    let last: number | null = null;
    let carry = 0;
    const frame = (now: number) => {
      if (paused.current) carry = 0;
      else if (last !== null) {
        carry = Math.min(carry + (now - last) / 1000, 0.25);
        while (carry >= TICK) {
          step(run.current, TICK, move.current);
          carry -= TICK;
        }
      }
      const r = run.current;
      if (r.sounds.length > 0) audio.play(r.sounds.splice(0), now / 1000);
      audio.music(r.status === 'lost' || r.status === 'won' ? null : musicFor(r));
      last = now;
      wall.current = now;
      redraw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      audio.music(null);
    };
  }, []);

  // Report each finished run once, for saved progress and achievements.
  const status = run.current.status;
  const reported = useRef<RunState | null>(null);
  useEffect(() => {
    const r = run.current;
    if ((status === 'lost' || status === 'won') && reported.current !== r) {
      reported.current = r;
      setUnlocked(onFinish?.(r) ?? []);
    }
  }, [status, onFinish]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.hypot(g.dx, g.dy) > 6,
        onPanResponderMove: (_, g) => {
          move.current = { x: g.dx, y: g.dy };
        },
        onPanResponderRelease: () => {
          move.current = { x: 0, y: 0 };
        },
        onPanResponderTerminate: () => {
          move.current = { x: 0, y: 0 };
        },
      }),
    [],
  );

  const s = run.current;
  const light = lightFraction(s);
  if (s.flames.includes('blue') && blueSince.current === null) blueSince.current = s.time;
  const cx = size.w / 2;
  const cy = size.h / 2 + 30;
  const toScreen = (x: number, y: number) => ({ left: x - s.lantern.x + cx, top: y - s.lantern.y + cy });

  const ox = -(((s.lantern.x - cx) % TILE) + TILE) % TILE;
  const oy = -(((s.lantern.y - cy) % TILE) + TILE) % TILE;
  const tiles = [];
  for (let x = ox; x < size.w; x += TILE) for (let y = oy; y < size.h; y += TILE) tiles.push({ x, y });
  const biome = biomeAt(s.time);
  const groundFrom = biomeAt(biome.from - 0.001).id;
  const groundFade = biome.from === 0 ? 1 : Math.min(1, (s.time - biome.from) / BIOME_FADE);
  const brokenCount = Object.keys(s.broken).length;
  const cells = cellsInView(s.lantern.x - cx, s.lantern.y - cy, s.lantern.x - cx + size.w, s.lantern.y - cy + size.h);
  // Scenery sits in world space inside one moving layer, so a frame only moves the layer.
  const worldShift = { transform: [{ translateX: cx - s.lantern.x }, { translateY: cy - s.lantern.y }] };

  // Fog banks drift across the screen; spores tile the screen and drift up.
  const fogW = size.w * 1.3;
  const fogH = fogW / 2;
  const fogs = FOG_BANKS.map((f, n) => {
    const span = size.w + fogW;
    const x = ((((s.time * f.speed + f.phase * span - s.lantern.x * 0.15) % span) + span) % span) - fogW;
    return { key: n, left: x, top: size.h * f.top - fogH / 2 };
  });
  const sx = -((((s.lantern.x * 0.3 + s.time * 4) % SPORE_W) + SPORE_W) % SPORE_W);
  const sy = -((((s.lantern.y * 0.3 + s.time * 10) % SPORE_H) + SPORE_H) % SPORE_H);
  const sporeCols = Math.ceil(size.w / SPORE_W) + 1;
  const sporeRows = Math.ceil(size.h / SPORE_H) + 1;
  const poolW = (280 + 420 * light) * (biome.id === 'longNight' ? 0.75 : 1);

  const lanternArt = light > 0.6 ? ART.lanternHealthy : light > 0.25 ? ART.lanternDamaged : ART.lanternCritical;
  if (statusSince.current.run !== s || statusSince.current.status !== s.status) statusSince.current = { run: s, status: s.status, at: wall.current };
  const moving = s.status === 'playing' && !paused.current && Math.hypot(move.current.x, move.current.y) > 0;
  if (moving && Math.abs(move.current.x) > 4) facingLeft.current = move.current.x < 0;
  const fuzzy = fuzzyPose(s, moving, wall.current - statusSince.current.at);
  const canSwap = s.flames.length > 1 && s.swapCooldown === 0;
  const boss = bossOnField(s);
  const night = s.enemies.some((e) => e.kind === 'longNight' && e.hp > 0);
  const owlWarning = s.enemies.some((e) => e.kind === 'owl' && e.mode === 'telegraph' && e.hp > 0);
  const restoring = lanternPose(s);

  let notice: { kind: 'warning' | 'reward' | 'tutorial'; text: string } | null = null;
  if (s.status === 'playing') {
    if (s.lastReward && s.time - s.lastReward.at < NOTICE_SECONDS) notice = { kind: 'reward', text: `${RARITY_NAME[s.lastReward.rarity]} chest: ${s.lastReward.text}` };
    else if (s.revivedAt >= 0 && s.time - s.revivedAt < NOTICE_SECONDS) notice = { kind: 'reward', text: 'Revive! The lantern relit.' };
    else if (s.time < 6) notice = { kind: 'tutorial', text: 'Drag anywhere to move the lantern' };
    else if (blueSince.current !== null && s.time - blueSince.current < 6) notice = { kind: 'tutorial', text: 'Tap Fuzzy Sprite to swap which flame leads' };
  }

  function restart() {
    run.current = newRun();
    blueSince.current = null;
    paused.current = false;
    setUnlocked([]);
    move.current = { x: 0, y: 0 };
    redraw();
  }

  function setPaused(p: boolean) {
    paused.current = p;
    redraw();
  }

  // Sizes for the HUD and panels, from the screen width.
  const hudW = size.w - 32;
  const pauseSize = 44;
  const emberW = Math.min(110, hudW * 0.3);
  const healthW = hudW - emberW - pauseSize - 16;
  const healthFill = light > 0.6 ? UI.healthFill.gold : light > 0.25 ? UI.healthFill.red : UI.healthFill.pink;
  const cardW = Math.min(130, (hudW - 16) / 3);
  const cardK = cardW / UI_SIZE.card.w;
  const noticeW = Math.min(hudW, 360);
  const noticeK = noticeW / UI_SIZE.notice.w;
  const mileK = noticeW / MILESTONE_SIZE.w;
  const milestone = s.status === 'playing' ? milestoneAt(s.time) : null;
  const boosted = s.time < s.surgeUntil;
  const fireBoost = boosted || biome.id === 'ember';
  const iceBoost = s.cards.blueFlame > 0 && (boosted || biome.id === 'frost');
  const panelW = Math.min(hudW, 380);
  const panelK = panelW / UI_SIZE.results.w;
  const scaled = (r: readonly number[], k: number) => ({ position: 'absolute' as const, left: r[0] * k, top: r[1] * k, width: r[2] * k, height: r[3] * k });

  return (
    <View
      style={styles.screen}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...pan.panHandlers}
    >
      {tiles.map((t) => (
        <Image key={`${t.x},${t.y}`} source={WORLD_ART.ground[groundFrom]} style={[styles.tile, { left: t.x, top: t.y }]} />
      ))}
      {groundFade < 1 &&
        tiles.map((t) => (
          <Image key={`n${t.x},${t.y}`} source={WORLD_ART.ground[biome.id]} style={[styles.tile, { left: t.x, top: t.y, opacity: groundFade }]} />
        ))}

      <View pointerEvents="none" style={[styles.layer, worldShift]}>
        <Decals i0={cells.i0} i1={cells.i1} j0={cells.j0} j1={cells.j1} />
      </View>

      <Image
        testID="light-pool"
        source={WORLD_ART.lightPool}
        style={{ position: 'absolute', width: poolW, height: poolW * 0.75, left: cx - poolW / 2, top: cy + 30 - poolW * 0.375, opacity: 0.6 + 0.4 * light }}
      />

      <View pointerEvents="none" style={[styles.layer, worldShift]}>
        <Props i0={cells.i0} i1={cells.i1} j0={cells.j0} j1={cells.j1} broken={s.broken} brokenCount={brokenCount} />
        {s.portals.map((p) => {
          const grow = Math.min(1, p.age / PORTAL_WARN);
          const fade = Math.min(1, (PORTAL_WARN + PORTAL_LINGER - p.age) / 1);
          const w = PORTAL_W * (0.4 + 0.6 * grow);
          return <Image key={p.id} testID="portal" source={WORLD_ART.portal} style={{ position: 'absolute', width: w, height: w, left: p.x - w / 2, top: p.y - w / 2, opacity: fade }} />;
        })}
        {s.traps.map((t) => (
          <Image
            key={t.id}
            testID="frost-trap"
            source={FX.frostTrap}
            style={{ position: 'absolute', width: TRAP_RADIUS * 2, height: TRAP_RADIUS * 2, left: t.x - TRAP_RADIUS, top: t.y - TRAP_RADIUS, opacity: Math.min(1, (TRAP_SECONDS - t.age) / 0.6) }}
          />
        ))}
        {s.chests.map((c) => {
          const set = CHEST_ART[c.rarity];
          const art = c.openedAt < 0 ? set.closed : s.time - c.openedAt < CHEST_OPEN_SECONDS / 3 ? set.opening : set.open;
          const glow = CHEST_W * 1.8;
          const h = CHEST_W * CHEST_ASPECT;
          return (
            <View key={c.id} testID={`chest-${c.rarity}`} accessibilityLabel={`${RARITY_NAME[c.rarity]} chest`}>
              <Image source={WORLD_ART.lightPool} tintColor={RARITY_COLOR[c.rarity]} style={{ position: 'absolute', width: glow, height: glow * 0.75, left: c.x - glow / 2, top: c.y - glow * 0.375, opacity: 0.9 }} />
              <Image source={art} style={{ position: 'absolute', width: CHEST_W, height: h, left: c.x - CHEST_W / 2, top: c.y - h * CHEST_GROUND }} />
            </View>
          );
        })}
      </View>

      {s.embers.map((m) => (
        <Image key={m.id} source={ART.ember} style={[styles.ember, toScreen(m.x - 8, m.y - 10)]} />
      ))}
      {s.essences.map((m) => (
        <Image key={m.id} testID="light-essence" source={ART.lightEssence} style={[styles.essence, toScreen(m.x - 11, m.y - 14)]} />
      ))}
      {s.pickups.map((p) => {
        const age = s.time - p.at;
        const at = toScreen(p.x, p.y);
        if (p.kind === 'ember') return <Sprite key={p.id} pose={pickupPose(age * 1000)} x={at.left} y={at.top} size={22} />;
        const k = 1 - age / PICKUP_SECONDS;
        return <Image key={p.id} source={ART.lightEssence} style={[styles.essence, { left: at.left - 11, top: at.top - 14 - 20 * (1 - k), opacity: k }]} />;
      })}

      {s.fallen.map((f) => {
        const at = toScreen(f.x, f.y);
        const box = enemyBox(ENEMIES[f.kind].radius * (f.elite ? ELITE_SIZE : 1));
        const age = s.time - f.at;
        return <Sprite key={f.id} testID={`fallen-${f.kind}`} pose={defeatPose(f.kind, age * 1000)} x={at.left} y={at.top} size={box} opacity={Math.min(1, (FALLEN_SECONDS - age) / 0.2)} />;
      })}

      {s.enemies.map((e) => {
        const box = enemyBox(radiusOf(e));
        const draining = e.kind === 'shade' && e.frozen <= 0 && Math.hypot(e.x - s.lantern.x, e.y - s.lantern.y) <= SHADE_RANGE;
        const orb = ((s.time + e.id * 0.37) % ORB_PERIOD) / ORB_PERIOD;
        return (
          <View
            key={e.id}
            testID={`enemy-${e.kind}`}
            style={[styles.enemy, { width: box, height: box }, toScreen(e.x - box / 2, e.y - box / 2), e.slow > 0 && e.frozen <= 0 && styles.slowed]}
          >
            <Sprite pose={enemyPose(s, e)} x={box / 2} y={box / 2} size={box} />
            {e.frozen > 0 && <Image testID="frozen" source={ICE_ART} style={[styles.fill, styles.frozen]} resizeMode="contain" />}
            {(e.burn > 0 || e.frozen > 0) && (
              <View testID={e.frozen > 0 ? 'status-frozen' : 'status-burn'} style={[styles.statusRow, { top: -STATUS_ICON, width: box }]}>
                {e.burn > 0 && <Image source={FX.burn} style={styles.statusIcon} />}
                {e.frozen > 0 && <Image source={FX.frozen} style={styles.statusIcon} />}
              </View>
            )}
            {draining && (
              <Image
                testID="shadow-orb"
                source={FX.shadowOrb}
                style={{ position: 'absolute', width: ORB_BOX, height: ORB_BOX, left: box / 2 + (s.lantern.x - e.x) * orb - ORB_BOX / 2, top: box / 2 + (s.lantern.y - e.y) * orb - ORB_BOX / 2, opacity: 1 - orb * 0.5 }}
              />
            )}
            {!ENEMIES[e.kind].boss && e.hp < e.maxHp && (
              <View style={{ position: 'absolute', top: box, left: (box - ENEMY_BAR_W) / 2 }}>
                <Meter frame={UI.enemyBar.standard.frame} fill={UI.enemyBar.standard.fill} size={UI_SIZE.enemyBar.standard} width={ENEMY_BAR_W} fraction={e.hp / e.maxHp} />
              </View>
            )}
          </View>
        );
      })}

      {s.bursts.map((b) => {
        const box = BURST_BOX[b.kind];
        const fade = 1 - b.age / BURST_SECONDS[b.kind];
        const streak = b.angle !== undefined && (b.kind === 'fire' || b.kind === 'ice');
        const back = streak ? toScreen(b.x - Math.cos(b.angle!) * STREAK.w * 0.5, b.y - Math.sin(b.angle!) * STREAK.w * 0.5) : null;
        return (
          <View key={b.id} pointerEvents="none">
            {back && (
              <Image
                source={b.kind === 'fire' ? FX.fireStreak : FX.iceStreak}
                resizeMode="contain"
                style={[styles.burst, { width: STREAK.w, height: STREAK.h, left: back.left - STREAK.w / 2, top: back.top - STREAK.h / 2, opacity: fade, transform: [{ rotate: `${b.angle}rad` }] }]}
              />
            )}
            <Image source={BURST_ART[b.kind]} resizeMode="contain" style={[styles.burst, { width: box, height: box }, toScreen(b.x - box / 2, b.y - box / 2), { opacity: fade }]} />
          </View>
        );
      })}

      {owlWarning && (
        <Image
          testID="owl-warning"
          source={FX.warning}
          style={{ position: 'absolute', width: WARNING_BOX, height: WARNING_BOX, left: cx - WARNING_BOX / 2, top: cy - WARNING_BOX / 2, opacity: 0.6 + 0.4 * Math.abs(Math.sin(s.time * 12)) }}
        />
      )}
      {restoring ? (
        <Sprite testID="lantern-restore" pose={restoring} x={cx} y={cy} size={116} />
      ) : (
        <Image source={lanternArt} style={[styles.lantern, { left: cx - 38, top: cy - 58 }]} />
      )}
      {shieldUp(s) && (
        <Image testID="shield" source={FX.shield} style={{ position: 'absolute', width: SHIELD_BOX, height: SHIELD_BOX, left: cx - SHIELD_BOX / 2, top: cy - SHIELD_BOX / 2, opacity: 0.75 }} />
      )}

      {flamePositions(s).map((f) => {
        const at = toScreen(f.x, f.y);
        return <Sprite key={f.kind} testID={`flame-${f.kind}`} pose={flamePose(s, f.kind)} x={at.left} y={at.top} size={f.kind === s.lead ? 56 : 44} />;
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fuzzy Sprite: swap flames"
        onPress={() => swapLead(s) && redraw()}
        hitSlop={14}
        style={[styles.fuzzy, { left: cx - FUZZY_SIZE / 2, top: cy - FUZZY_Y - FUZZY_SIZE / 2 }]}
      >
        <Sprite
          testID="fuzzy"
          pose={fuzzy}
          x={FUZZY_SIZE / 2}
          y={FUZZY_SIZE / 2}
          size={FUZZY_SIZE}
          flip={fuzzy.clip === fuzzy.rig.clips.run && facingLeft.current}
          opacity={s.flames.length > 1 && !canSwap ? 0.6 : 1}
        />
      </Pressable>

      <View pointerEvents="none" style={[styles.layer, { transform: [{ translateX: sx }, { translateY: sy }] }]}>
        <Spores cols={sporeCols} rows={sporeRows} />
      </View>
      {fogs.map((f) => (
        <Image key={`f${f.key}`} source={WORLD_ART.fog} pointerEvents="none" style={{ position: 'absolute', left: f.left, top: f.top, width: fogW, height: fogH, opacity: 0.9 }} />
      ))}

      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(4,2,20,${(0.55 * (1 - light) + (night ? 0.25 : 0) + (biome.id === 'longNight' ? 0.2 : 0)).toFixed(3)})` }]} />

      <View pointerEvents="box-none" style={[styles.hud, { paddingTop: insets.top + 8 }]}>
        <View pointerEvents="box-none" style={styles.topRow}>
          <Meter testID="light-bar" frame={UI.healthFrame} fill={healthFill} size={UI_SIZE.health} width={healthW} fraction={light}>
            <Text style={styles.meterText}>
              {Math.ceil(s.lantern.light)} / {s.lantern.maxLight}
            </Text>
          </Meter>
          <View style={{ width: emberW, height: (emberW * UI_SIZE.emberCounter.h) / UI_SIZE.emberCounter.w }}>
            <Image source={UI.emberCounter} style={styles.fill} />
            <View style={[scaled(UI_SIZE.emberCounter.text, emberW / UI_SIZE.emberCounter.w), styles.center]}>
              <Text testID="ember-count" style={styles.counterText}>
                {s.embersCollected}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pause"
            onPress={() => s.status === 'playing' && setPaused(true)}
            hitSlop={8}
            style={{ width: pauseSize, height: pauseSize }}
          >
            {({ pressed }) => (
              <>
                <Image source={pressed ? UI.roundPressed : UI.round} style={styles.fill} />
                <Image source={UI.iconPause} style={[styles.fill, { transform: [{ scale: 0.55 }] }]} />
              </>
            )}
          </Pressable>
        </View>
        <View pointerEvents="none" style={styles.subRow}>
          <Text style={styles.timer}>{clock(RUN_LENGTH - s.time)} until dawn</Text>
          <View style={styles.barRow}>
            <Text style={styles.barLabel}>Lv {s.level}</Text>
            <View style={styles.bar}>
              <View style={[styles.emberFill, { width: `${Math.min(1, s.xp / s.xpToNext) * 100}%` }]} />
            </View>
          </View>
          {boss && (
            <View style={styles.bossBox}>
              <Text style={styles.bossName}>{ENEMIES[boss.kind].name}</Text>
              {boss.kind === 'longNight' ? (
                <Meter testID="boss-bar" frame={UI.enemyBar.boss.frame} fill={UI.enemyBar.boss.fill} size={UI_SIZE.enemyBar.boss} width={Math.min(hudW, 330)} fraction={boss.hp / boss.maxHp} />
              ) : (
                <Meter testID="boss-bar" frame={UI.enemyBar.miniBoss.frame} fill={UI.enemyBar.miniBoss.fill} size={UI_SIZE.enemyBar.miniBoss} width={Math.min(hudW, 280)} fraction={boss.hp / boss.maxHp} />
              )}
            </View>
          )}
          {milestone && (
            <View testID={`milestone-${milestone.kind}`} style={{ width: noticeW, height: MILESTONE_SIZE.h * mileK, alignSelf: 'center', marginTop: 8 }}>
              <Image source={MILESTONE_ART[milestone.kind]} style={styles.fill} />
              <View style={[scaled(MILESTONE_SIZE.text, mileK), styles.center]}>
                <Text style={styles.noticeText} numberOfLines={1} adjustsFontSizeToFit>
                  {milestone.text}
                </Text>
              </View>
            </View>
          )}
          {notice && (
            <View testID={`notice-${notice.kind}`} style={{ width: noticeW, height: UI_SIZE.notice.h * noticeK, alignSelf: 'center', marginTop: 8 }}>
              <Image source={UI.notice[notice.kind]} style={styles.fill} />
              <View style={[scaled(UI_SIZE.notice.text, noticeK), styles.center]}>
                <Text style={styles.noticeText}>{notice.text}</Text>
              </View>
            </View>
          )}
        </View>
      </View>

      <Powers bottom={insets.bottom + 12} ice={s.cards.blueFlame > 0} combo={s.cards.combo > 0} fireBoost={fireBoost} iceBoost={iceBoost} />

      {s.status === 'choosing' && (
        <View style={styles.overlay}>
          <Text style={styles.overlayTitle}>Level up!</Text>
          <Text style={styles.overlaySub}>Pick one</Text>
          <View style={styles.cardRow}>
            {s.choices.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={CARD_INFO[c].title}
                accessibilityHint={CARD_INFO[c].text}
                style={({ pressed }) => [{ width: cardW, height: UI_SIZE.card.h * cardK }, pressed && styles.cardPressed]}
                onPress={() => {
                  audio.play(['upgradeSelect']);
                  chooseCard(s, c);
                  redraw();
                }}
              >
                <Image source={UI.card[CARD_INFO[c].rarity]} style={styles.fill} />
                <Image source={CARD_ART[c]} style={[scaled(UI_SIZE.card.icon, cardK), { transform: [{ scale: 0.8 }] }]} resizeMode="contain" />
                <View style={[scaled(UI_SIZE.card.text, cardK), styles.center, { paddingHorizontal: 4 }]}>
                  <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>
                    {CARD_INFO[c].title}
                  </Text>
                  <Text style={styles.cardBody} numberOfLines={2}>
                    {CARD_INFO[c].short}
                  </Text>
                  {s.cards[c] > 0 && <Text style={styles.cardLevel}>Lv {s.cards[c] + 1}</Text>}
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {paused.current && s.status === 'playing' && (
        <View style={styles.overlay}>
          <Text style={styles.overlayTitle}>Paused</Text>
          <ArtButton label="Resume" onPress={() => setPaused(false)} />
          <ArtButton label="Restart" onPress={restart} />
          {settings && onSettings && (
            <>
              <ArtButton testID="toggle-music" label={`Music: ${settings.music ? 'On' : 'Off'}`} onPress={() => onSettings({ ...settings, music: !settings.music })} />
              <ArtButton testID="toggle-sfx" label={`Sound effects: ${settings.sfx ? 'On' : 'Off'}`} onPress={() => onSettings({ ...settings, sfx: !settings.sfx })} />
            </>
          )}
          {onHome && <ArtButton label="Quit to title" onPress={onHome} />}
        </View>
      )}

      {(s.status === 'lost' || s.status === 'won') && (
        <View style={[styles.overlay, styles.center]}>
          <View style={{ width: panelW, height: UI_SIZE.results.h * panelK }}>
            <Image source={s.status === 'won' ? UI.resultsVictory : UI.resultsDefeat} style={styles.fill} />
            <View style={[scaled(UI_SIZE.results.content, panelK), styles.center, { gap: 10 }]}>
              <Text style={[styles.overlayTitle, { fontSize: 24 }]}>{s.status === 'won' ? 'Dawn! You made it.' : 'The lantern went out'}</Text>
              <Text style={styles.overlaySub}>
                Survived {clock(s.time)} · {s.kills} shadows · level {s.level}
              </Text>
              <Text style={styles.overlaySub}>{s.embersCollected} embers collected</Text>
              {unlocked.length > 0 && <Unlocks ids={unlocked} size={Math.min(60, panelW / 6.5)} />}
            </View>
          </View>
          <View style={styles.resultButtons}>
            <ArtButton label="Play again" onPress={restart} width={Math.min(180, panelW * 0.48)} />
            {onHome && <ArtButton label="Title screen" onPress={onHome} width={Math.min(180, panelW * 0.48)} />}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0720', overflow: 'hidden' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  layer: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'visible' },
  ember: { position: 'absolute', width: 16, height: 21 },
  essence: { position: 'absolute', width: 22, height: 28 },
  statusRow: { position: 'absolute', left: 0, flexDirection: 'row', justifyContent: 'center', gap: 2 },
  statusIcon: { width: STATUS_ICON, height: STATUS_ICON },
  enemy: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  frozen: { opacity: 0.8 },
  slowed: { opacity: 0.65 },
  burst: { position: 'absolute' },
  lantern: { position: 'absolute', width: 76, height: 116 },
  fuzzy: { position: 'absolute', width: FUZZY_SIZE, height: FUZZY_SIZE },
  powers: { position: 'absolute', left: 16, flexDirection: 'row', gap: 8 },
  power: { width: 44, height: 44, opacity: 0.95 },
  powerBoost: { transform: [{ scale: 1.18 }] },
  center: { alignItems: 'center', justifyContent: 'center' },
  hud: { position: 'absolute', left: 16, right: 16, top: 0, gap: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subRow: { gap: 6 },
  meterText: { color: '#ffffff', fontWeight: '800', fontSize: 13, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 3 },
  counterText: { color: '#ffe3a8', fontWeight: '800', fontSize: 16 },
  noticeText: { color: '#ffffff', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  buttonText: { color: '#ffe3a8', fontSize: 18, fontWeight: '800' },
  timer: { color: '#ffe3a8', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { color: '#ffffff', width: 44, fontWeight: '700' },
  bar: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  emberFill: { height: '100%', backgroundColor: '#ff6a00' },
  bossBox: { marginTop: 6, gap: 4, alignItems: 'center' },
  bossName: { color: '#e9d8ff', fontWeight: '800', textAlign: 'center' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,4,28,0.86)', justifyContent: 'center', padding: 24, gap: 12 },
  overlayTitle: { color: '#ffe3a8', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  overlaySub: { color: '#ffffff', fontSize: 16, textAlign: 'center', marginBottom: 8 },
  cardRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  resultButtons: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 },
  cardPressed: { transform: [{ scale: 0.96 }] },
  cardTitle: { color: '#ffffff', fontSize: 13, fontWeight: '800', textAlign: 'center' },
  cardBody: { color: '#d9d0ff', fontSize: 11, textAlign: 'center' },
  cardLevel: { color: '#ffe3a8', fontSize: 11, fontWeight: '800' },
});
