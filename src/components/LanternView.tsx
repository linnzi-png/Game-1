import { Image, Pressable, StyleSheet, View } from 'react-native';
import { CAPACITY, type Lantern } from '../game/engine';
import { FLAME_SPRITES } from '../game/sprites';

type Props = {
  lantern: Lantern;
  selected: boolean;
  done: boolean;
  onPress: () => void;
  label: string;
};

export const FLAME_SIZE = 52;

/**
 * The lantern itself is drawn in code: there is no lantern in the character board yet.
 * Swap this for real lantern art once it is drawn.
 */
export function LanternView({ lantern, selected, done, onPress, label }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.lantern, selected && styles.selected, done && styles.done]}
    >
      <View style={styles.cap} />
      <View style={styles.glass}>
        {lantern.map((flame, i) => (
          <Image
            key={i}
            source={FLAME_SPRITES[flame]}
            style={[styles.flame, selected && i === lantern.length - 1 && styles.lifted]}
            resizeMode="contain"
          />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lantern: { alignItems: 'center', margin: 6 },
  cap: {
    width: 44,
    height: 10,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: '#3a2350',
    borderWidth: 2,
    borderColor: '#f2c9a5',
  },
  glass: {
    width: FLAME_SIZE + 14,
    height: FLAME_SIZE * CAPACITY + 16,
    paddingBottom: 6,
    borderWidth: 3,
    borderColor: '#f2c9a5',
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: 'rgba(255,240,230,0.12)',
    flexDirection: 'column-reverse',
    alignItems: 'center',
  },
  flame: { width: FLAME_SIZE, height: FLAME_SIZE },
  lifted: { transform: [{ translateY: -14 }] },
  selected: { transform: [{ translateY: -10 }] },
  done: { opacity: 0.9 },
});
