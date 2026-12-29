import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { makeEnemy, newRun } from '../../game/sim';
import { RunScreen } from '../RunScreen';

// The game loop runs on animation frames; fake timers keep it from racing the test. Advance them to play the game.
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function renderRun(run = newRun(1)) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RunScreen initialRun={run} />
    </SafeAreaProvider>,
  );
  return run;
}

it('starts a run with the dawn timer and the first hint', async () => {
  await renderRun();
  expect(screen.getByText('10:00 until dawn')).toBeTruthy();
  expect(screen.getByText('Drag anywhere to move the lantern')).toBeTruthy();
  expect(screen.getByLabelText('Fuzzy Sprite: swap flames')).toBeTruthy();
});

it('shows the level-up cards and resumes after a pick', async () => {
  const run = newRun(1);
  run.status = 'choosing';
  run.choices = ['blueFlame', 'emberMagnet'];
  await renderRun(run);
  expect(screen.getByText('Level up!')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Blue Flame'));
  expect(run.flames).toEqual(['red', 'blue']);
  expect(screen.queryByText('Level up!')).toBeNull();
});

it('shows the lose screen and starts a fresh run on Play again', async () => {
  const run = newRun(1);
  run.status = 'lost';
  run.time = 65;
  run.kills = 12;
  await renderRun(run);
  expect(screen.getByText('The lantern went out')).toBeTruthy();
  expect(screen.getByText('Survived 1:05 · 12 shadows · level 1')).toBeTruthy();
  await fireEvent.press(screen.getByText('Play again'));
  expect(screen.queryByText('The lantern went out')).toBeNull();
  expect(screen.getByText('10:00 until dawn')).toBeTruthy();
});

it('shows the boss name and health bar while a boss is out', async () => {
  const run = newRun(1);
  run.status = 'choosing'; // paused, so nothing moves
  run.choices = ['blueFlame'];
  run.enemies.push(makeEnemy(run, 'owl', 200, 0));
  await renderRun(run);
  expect(screen.getByText('Hollow Owl')).toBeTruthy();
  expect(screen.getByTestId('enemy-owl')).toBeTruthy();
});

it('draws ice over a frozen shadow', async () => {
  const run = newRun(1);
  run.status = 'choosing';
  run.choices = ['blueFlame'];
  const e = makeEnemy(run, 'moth', 200, 0);
  e.frozen = 1;
  run.enemies.push(e);
  await renderRun(run);
  expect(screen.getByTestId('enemy-moth')).toBeTruthy();
  expect(screen.getByTestId('frozen')).toBeTruthy();
  expect(screen.queryByText('Hollow Owl')).toBeNull();
});

it('shows light as numbers and the ember count', async () => {
  const run = newRun(1);
  run.status = 'choosing';
  run.choices = ['blueFlame'];
  run.lantern.light = 48;
  run.embersCollected = 248;
  await renderRun(run);
  expect(screen.getByText('48 / 100')).toBeTruthy();
  expect(screen.getByTestId('ember-count').props.children).toBe(248);
});

it('shows the short card line, with the full text as the hint', async () => {
  const run = newRun(1);
  run.status = 'choosing';
  run.choices = ['combo', 'revive'];
  await renderRun(run);
  expect(screen.getByText('Fire + ice = steam')).toBeTruthy();
  expect(screen.getByLabelText('Revive').props.accessibilityHint).toMatch(/relights at half light/);
});

it('pauses the run and resumes it', async () => {
  const run = await renderRun();
  await fireEvent.press(screen.getByLabelText('Pause'));
  expect(screen.getByText('Paused')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Resume'));
  expect(screen.queryByText('Paused')).toBeNull();
  expect(run.status).toBe('playing');
});

it('shows the warning banner during the owl arrival', async () => {
  const run = newRun(1);
  run.time = 240.5;
  run.spawnTimer = 1e9;
  await renderRun(run);
  expect(screen.getByText('The Hollow Owl is coming!')).toBeTruthy();
});

it('shows a reward banner just after Revive', async () => {
  const run = newRun(1);
  run.time = 30;
  run.revived = true;
  run.revivedAt = 29;
  await renderRun(run);
  expect(screen.getByText('Revive! The lantern relit.')).toBeTruthy();
});

it('draws the lantern light pool and forest scenery around the lantern', async () => {
  await renderRun();
  expect(screen.getByTestId('light-pool')).toBeTruthy();
  expect(screen.queryAllByTestId(/^prop-/).length).toBeGreaterThan(0);
});

it('shows the new biome on a milestone banner, and lights powers as they are earned', async () => {
  const run = newRun(1);
  run.spawnTimer = 1e9;
  run.time = 151;
  await renderRun(run);
  expect(screen.getByText('Frozen Hollow: Ice is stronger here')).toBeTruthy();
  expect(screen.getByLabelText('Fire power')).toBeTruthy();
  expect(screen.getByLabelText('Ice power, not yet')).toBeTruthy();
  expect(screen.getByLabelText('Combo power, not yet')).toBeTruthy();
});

it('draws a chest with its rarity, a portal, and the chest reward banner', async () => {
  const run = newRun(1);
  run.spawnTimer = 1e9;
  run.time = 30;
  run.chests.push({ id: 900, x: 150, y: 0, rarity: 'epic', openedAt: -1 });
  run.portals.push({ id: 901, x: -150, y: 0, age: 0.5, spawns: [], done: false });
  run.lastReward = { text: 'Fire Power +1', rarity: 'epic', at: 29.5 };
  await renderRun(run);
  expect(screen.getByLabelText('Epic chest')).toBeTruthy();
  expect(screen.getByTestId('portal')).toBeTruthy();
  expect(screen.getByText('Epic chest: Fire Power +1')).toBeTruthy();
});

it('shows new achievements on the results and draws the new effects', async () => {
  const run = newRun(1);
  run.status = 'won';
  run.time = 600;
  const onFinish = jest.fn(() => ['firstLight' as const]);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RunScreen initialRun={run} onFinish={onFinish} onHome={() => {}} />
    </SafeAreaProvider>,
  );
  expect(onFinish).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('unlock-firstLight')).toBeTruthy();
  expect(screen.getByText('Title screen')).toBeTruthy();
});

it('draws rarity chests, essences, the shield and the owl warning', async () => {
  const run = newRun(1);
  run.spawnTimer = 1e9;
  run.cards.shield = 1;
  run.shieldReadyAt = 0;
  run.chests.push({ id: 900, x: run.lantern.x + 150, y: run.lantern.y, rarity: 'epic', openedAt: -1 });
  run.essences.push({ id: 901, x: run.lantern.x + 120, y: run.lantern.y + 80 });
  const owl = makeEnemy(run, 'owl', run.lantern.x + 200, run.lantern.y);
  owl.mode = 'telegraph';
  owl.actAt = 0;
  owl.age = 5;
  run.enemies.push(owl);
  await renderRun(run);
  expect(screen.getByTestId('chest-epic')).toBeTruthy();
  expect(screen.getByTestId('light-essence')).toBeTruthy();
  expect(screen.getByTestId('shield')).toBeTruthy();
  expect(screen.getByTestId('owl-warning')).toBeTruthy();
  expect(screen.getByTestId('flame-red')).toBeTruthy();
});

it('turns music off from the pause menu', async () => {
  const onSettings = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RunScreen initialRun={newRun(1)} settings={{ music: true, sfx: true }} onSettings={onSettings} />
    </SafeAreaProvider>,
  );
  await fireEvent.press(screen.getByLabelText('Pause'));
  await fireEvent.press(screen.getByLabelText('Music: On'));
  expect(onSettings).toHaveBeenCalledWith({ music: false, sfx: true });
});
