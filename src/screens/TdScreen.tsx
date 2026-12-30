// One tower defense level on screen: the map, towers, enemies, Fuzzy Sprite and the build and wave controls.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { audio } from '../game/audio';
import { defeatPose } from '../game/clips';
import type { Settings } from '../game/progress';
import { type EnemyKind, ENEMIES as BODY } from '../game/sim';
import { ART, BURST_ART, FX, ICE_ART, POWER_ART, TD, TD_SIZE, UI, UI_SIZE, WORLD_ART } from '../game/sprites';
import { tdEnemyPose, tdFuzzyPose, tdMusic, towerPose } from '../game/td/poses';
import { BOSSES, LANTERN_LIGHT, type LevelDef, type Point, PULSE_RADIUS, TOWERS, type TowerKind } from '../game/td/rules';
import { build, canBuild, FALLEN_SECONDS, newLevel, pulse, pulseReady, sell, sellValue, SHOT_SECONDS, stars, startWave, step, type TdState, towerAt, type TdTower, upgrade, upgradeCost } from '../game/td/td';
import { pathTiles, TILE } from '../game/td/tiles';
import { Sprite } from './Sprite';
import { ArtButton, Meter, ui } from './ui';

const TICK = 1 / 60;
const KINDS: readonly TowerKind[] = ['red', 'blue', 'steam'];
const TOWER_NAME: Record<TowerKind, string> = { red: 'Red Flame', blue: 'Blue Flame', steam: 'Steam Fusion' };
const GROUND = { woodland: WORLD_ART.ground.woodland, frozen: WORLD_ART.ground.frost, emberwood: WORLD_ART.ground.ember, longNight: WORLD_ART.ground.longNight } as const;

// Sizes in map units; the whole map is scaled to the screen.
const PAD = 88;
const PEDESTAL = 92;
/** The pedestal stands this far below its build spot's centre, so it sits on the pad. */
const STAND = 14;
const FUZZY = { size: 58, dx: 66, dy: 16 };
const STONES = { w: 58, h: 27 };
const GROUND_TILE = 256;
/** Art box for an enemy: a square a little wider than its body. */
const enemyBox = (kind: EnemyKind) => Math.round(BODY[kind].radius * 2.2);
const PULSE_SHOW = 0.6;
const MENU_W = 246;

/** Where a tower's flame floats: its centre above the pedestal's top plate. */
function flameAt(t: TdTower, spot: Point): Point {
  const k = PEDESTAL / TD_SIZE.pedestal.size;
  const plate = TD_SIZE.pedestal.flame[t.kind][t.level - 1];
  return { x: spot.x, y: spot.y + STAND - (TD_SIZE.pedestal.ground[1] - plate) * k - 12 };
}

/**
 * The paths, laid with Linnzi's stepping stones until her path tiles arrive. Each path tile gets a stone in its middle
 * and one on every side the path leaves by.
 */
function pathStones(level: LevelDef): Point[] {
  const seen = new Map<string, Point>();
  const lay = (x: number, y: number) => seen.set(`${x},${y}`, { x, y });
  const step = { N: [0, -0.5], E: [0.5, 0], S: [0, 0.5], W: [-0.5, 0] } as const;
  for (const t of pathTiles(level)) {
    const x = (t.col + 0.5) * TILE;
    const y = (t.row + 0.5) * TILE;
    if (t.shape !== 'lantern') lay(x, y);
    for (const side of t.open) lay(x + step[side][0] * TILE, y + step[side][1] * TILE);
  }
  return [...seen.values()].sort((a, b) => a.y - b.y);
}

export interface TdScreenProps {
  level: LevelDef;
  steamUnlocked: boolean;
  /** Called once when the level ends, with the stars earned (0 if lost). */
  onFinish?: (stars: number) => void;
  onLevels: () => void;
  onNext?: () => void;
  settings?: Settings;
  onSettings?: (s: Settings) => void;
  /** For tests: start from this state. */
  initial?: TdState;
}

export function TdScreen({ level, steamUnlocked, onFinish, onLevels, onNext, settings, onSettings, initial }: TdScreenProps) {
  const insets = useSafeAreaInsets();
  const state = useRef<TdState>(initial ?? newLevel(level, { steamUnlocked }));
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [size, setSize] = useState({ w: 390, h: 844 });
  const [spot, setSpot] = useState<number | null>(null);
  const speed = useRef(1);
  const paused = useRef(false);
  const wall = useRef(0);
  const endedAt = useRef<number | null>(null);

  // Game loop: fixed 1/60 s steps (twice as many at 2x), drawn once per animation frame.
  useEffect(() => {
    let raf = 0;
    let last: number | null = null;
    let carry = 0;
    const frame = (now: number) => {
      const s = state.current;
      if (paused.current) carry = 0;
      else if (last !== null) {
        carry = Math.min(carry + ((now - last) / 1000) * speed.current, 0.25 * speed.current);
        while (carry >= TICK) {
          step(s, TICK);
          carry -= TICK;
        }
      }
      if (s.sounds.length > 0) audio.play(s.sounds.splice(0), now / 1000);
      audio.music(tdMusic(s));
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

  const s = state.current;
  const over = s.phase === 'won' || s.phase === 'lost';
  const reported = useRef<TdState | null>(null);
  useEffect(() => {
    if (!over || reported.current === state.current) return;
    reported.current = state.current;
    endedAt.current = wall.current;
    setSpot(null);
    onFinish?.(stars(state.current));
  }, [over, onFinish]);

  const stones = useMemo(() => pathStones(level), [level]);
  // Where each path comes onto the map, and which way it heads.
  const doors = useMemo(
    () =>
      level.paths.map(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const dx = (b.x - a.x) / len;
        const dy = (b.y - a.y) / len;
        // From the top, the marker sits one tile further in, clear of the light bar.
        const along = dy > 0 ? 2 * TILE : TILE;
        return { x: a.x + dx * along, y: a.y + dy * along, angle: Math.atan2(dy, dx) + Math.PI / 2 };
      }),
    [level],
  );

  // The map fits the screen, standing on the bottom safe area so the controls stay in thumb reach.
  const k = Math.min(size.w / level.size.w, (size.h - insets.bottom) / level.size.h);
  const mapLeft = (size.w - level.size.w * k) / 2;
  const mapTop = size.h - insets.bottom - level.size.h * k;
  const box = (x: number, y: number, w: number, h = w) => ({ position: 'absolute' as const, left: (x - w / 2) * k, top: (y - h / 2) * k, width: w * k, height: h * k });

  const act = (fn: () => unknown) => {
    fn();
    redraw();
  };
  const restart = () => {
    state.current = newLevel(level, { steamUnlocked });
    paused.current = false;
    endedAt.current = null;
    setSpot(null);
    redraw();
  };
  const setPaused = (p: boolean) => act(() => (paused.current = p));

  const light = s.light / LANTERN_LIGHT;
  const lanternArt = light > 0.6 ? ART.lanternHealthy : light > 0.25 ? ART.lanternDamaged : ART.lanternCritical;
  const chosen = spot === null ? undefined : towerAt(s, spot);
  const wait = Math.max(0, s.pulseReadyAt - s.time);
  const pulseAge = s.pulseAt < 0 ? Infinity : s.time - s.pulseAt;
  const boss = s.enemies.find((e) => BOSSES.includes(e.kind));
  const fuzzyAt = { x: level.lantern.x + FUZZY.dx, y: level.lantern.y + FUZZY.dy };

  // Towers and enemies are drawn back to front, so whoever stands lower on the map is in front.
  const standing = [
    ...s.towers.map((t) => ({ y: level.spots[t.spot].y + STAND, el: drawTower(t) })),
    ...s.enemies.map((e) => ({ y: e.y, el: drawEnemy(e) })),
  ].sort((a, b) => a.y - b.y);

  function drawTower(t: TdTower) {
    const at = level.spots[t.spot];
    const f = flameAt(t, at);
    const pedestals = TD.pedestal[t.kind];
    // Steam Fusion only has level 1 art so far, so its higher levels keep that pedestal.
    const art = pedestals[Math.min(t.level, pedestals.length) - 1];
    const groundK = TD_SIZE.pedestal.ground[1] / TD_SIZE.pedestal.size;
    return (
      <View key={`t${t.id}`} testID={`tower-${t.kind}-${t.level}`} pointerEvents="none">
        <Image source={art} style={box(at.x, at.y + STAND - PEDESTAL * (groundK - 0.5), PEDESTAL)} />
        {t.kind === 'steam' ? (
          <>
            <Sprite pose={towerPose(s, t, 'red')} x={(f.x - 15) * k} y={f.y * k} size={38 * k} />
            <Sprite pose={towerPose(s, t, 'blue')} x={(f.x + 15) * k} y={f.y * k} size={38 * k} />
          </>
        ) : (
          <Sprite pose={towerPose(s, t, t.kind)} x={f.x * k} y={f.y * k} size={50 * k} />
        )}
      </View>
    );
  }

  function drawEnemy(e: TdState['enemies'][number]) {
    const w = enemyBox(e.kind);
    const frozen = s.time < e.freezeUntil;
    const burning = s.time < e.burnUntil;
    return (
      <View key={`e${e.id}`} testID={`enemy-${e.kind}`} pointerEvents="none" style={[box(e.x, e.y, w), s.time < e.slowUntil && !frozen && { opacity: 0.7 }]}>
        <Sprite pose={tdEnemyPose(s, e)} x={(w * k) / 2} y={(w * k) / 2} size={w * k} />
        {frozen && <Image source={ICE_ART} style={[ui.fill, { opacity: 0.8 }]} resizeMode="contain" />}
        {(burning || frozen) && <Image source={frozen ? FX.frozen : FX.burn} style={{ position: 'absolute', top: -18, left: (w * k) / 2 - 9, width: 18, height: 18 }} />}
        {!BOSSES.includes(e.kind) && e.hp < e.maxHp && (
          <View style={{ position: 'absolute', top: w * k, left: (w * k - 46) / 2 }}>
            <Meter frame={UI.enemyBar.standard.frame} fill={UI.enemyBar.standard.fill} size={UI_SIZE.enemyBar.standard} width={46} fraction={e.hp / e.maxHp} />
          </View>
        )}
      </View>
    );
  }

  const ground = [];
  for (let x = 0; x < size.w; x += GROUND_TILE) for (let y = 0; y < size.h; y += GROUND_TILE) ground.push(<Image key={`${x},${y}`} source={GROUND[level.biome]} style={{ position: 'absolute', left: x, top: y, width: GROUND_TILE, height: GROUND_TILE }} />);

  const hudW = size.w - 32;
  const emberW = Math.min(110, hudW * 0.3);
  const healthW = hudW - emberW - 44 - 16;
  const counterW = Math.min(150, size.w * 0.4);
  const counterK = counterW / TD_SIZE.waveCounter.w;
  const panelW = Math.min(hudW, 380);
  const panelK = panelW / UI_SIZE.results.w;
  const inside = (r: readonly number[], by: number) => ({ position: 'absolute' as const, left: r[0] * by, top: r[1] * by, width: r[2] * by, height: r[3] * by });
  const control = Math.min(66, TILE * k - 8);

  // The menu opens above its build spot, or below it near the top of the map, and never runs off the sides.
  let menu = null;
  if (spot !== null && !over) {
    const at = level.spots[spot];
    const left = Math.max(8 - mapLeft, Math.min(size.w - mapLeft - MENU_W - 8, at.x * k - MENU_W / 2));
    const above = at.y > TILE * 3;
    const place = { position: 'absolute' as const, left, width: MENU_W, ...(above ? { top: (at.y - 62) * k - 108 } : { top: (at.y + 46) * k }) };
    menu = <View style={[place, styles.menu]}>{chosen ? towerMenu(chosen) : buildMenu(spot)}</View>;
  }

  function cost(amount: number, enough: boolean) {
    const w = 62;
    const by = w / TD_SIZE.costTag.w;
    return (
      <View style={{ width: w, height: TD_SIZE.costTag.h * by }}>
        <Image source={TD.costTag} style={ui.fill} />
        <View style={[inside(TD_SIZE.costTag.text, by), ui.center]}>
          <Text style={[styles.cost, !enough && styles.costShort]}>{amount}</Text>
        </View>
      </View>
    );
  }

  function buildMenu(at: number) {
    return KINDS.map((kind) => {
      const locked = kind === 'steam' && !s.steamUnlocked;
      const price = TOWERS[kind].cost[0];
      const ok = canBuild(s, at, kind);
      return (
        <Pressable
          key={kind}
          accessibilityRole="button"
          accessibilityLabel={locked ? 'Steam Fusion: beat Frozen Hollow to unlock' : `Build ${TOWER_NAME[kind]}, ${price} embers`}
          accessibilityState={{ disabled: !ok }}
          disabled={!ok}
          onPress={() => act(() => build(s, at, kind) && setSpot(null))}
          style={{ width: 74, alignItems: 'center' }}
        >
          <Image source={TD.icon[kind]} style={{ width: 66, height: 66, opacity: ok ? 1 : 0.4 }} />
          {locked ? <Text style={styles.lock}>Beat Frozen Hollow</Text> : cost(price, s.embers >= price)}
        </Pressable>
      );
    });
  }

  function towerMenu(t: TdTower) {
    const price = upgradeCost(t);
    const can = price !== null && s.embers >= price;
    return (
      <View style={{ alignItems: 'center', gap: 4, flex: 1 }}>
        <Text style={styles.towerName}>
          {TOWER_NAME[t.kind]} · Level {t.level}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={price === null ? 'Fully upgraded' : `Upgrade, ${price} embers`}
            accessibilityState={{ disabled: !can }}
            disabled={!can}
            onPress={() => act(() => upgrade(s, t.id))}
            style={{ alignItems: 'center', gap: 2 }}
          >
            <Image source={can ? TD.upgrade : TD.upgradeOff} style={styles.menuButton} />
            {price === null ? <Text style={styles.lock}>Top level</Text> : cost(price, can)}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Sell for ${sellValue(t)} embers`} onPress={() => act(() => sell(s, t.id) && setSpot(null))} style={{ alignItems: 'center', gap: 2 }}>
            <Image source={TD.sell} style={styles.menuButton} />
            {cost(sellValue(t), true)}
          </Pressable>
        </View>
      </View>
    );
  }

  const rangeKind = chosen?.kind;
  const ring = chosen && rangeKind ? (TOWERS[rangeKind].stats[chosen.level - 1].range * TD_SIZE.range.size) / TD_SIZE.range.radius : 0;

  return (
    <View testID="td" style={styles.screen} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {ground}
      <Pressable accessible={false} testID="map" style={StyleSheet.absoluteFill} onPress={() => setSpot(null)} />

      <View pointerEvents="box-none" style={{ position: 'absolute', left: mapLeft, top: mapTop, width: level.size.w * k, height: level.size.h * k }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {stones.map((p) => (
            <Image key={`${p.x},${p.y}`} source={WORLD_ART.decals.stones} style={box(p.x, p.y, STONES.w, STONES.h)} />
          ))}
          <Image source={WORLD_ART.lightPool} style={[box(level.lantern.x, level.lantern.y + 20, 220 + 200 * light, 165 + 150 * light), { opacity: 0.9 }]} />
        </View>

        {level.spots.map((p, i) => {
          const t = towerAt(s, i);
          return (
            <Pressable
              key={i}
              testID={`spot-${i}`}
              accessibilityRole="button"
              accessibilityLabel={t ? `${TOWER_NAME[t.kind]} tower, level ${t.level}` : 'Empty build spot'}
              onPress={() => {
                audio.play(['uiTap']);
                setSpot(spot === i ? null : i);
              }}
              style={box(p.x, p.y, TILE)}
            >
              <Image source={spot === i ? TD.padSelected : TD.pad} style={{ position: 'absolute', left: ((TILE - PAD) / 2) * k, top: ((TILE - PAD) / 2) * k, width: PAD * k, height: PAD * k }} />
            </Pressable>
          );
        })}

        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {chosen && rangeKind && <Image testID="range" source={TD.range[rangeKind]} style={box(level.spots[chosen.spot].x, level.spots[chosen.spot].y, ring)} />}
          {s.piles.map((p) => (
            <Image key={p.id} source={ART.ember} style={box(p.x, p.y, 16, 21)} />
          ))}
          {standing.map((x) => x.el)}
          {s.fallen.map((f) => {
            const w = enemyBox(f.kind);
            const age = s.time - f.at;
            return <Sprite key={`f${f.id}`} pose={defeatPose(f.kind, age * 1000)} x={f.x * k} y={f.y * k} size={w * k} opacity={Math.min(1, (FALLEN_SECONDS - age) / 0.2)} />;
          })}
          {s.shots.map((x) => {
            const t = (s.time - x.at) / SHOT_SECONDS;
            const from = { x: x.from.x, y: x.from.y - 40 };
            const angle = Math.atan2(x.to.y - from.y, x.to.x - from.x);
            const burst = x.kind === 'steam' ? 130 : 44;
            return (
              <View key={`s${x.id}`}>
                {x.kind !== 'steam' && t < 0.6 && (
                  <Image
                    source={x.kind === 'red' ? FX.fireStreak : FX.iceStreak}
                    style={[box(from.x + ((x.to.x - from.x) * t) / 0.6, from.y + ((x.to.y - from.y) * t) / 0.6, 56, 28), { transform: [{ rotate: `${angle}rad` }] }]}
                  />
                )}
                {(x.kind === 'steam' || t >= 0.5) && <Image source={BURST_ART[x.kind === 'red' ? 'fire' : x.kind === 'blue' ? 'ice' : 'steam']} resizeMode="contain" style={[box(x.to.x, x.to.y, burst), { opacity: 1 - t * 0.7 }]} />}
              </View>
            );
          })}
          <Image source={lanternArt} style={box(level.lantern.x, level.lantern.y, 76, 116)} />
          {pulseAge < PULSE_SHOW && (
            <Image testID="pulse" source={FX.shield} style={[box(level.lantern.x, level.lantern.y, 2 * PULSE_RADIUS * (0.3 + (0.7 * pulseAge) / PULSE_SHOW)), { opacity: 1 - pulseAge / PULSE_SHOW }]} />
          )}
          {s.phase === 'build' &&
            [...new Set(level.waves[s.wave].map((g) => `${doors[g.path].x},${doors[g.path].y},${doors[g.path].angle}`))].map((d) => {
              const [x, y, angle] = d.split(',').map(Number);
              return <Image key={d} testID="incoming" source={TD.incoming} style={[box(x, y, 46), { transform: [{ rotate: `${angle}rad` }], opacity: 0.7 + 0.3 * Math.sin(s.time * 4) }]} />;
            })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={wait > 0 ? `Lantern Pulse ready in ${Math.ceil(wait)} seconds` : 'Fuzzy Sprite: Lantern Pulse'}
          disabled={!pulseReady(s)}
          onPress={() => act(() => pulse(s))}
          hitSlop={8}
          style={box(fuzzyAt.x, fuzzyAt.y, FUZZY.size)}
        >
          <Sprite testID="fuzzy" pose={tdFuzzyPose(s, endedAt.current === null ? 0 : wall.current - endedAt.current)} x={(FUZZY.size * k) / 2} y={(FUZZY.size * k) / 2} size={FUZZY.size * k} />
          {wait > 0 && !over && (
            <View style={styles.badge}>
              <Image source={POWER_ART.dim} style={ui.fill} />
              <Text style={styles.badgeText}>{Math.ceil(wait)}</Text>
            </View>
          )}
        </Pressable>
        {menu}
      </View>

      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(4,2,20,${(0.4 * (1 - light)).toFixed(3)})` }]} />

      <View pointerEvents="box-none" style={[styles.hud, { paddingTop: insets.top + 6 }]}>
        <View pointerEvents="box-none" style={styles.row}>
          <Meter testID="light-bar" frame={UI.healthFrame} fill={light > 0.6 ? UI.healthFill.gold : light > 0.25 ? UI.healthFill.red : UI.healthFill.pink} size={UI_SIZE.health} width={healthW} fraction={light}>
            <Text style={styles.meterText}>
              {Math.ceil(s.light)} / {LANTERN_LIGHT}
            </Text>
          </Meter>
          <View style={{ width: emberW, height: (emberW * UI_SIZE.emberCounter.h) / UI_SIZE.emberCounter.w }}>
            <Image source={UI.emberCounter} style={ui.fill} />
            <View style={[inside(UI_SIZE.emberCounter.text, emberW / UI_SIZE.emberCounter.w), ui.center]}>
              <Text testID="embers" style={styles.cost}>
                {s.embers}
              </Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Pause" onPress={() => !over && setPaused(true)} hitSlop={8} style={{ width: 44, height: 44 }}>
            {({ pressed }) => (
              <>
                <Image source={pressed ? UI.roundPressed : UI.round} style={ui.fill} />
                <Image source={UI.iconPause} style={[ui.fill, { transform: [{ scale: 0.55 }] }]} />
              </>
            )}
          </Pressable>
        </View>
        {boss && (
          <View pointerEvents="none" style={{ alignItems: 'center' }}>
            <Meter testID="boss-bar" frame={UI.enemyBar.miniBoss.frame} fill={UI.enemyBar.miniBoss.fill} size={UI_SIZE.enemyBar.miniBoss} width={Math.min(hudW, 260)} fraction={boss.hp / boss.maxHp} />
          </View>
        )}
      </View>

      <View pointerEvents="box-none" style={[styles.controls, { bottom: insets.bottom + 4 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start wave"
          accessibilityState={{ disabled: s.phase !== 'build' }}
          disabled={s.phase !== 'build'}
          onPress={() => act(() => startWave(s))}
          style={{ width: control, height: control, opacity: s.phase === 'build' ? 1 : 0.45 }}
        >
          {({ pressed }) => <Image source={pressed ? TD.startWavePressed : TD.startWave} style={ui.fill} />}
        </Pressable>
        <View pointerEvents="none" style={{ width: counterW, height: TD_SIZE.waveCounter.h * counterK }}>
          <Image source={TD.waveCounter} style={ui.fill} />
          <View style={[inside(TD_SIZE.waveCounter.text, counterK), ui.center]}>
            <Text testID="wave" style={styles.cost}>
              {s.wave + 1} / {level.waves.length}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={speed.current === 1 ? 'Speed: normal' : 'Speed: double'}
          onPress={() =>
            act(() => {
              audio.play(['uiTap']);
              speed.current = speed.current === 1 ? 2 : 1;
            })
          }
          style={{ width: control, height: control }}
        >
          <Image source={speed.current === 1 ? TD.speed1 : TD.speed2} style={ui.fill} />
        </Pressable>
      </View>

      {paused.current && !over && (
        <View style={styles.overlay}>
          <Text style={ui.title}>Paused</Text>
          <ArtButton label="Resume" onPress={() => setPaused(false)} />
          <ArtButton label="Restart" onPress={restart} />
          {settings && onSettings && (
            <>
              <ArtButton label={`Music: ${settings.music ? 'On' : 'Off'}`} onPress={() => onSettings({ ...settings, music: !settings.music })} />
              <ArtButton label={`Sound effects: ${settings.sfx ? 'On' : 'Off'}`} onPress={() => onSettings({ ...settings, sfx: !settings.sfx })} />
            </>
          )}
          <ArtButton label="Levels" onPress={onLevels} />
        </View>
      )}

      {over && (
        <View style={styles.overlay}>
          <View style={{ width: panelW, height: UI_SIZE.results.h * panelK }}>
            <Image source={s.phase === 'won' ? UI.resultsVictory : UI.resultsDefeat} style={ui.fill} />
            <View style={[inside(UI_SIZE.results.content, panelK), ui.center, { gap: 12 }]}>
              <Text style={[ui.title, { fontSize: 24 }]}>{s.phase === 'won' ? `${level.name} is safe` : 'The lantern went out'}</Text>
              {s.phase === 'won' && <Stars count={stars(s)} size={52} />}
              <Text style={ui.dim}>
                {s.phase === 'won' ? `${Math.ceil(s.light)}% light left` : `Reached wave ${s.wave + 1} of ${level.waves.length}`} · {s.kills} shadows
              </Text>
            </View>
          </View>
          <View style={styles.row}>
            <ArtButton label={s.phase === 'won' ? 'Play again' : 'Try again'} onPress={restart} width={Math.min(170, panelW * 0.48)} />
            {s.phase === 'won' && onNext ? <ArtButton label="Next level" onPress={onNext} width={Math.min(170, panelW * 0.48)} /> : <ArtButton label="Levels" onPress={onLevels} width={Math.min(170, panelW * 0.48)} />}
          </View>
        </View>
      )}
    </View>
  );
}

/** Three stars, `count` of them lit. */
export function Stars({ count, size }: { count: number; size: number }) {
  return (
    <View accessible accessibilityLabel={`${count} of 3 stars`} style={{ flexDirection: 'row', gap: size * 0.1 }}>
      {[1, 2, 3].map((n) => (
        <Image key={n} source={n <= count ? TD.star.on : TD.star.off} style={{ width: size, height: size }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0720', overflow: 'hidden' },
  hud: { position: 'absolute', left: 16, right: 16, top: 0, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  controls: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  meterText: { color: '#ffffff', fontWeight: '800', fontSize: 13, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 3 },
  cost: { color: '#ffe3a8', fontWeight: '800', fontSize: 15 },
  costShort: { color: '#ff8f8f' },
  lock: { color: '#d9d0f5', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  towerName: { color: '#ffe3a8', fontSize: 13, fontWeight: '800' },
  menu: { flexDirection: 'row', justifyContent: 'center', gap: 4, padding: 8, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(240,192,80,0.55)', backgroundColor: 'rgba(18,10,40,0.92)' },
  menuButton: { width: 92, height: 46 },
  badge: { position: 'absolute', right: -8, top: -8, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(6,3,20,0.72)' },
});
