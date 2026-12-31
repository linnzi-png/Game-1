import { Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { audio } from '../game/audio';
import { UI, UI_SIZE } from '../game/sprites';

/** One of Linnzi's wide buttons with a text label. Taps play the UI tap sound. */
export function ArtButton({ label, onPress, width = 200, testID }: { label: string; onPress: () => void; width?: number; testID?: string }) {
  const h = (width * UI_SIZE.button.h) / UI_SIZE.button.w;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        audio.play(['uiTap']);
        onPress();
      }}
      style={{ width, height: h, alignSelf: 'center' }}
    >
      {({ pressed }) => (
        <>
          <Image source={pressed ? UI.buttonPressed : UI.button} style={ui.fill} />
          <View style={[ui.fill, ui.center]}>
            <Text style={[ui.buttonText, { fontSize: Math.min(18, width / 11) }]} numberOfLines={1} adjustsFontSizeToFit>
              {label}
            </Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

type Rect = readonly [number, number, number, number];

/** A frame image with a fill strip clipped to `fraction`, all scaled to `width`. */
export function Meter(props: { frame: ImageSourcePropType; fill: ImageSourcePropType; size: { w: number; h: number; fill: Rect }; width: number; fraction: number; children?: React.ReactNode; testID?: string }) {
  const k = props.width / props.size.w;
  const [fx, fy, fw, fh] = props.size.fill.map((n) => n * k);
  const f = Math.max(0, Math.min(1, props.fraction));
  return (
    <View testID={props.testID} style={{ width: props.width, height: props.size.h * k }}>
      <Image source={props.frame} style={ui.fill} />
      <View style={{ position: 'absolute', left: fx, top: fy, width: fw * f, height: fh, overflow: 'hidden' }}>
        <Image source={props.fill} style={{ width: fw, height: fh }} />
      </View>
      {props.children && <View style={{ position: 'absolute', left: fx, top: 0, width: fw, height: props.size.h * k, justifyContent: 'center' }}>{props.children}</View>}
    </View>
  );
}

export function clock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const ui = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#ffe3a8', fontWeight: '800', paddingHorizontal: 18 },
  page: { flex: 1, backgroundColor: '#0b0a19' },
  title: { color: '#ffe3a8', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  body: { color: '#ffffff', fontSize: 15, textAlign: 'center' },
  dim: { color: '#b9b0d8', fontSize: 13, textAlign: 'center' },
});
