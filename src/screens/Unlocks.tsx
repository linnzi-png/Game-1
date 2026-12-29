import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Image, Text, View } from 'react-native';
import { audio } from '../game/audio';
import { ACHIEVEMENTS, type AchievementId } from '../game/progress';
import { BRAND, WORLD_ART } from '../game/sprites';
import { ui } from './ui';

/** Seconds between one unlock and the next on the results screen. */
export const UNLOCK_STAGGER = 0.9;

/**
 * Newly unlocked achievements on the results screen. Each emblem pops in on its own beat with its own sound,
 * over a glow in its own colour that swells and settles.
 */
export const Unlocks = memo(function Unlocks({ ids, size }: { ids: readonly AchievementId[]; size: number }) {
  return (
    <View testID="unlocks" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
      {ids.map((id, n) => (
        <Unlock key={id} id={id} delay={n * UNLOCK_STAGGER} size={size} />
      ))}
    </View>
  );
});

function Unlock({ id, delay, size }: { id: AchievementId; delay: number; size: number }) {
  const a = ACHIEVEMENTS.find((x) => x.id === id)!;
  const pop = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const swell = useRef(Animated.add(0.6, Animated.multiply(glow, 0.5))).current;
  useEffect(() => {
    const timer = setTimeout(() => audio.play([a.sound]), delay * 1000);
    const anim = Animated.sequence([
      Animated.delay(delay * 1000),
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(glow, { toValue: 0.55, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      ]),
    ]);
    anim.start();
    return () => {
      clearTimeout(timer);
      anim.stop();
    };
  }, [a.sound, delay, glow, pop]);
  const g = size * 1.9;
  return (
    <View testID={`unlock-${id}`} accessibilityLabel={`Achievement unlocked: ${a.title}`} style={{ width: size * 1.5, alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        <Animated.Image
          source={WORLD_ART.lightPool}
          tintColor={a.glow}
          style={{ position: 'absolute', width: g, height: g, left: (size - g) / 2, top: (size - g) / 2, opacity: glow, transform: [{ scale: swell }] }}
        />
        <Animated.View style={{ width: size, height: size, opacity: pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), transform: [{ scale: pop }] }}>
          <Image source={BRAND.achievements[id]} style={{ width: size, height: size }} />
        </Animated.View>
      </View>
      <Text style={[ui.body, { fontSize: 12, fontWeight: '800', color: a.glow }]} numberOfLines={2}>
        {a.title}
      </Text>
    </View>
  );
}
