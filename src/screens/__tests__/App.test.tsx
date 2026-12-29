import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../../App';
import { newProfile } from '../../game/progress';

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('opens on the title screen with the four menu buttons', async () => {
  await render(<App />);
  expect(await screen.findByTestId('title')).toBeTruthy();
  for (const label of ['Play', 'Achievements', 'Settings', 'Lifetime Statistics']) expect(screen.getByLabelText(label)).toBeTruthy();
});

it('shows saved achievements in the gallery', async () => {
  const p = newProfile();
  p.unlocked.firstLight = Date.UTC(2026, 11, 29);
  await AsyncStorage.setItem('lastLantern.profile.v1', JSON.stringify(p));
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Achievements'));
  expect(screen.getByText('1 of 6 unlocked')).toBeTruthy();
  expect(screen.getByTestId('badge-firstLight')).toBeTruthy();
  expect(screen.getByTestId('badge-emberMaster-locked')).toBeTruthy();
});

it('resets progress only after confirming', async () => {
  const p = newProfile();
  p.stats.runs = 7;
  await AsyncStorage.setItem('lastLantern.profile.v1', JSON.stringify(p));
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Reset progress'));
  await fireEvent.press(screen.getByLabelText('Yes, reset'));
  await fireEvent.press(screen.getByLabelText('Back'));
  await fireEvent.press(screen.getByLabelText('Lifetime Statistics'));
  expect(screen.getByTestId('stat-Runs played').props.children).toBe('0');
});

it('says so when the saved progress cannot be read', async () => {
  await AsyncStorage.setItem('lastLantern.profile.v1', '{"broken":true}');
  await render(<App />);
  expect(await screen.findByTestId('load-error')).toBeTruthy();
});
