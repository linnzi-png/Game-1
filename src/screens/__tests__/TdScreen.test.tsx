import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LEVELS } from '../../game/td/levels';
import { build, newLevel, type TdState } from '../../game/td/td';
import { TdScreen } from '../TdScreen';

// The game loop runs on animation frames; fake timers keep it from racing the test. Advance them to play.
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function open(s: TdState = newLevel(LEVELS[0]), props: Partial<React.ComponentProps<typeof TdScreen>> = {}) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <TdScreen level={s.level} steamUnlocked={s.steamUnlocked} initial={s} onLevels={() => {}} {...props} />
    </SafeAreaProvider>,
  );
  return s;
}

it('builds a tower from the menu on a tapped spot and takes the embers', async () => {
  const s = await open();
  expect(screen.queryByLabelText('Build Red Flame, 50 embers')).toBeNull();
  await fireEvent.press(screen.getByTestId('spot-0'));
  await fireEvent.press(screen.getByLabelText('Build Red Flame, 50 embers'));
  expect(s.towers).toMatchObject([{ kind: 'red', spot: 0, level: 1 }]);
  expect(screen.getByTestId('embers').props.children).toBe(70);
  expect(screen.getByTestId('tower-red-1')).toBeTruthy();
  expect(screen.queryByLabelText('Build Red Flame, 50 embers')).toBeNull();
});

it('keeps Steam Fusion locked until Frozen Hollow is beaten', async () => {
  const s = await open();
  s.embers = 500;
  await fireEvent.press(screen.getByTestId('spot-0'));
  await fireEvent.press(screen.getByLabelText('Steam Fusion: beat Frozen Hollow to unlock'));
  expect(s.towers).toEqual([]);
});

it('upgrades and sells the tapped tower, showing its range', async () => {
  const s = newLevel(LEVELS[0]);
  build(s, 2, 'blue');
  await open(s);
  await fireEvent.press(screen.getByTestId('spot-2'));
  expect(screen.getByTestId('range')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Upgrade, 40 embers'));
  expect(s.towers[0].level).toBe(2);
  expect(s.embers).toBe(30);
  await fireEvent.press(screen.getByLabelText('Sell for 54 embers'));
  expect(s.towers).toEqual([]);
  expect(s.embers).toBe(84);
  expect(screen.queryByTestId('range')).toBeNull();
});

it('starts a wave once, and enemies walk in', async () => {
  const s = await open();
  expect(screen.getByTestId('incoming')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Start wave'));
  expect(s.phase).toBe('wave');
  await act(async () => jest.advanceTimersByTime(1500));
  expect(screen.getAllByTestId('enemy-wisp').length).toBeGreaterThan(0);
  expect(screen.queryByTestId('incoming')).toBeNull();
});

it('runs twice as fast at double speed', async () => {
  const s = await open();
  await act(async () => jest.advanceTimersByTime(1000));
  const normal = s.time;
  await fireEvent.press(screen.getByLabelText('Speed: normal'));
  await act(async () => jest.advanceTimersByTime(1000));
  expect((s.time - normal) / normal).toBeCloseTo(2, 0);
});

it('stops while paused', async () => {
  const s = await open();
  await fireEvent.press(screen.getByLabelText('Pause'));
  const at = s.time;
  await act(async () => jest.advanceTimersByTime(1000));
  expect(s.time).toBe(at);
});

it('fires the Lantern Pulse from Fuzzy Sprite and counts down to the next', async () => {
  const s = await open();
  await fireEvent.press(screen.getByLabelText('Fuzzy Sprite: Lantern Pulse'));
  expect(s.pulseAt).toBe(s.time);
  expect(screen.getByLabelText('Lantern Pulse ready in 25 seconds')).toBeTruthy();
});

it('shows the stars and reports them once when the level is won', async () => {
  const s = newLevel(LEVELS[0]);
  s.phase = 'won';
  s.light = 60;
  const onFinish = jest.fn();
  await open(s, { onFinish, onNext: () => {} });
  await act(async () => jest.advanceTimersByTime(500));
  expect(screen.getByLabelText('2 of 3 stars')).toBeTruthy();
  expect(screen.getByLabelText('Next level')).toBeTruthy();
  expect(onFinish.mock.calls).toEqual([[2]]);
});

it('offers another try when the lantern goes out', async () => {
  const s = newLevel(LEVELS[0]);
  s.phase = 'lost';
  s.light = 0;
  await open(s);
  expect(screen.getByText('The lantern went out')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Try again'));
  expect(screen.queryByText('The lantern went out')).toBeNull();
  expect(screen.getByTestId('embers').props.children).toBe(LEVELS[0].startEmbers);
});
