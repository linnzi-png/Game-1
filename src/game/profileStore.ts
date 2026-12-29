// Keeps the player's profile on the device with AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newProfile, parseProfile, type Profile } from './progress';

const KEY = 'lastLantern.profile.v1';

/** The saved profile, or a fresh one on first launch. A save that cannot be read throws. */
export async function loadProfile(): Promise<Profile> {
  const json = await AsyncStorage.getItem(KEY);
  return json === null ? newProfile() : parseProfile(json);
}

export async function saveProfile(p: Profile): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(p));
}
