import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { fuzzyPose } from '../../game/clips';
import { newRun } from '../../game/sim';
import { Sprite } from '../Sprite';

const styleOf = async (flip: boolean) => {
  const pose = fuzzyPose(newRun(1), false, 0);
  await render(<Sprite testID="s" pose={pose} x={50} y={50} size={64} flip={flip} />);
  return StyleSheet.flatten(screen.getByTestId('s').props.style);
};

test('an unmirrored sprite sets no transform (React Native crashes on an undefined one)', async () => {
  expect('transform' in (await styleOf(false))).toBe(false);
});

test('a mirrored sprite flips left to right', async () => {
  expect((await styleOf(true)).transform).toEqual([{ scaleX: -1 }]);
});
