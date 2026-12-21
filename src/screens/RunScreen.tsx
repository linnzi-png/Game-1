import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CARD_INFO,
  type CardId,
  type RunState,
  RUN_LENGTH,
  chooseCard,
  flamePositions,
  lightFraction,
  newRun,
  step,
  swapLead,
} from '../game/sim';
import { ART } from '../game/sprites';

const TICK = 1 / 60;
const TILE = 256;
const CARD_ART: Record<CardId, number> = {
  blueFlame: ART.blueFlame,
  biggerFlames: ART.redFierce,
  deepFreeze: ART.blueFlame,
  emberMagnet: ART.ember,
  brighterLantern: ART.lanternHealthy,
};

function clock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function RunScreen({ initialRun }: { initialRun?: RunState }) {
  const insets = useSafeAreaInsets();
  const run = useRef<RunState>(initialRun ?? newRun());
  const move = useRef({ x: 0, y: 0 });
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [size, setSize] = useState({ w: 390, h: 844 });
  const blueSince = useRef<number | null>(null);

  // Game loop: fixed 1/60 s steps, drawn once per animation frame.
  useEffect(() => {
    let raf = 0;
    let last: number | null = null;
    let carry = 0;
    const frame = (now: number) => {
      if (last !== null) {
        carry = Math.min(carry + (now - last) / 1000, 0.25);
        while (carry >= TICK) {
          step(run.current, TICK, move.current);
          carry -= TICK;
        }
      }
      last = now;
      redraw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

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

  const lanternArt = light > 0.6 ? ART.lanternHealthy : light > 0.25 ? ART.lanternDamaged : ART.lanternCritical;
  const fuzzyArt =
    s.status === 'lost' ? ART.fuzzySad : s.status === 'won' || s.status === 'choosing' ? ART.fuzzyHappy : light < 0.35 ? ART.fuzzyWorried : ART.fuzzy;
  const canSwap = s.flames.length > 1 && s.swapCooldown === 0;

  let hint: string | null = null;
  if (s.status === 'playing') {
    if (s.time < 6) hint = 'Drag anywhere to move the lantern';
    else if (blueSince.current !== null && s.time - blueSince.current < 6) hint = 'Tap Fuzzy Sprite to swap which flame leads';
  }

  function restart() {
    run.current = newRun();
    blueSince.current = null;
    move.current = { x: 0, y: 0 };
    redraw();
  }

  return (
    <View
      style={styles.screen}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...pan.panHandlers}
    >
      {tiles.map((t) => (
        <Image key={`${t.x},${t.y}`} source={ART.ground} style={[styles.tile, { left: t.x, top: t.y }]} />
      ))}

      <View
        pointerEvents="none"
        style={[
          styles.glow,
          { width: 160 + 260 * light, height: 160 + 260 * light, borderRadius: 200, left: cx - (80 + 130 * light), top: cy - (80 + 130 * light) },
        ]}
      />

      {s.embers.map((m) => (
        <Image key={m.id} source={ART.ember} style={[styles.ember, toScreen(m.x - 7, m.y - 9)]} />
      ))}

      {s.enemies.map((e) => (
        <Image
          key={e.id}
          source={e.hitFlash > 0 ? ART.wispHit : ART.wisp}
          style={[styles.wisp, toScreen(e.x - 22, e.y - 22), e.slow > 0 && styles.slowed]}
        />
      ))}

      {s.bursts.map((b) => (
        <Image key={b.id} source={ART.fireHit} style={[styles.burst, toScreen(b.x - 20, b.y - 20), { opacity: 1 - b.age / 0.3 }]} />
      ))}

      <Image source={lanternArt} style={[styles.lantern, { left: cx - 38, top: cy - 58 }]} />

      {flamePositions(s).map((f) => (
        <Image
          key={f.kind}
          source={f.kind === 'red' ? ART.redFlame : ART.blueFlame}
          style={[f.kind === s.lead ? styles.leadFlame : styles.flame, toScreen(f.x - (f.kind === s.lead ? 24 : 18), f.y - (f.kind === s.lead ? 28 : 22))]}
        />
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fuzzy Sprite: swap flames"
        onPress={() => swapLead(s) && redraw()}
        hitSlop={14}
        style={[styles.fuzzy, { left: cx - 24, top: cy - 104, opacity: s.flames.length > 1 && !canSwap ? 0.6 : 1 }]}
      >
        <Image source={fuzzyArt} style={styles.fuzzyImg} />
      </Pressable>

      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(4,2,20,${(0.55 * (1 - light)).toFixed(3)})` }]} />

      <View pointerEvents="none" style={[styles.hud, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.timer}>{clock(RUN_LENGTH - s.time)} until dawn</Text>
        <View style={styles.barRow}>
          <Text style={styles.barLabel}>Light</Text>
          <View style={styles.bar}>
            <View style={[styles.lightFill, { width: `${light * 100}%` }]} />
          </View>
        </View>
        <View style={styles.barRow}>
          <Text style={styles.barLabel}>Lv {s.level}</Text>
          <View style={styles.bar}>
            <View style={[styles.emberFill, { width: `${Math.min(1, s.xp / s.xpToNext) * 100}%` }]} />
          </View>
        </View>
        {hint && <Text style={styles.hint}>{hint}</Text>}
      </View>

      {s.status === 'choosing' && (
        <View style={styles.overlay}>
          <Text style={styles.overlayTitle}>Level up!</Text>
          <Text style={styles.overlaySub}>Pick one</Text>
          {s.choices.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={CARD_INFO[c].title}
              style={styles.card}
              onPress={() => {
                chooseCard(s, c);
                redraw();
              }}
            >
              <Image source={CARD_ART[c]} style={styles.cardArt} resizeMode="contain" />
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>
                  {CARD_INFO[c].title}
                  {s.cards[c] > 0 ? `  ·  Lv ${s.cards[c] + 1}` : ''}
                </Text>
                <Text style={styles.cardBody}>{CARD_INFO[c].text}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {(s.status === 'lost' || s.status === 'won') && (
        <View style={styles.overlay}>
          <Text style={styles.overlayTitle}>{s.status === 'won' ? 'Dawn! You made it.' : 'The lantern went out'}</Text>
          <Text style={styles.overlaySub}>
            Survived {clock(s.time)} · {s.kills} shadows · level {s.level}
          </Text>
          <Pressable accessibilityRole="button" style={styles.again} onPress={restart}>
            <Text style={styles.againText}>Play again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b0720', overflow: 'hidden' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  glow: { position: 'absolute', backgroundColor: 'rgba(255,190,90,0.10)' },
  ember: { position: 'absolute', width: 14, height: 18 },
  wisp: { position: 'absolute', width: 44, height: 44 },
  slowed: { opacity: 0.65 },
  burst: { position: 'absolute', width: 40, height: 40 },
  lantern: { position: 'absolute', width: 76, height: 116 },
  flame: { position: 'absolute', width: 36, height: 44 },
  leadFlame: { position: 'absolute', width: 48, height: 56 },
  fuzzy: { position: 'absolute', width: 48, height: 46 },
  fuzzyImg: { width: 48, height: 46, resizeMode: 'contain' },
  hud: { position: 'absolute', left: 16, right: 16, top: 0, gap: 6 },
  timer: { color: '#ffe3a8', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { color: '#ffffff', width: 44, fontWeight: '700' },
  bar: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  lightFill: { height: '100%', backgroundColor: '#ffc24a' },
  emberFill: { height: '100%', backgroundColor: '#ff6a00' },
  hint: { color: '#ffffff', textAlign: 'center', marginTop: 10, fontSize: 16, fontWeight: '600' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,4,28,0.86)', justifyContent: 'center', padding: 24, gap: 12 },
  overlayTitle: { color: '#ffe3a8', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  overlaySub: { color: '#ffffff', fontSize: 16, textAlign: 'center', marginBottom: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, backgroundColor: '#2a1b5c', borderWidth: 2, borderColor: '#7a5cff' },
  cardArt: { width: 52, height: 52 },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  cardBody: { color: '#d9d0ff', fontSize: 14 },
  again: { alignSelf: 'center', marginTop: 8, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 24, backgroundColor: '#ff6a00' },
  againText: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
});
