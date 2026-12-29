import { Image, View } from 'react-native';
import type { Pose } from '../game/clips';

/**
 * Draws one frame of a sprite-sheet clip. The resting pose is fitted inside `size` points and centred on (x, y),
 * so every clip of a character lines up with the others. The whole sheet stays loaded and only slides, which
 * avoids the flicker of swapping images every frame.
 */
// Only set when mirrored: React Native rejects a transform that is undefined.
const MIRROR = { transform: [{ scaleX: -1 }] };

export function Sprite({
  pose,
  x,
  y,
  size,
  opacity = 1,
  flip = false,
  testID,
}: {
  pose: Pose;
  x: number;
  y: number;
  size: number;
  opacity?: number;
  /** Mirror left to right (the resting pose stays centred on x). */
  flip?: boolean;
  testID?: string;
}) {
  const { rig, clip, frame } = pose;
  const k = size / Math.max(rig.rw, rig.rh);
  const w = rig.w * k;
  const h = rig.h * k;
  const left = x - (flip ? rig.w - rig.rx : rig.rx) * k;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[{ position: 'absolute', left, top: y - rig.ry * k, width: w, height: h, overflow: 'hidden', opacity }, flip && MIRROR]}
    >
      <Image source={clip.sheet} style={{ position: 'absolute', left: -frame * w, top: 0, width: w * clip.ms.length, height: h }} />
    </View>
  );
}
