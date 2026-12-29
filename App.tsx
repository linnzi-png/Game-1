import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { audio } from './src/game/audio';
import { loadProfile, saveProfile } from './src/game/profileStore';
import { newProfile, recordRun, type Profile, type Settings } from './src/game/progress';
import type { RunState } from './src/game/sim';
import { AchievementsScreen, LoadErrorScreen, LoadingScreen, SettingsScreen, StatsScreen, TitleScreen } from './src/screens/Menus';
import { RunScreen } from './src/screens/RunScreen';

type Screen = 'title' | 'run' | 'achievements' | 'settings' | 'stats';

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>('title');
  const [loadError, setLoadError] = useState<string | null>(null);
  const latest = useRef<Profile | null>(null);

  useEffect(() => {
    loadProfile().then((p) => {
      latest.current = p;
      audio.setEnabled(p.settings);
      setProfile(p);
    }, (e: unknown) => setLoadError(e instanceof Error ? e.message : String(e)));
  }, []);

  const update = useCallback((p: Profile) => {
    latest.current = p;
    setProfile(p);
    void saveProfile(p);
  }, []);

  const finish = useCallback(
    (run: RunState) => {
      const { profile: next, unlocked } = recordRun(latest.current!, run, Date.now());
      update(next);
      return unlocked;
    },
    [update],
  );

  const changeSettings = useCallback(
    (settings: Settings) => {
      audio.setEnabled(settings);
      update({ ...latest.current!, settings });
    },
    [update],
  );

  // Woodland ambience plays on the menus; the run picks its own music.
  useEffect(() => {
    if (profile && screen !== 'run') audio.music('woodland');
  }, [profile, screen]);

  let body;
  if (loadError)
    body = <LoadErrorScreen message={loadError} onStartFresh={() => {
      setLoadError(null);
      update(newProfile());
    }} />;
  else if (!profile) body = <LoadingScreen />;
  else if (screen === 'run') body = <RunScreen onFinish={finish} onHome={() => setScreen('title')} settings={profile.settings} onSettings={changeSettings} />;
  else if (screen === 'achievements') body = <AchievementsScreen profile={profile} onBack={() => setScreen('title')} />;
  else if (screen === 'settings')
    body = <SettingsScreen settings={profile.settings} onChange={changeSettings} onReset={() => update({ ...newProfile(), settings: profile.settings })} onBack={() => setScreen('title')} />;
  else if (screen === 'stats') body = <StatsScreen profile={profile} onBack={() => setScreen('title')} />;
  else body = <TitleScreen onPlay={() => setScreen('run')} onAchievements={() => setScreen('achievements')} onSettings={() => setScreen('settings')} onStats={() => setScreen('stats')} />;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {body}
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
