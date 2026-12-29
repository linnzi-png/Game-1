// Native modules that have no JavaScript stand-in under Jest.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-audio', () => {
  const players = [];
  const createAudioPlayer = jest.fn((source) => {
    const p = { source, volume: 1, loop: false, play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(() => Promise.resolve()), remove: jest.fn() };
    players.push(p);
    return p;
  });
  return { createAudioPlayer, setAudioModeAsync: jest.fn(() => Promise.resolve()), __players: players };
});
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const insets = { top: 47, left: 0, right: 0, bottom: 34 };
  // The app reads the window's metrics at start-up, which Jest does not have.
  return { ...actual, initialWindowMetrics: { frame, insets } };
});
