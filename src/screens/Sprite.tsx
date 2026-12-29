import { Image, View } from 'react-native';
import type { Pose } from '../game/clips';

/**
 * Draws one frame of a sprite-sheet clip. The resting pose is fitted inside `size` points and centred on (x, y),
 * so every clip of a character lines up with the others. The whole sheet stays loaded and only slides, which
 * avoids the flicker of swapping images every frame.
 */
export function Sprite({ pose, x, y, size, opacity = 1, testID }: { pose: Pose; x: number; y: number; size: number; opacity?: number; testID?: string }) {
  const { rig, clip, frame } = pose;
  const k = size / Math.max(rig.rw, rig.rh);
  const w = rig.w * k;
  const h = rig.h * k;
  return (
    <View testID={testID} pointerEvents="none" style={{ position: 'absolute', left: x - rig.rx * k, top: y - rig.ry * k, width: w, height: h, overflow: 'hidden', opacity }}>
      <Image source={clip.sheet} style={{ position: 'absolute', left: -frame * w, top: 0, width: w * clip.ms.length, height: h }} />
    </View>
  );
}
