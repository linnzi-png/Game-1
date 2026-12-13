import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LEVELS } from '../../game/levels';
import { solvePath } from '../../game/solver';
import { GameScreen } from '../GameScreen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function renderGame() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <GameScreen />
    </SafeAreaProvider>,
  );
}

async function tap(n: number) {
  const lantern = screen
    .getAllByRole('button')
    .find((el) => String(el.props.accessibilityLabel ?? '').startsWith(`Lantern ${n}:`));
  if (!lantern) throw new Error(`Lantern ${n} not found`);
  await fireEvent.press(lantern);
}

it('starts on level 1 with no pours', async () => {
  await renderGame();
  expect(screen.getByText('Level 1 · 0 pours')).toBeTruthy();
  expect(screen.getByLabelText('Lantern 1: red, blue, red, blue')).toBeTruthy();
});

it('pours a flame and can undo it', async () => {
  await renderGame();
  await tap(1);
  await tap(3);
  expect(screen.getByLabelText('Lantern 3: blue')).toBeTruthy();
  expect(screen.getByText('Level 1 · 1 pour')).toBeTruthy();
  await fireEvent.press(screen.getByText('Undo'));
  expect(screen.getByLabelText('Lantern 3: empty')).toBeTruthy();
});

it('ignores an illegal pour', async () => {
  await renderGame();
  await tap(1);
  await tap(2); // blue onto red: not allowed
  expect(screen.getByText('Level 1 · 0 pours')).toBeTruthy();
});

it('shows the win message and moves to level 2', async () => {
  await renderGame();
  const path = solvePath(LEVELS[0].board)!;
  for (const [from, to] of path) {
    await tap(from + 1);
    await tap(to + 1);
  }
  expect(screen.getByText('Solved in 7 pours!')).toBeTruthy();
  await fireEvent.press(screen.getByText('Next level'));
  expect(screen.getByText('Level 2 · 0 pours')).toBeTruthy();
});
