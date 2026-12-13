import { moodFor } from '../mood';

it.each([
  ['start', 'neutral'],
  ['pour', 'happy'],
  ['lanternDone', 'excited'],
  ['badTap', 'worried'],
  ['undo', 'sad'],
  ['stuck', 'sad'],
  ['win', 'inlove'],
] as const)('%s makes the flames %s', (event, mood) => {
  expect(moodFor(event)).toBe(mood);
});
