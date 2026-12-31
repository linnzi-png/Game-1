import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { audio } from './src/game/audio';
import { loadProfile, saveProfile } from './src/game/profileStore';
import { newProfile, recordStars, type Profile, type Settings } from './src/game/progress';
import { LEVELS } from './src/game/td/levels';
import { steamUnlocked } from './src/game/td/td';
import { AchievementsScreen, LevelsScreen, LoadErrorScreen, LoadingScreen, SettingsScreen, StatsScreen, TitleScreen } from './src/screens/Menus';
import { TdScreen } from './src/screens/TdScreen';

type Screen = 'title' | 'levels' | 'play' | 'achievements' | 'settings' | 'stats';

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>('title');
  const [level, setLevel] = useState(0);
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

  const finish = useCallback((stars: number) => update(recordStars(latest.current!, LEVELS[level].id, stars)), [update, level]);

  const changeSettings = useCallback(
    (settings: Settings) => {
      audio.setEnabled(settings);
      update({ ...latest.current!, settings });
    },
    [update],
  );

  // Woodland ambience plays on the menus; a level picks its own music.
  useEffect(() => {
    if (profile && screen !== 'play') audio.music('woodland');
  }, [profile, screen]);

  let body;
  if (loadError)
    body = <LoadErrorScreen message={loadError} onStartFresh={() => {
      setLoadError(null);
      update(newProfile());
    }} />;
  else if (!profile) body = <LoadingScreen />;
  else if (screen === 'levels')
    body = (
      <LevelsScreen
        stars={profile.stars}
        onPick={(i) => {
          setLevel(i);
          setScreen('play');
        }}
        onBack={() => setScreen('title')}
      />
    );
  else if (screen === 'play')
    body = (
      <TdScreen
        key={level}
        level={LEVELS[level]}
        steamUnlocked={steamUnlocked(profile.stars)}
        onFinish={finish}
        onLevels={() => setScreen('levels')}
        onNext={level < LEVELS.length - 1 ? () => setLevel(level + 1) : undefined}
        settings={profile.settings}
        onSettings={changeSettings}
      />
    );
  else if (screen === 'achievements') body = <AchievementsScreen profile={profile} onBack={() => setScreen('title')} />;
  else if (screen === 'settings')
    body = <SettingsScreen settings={profile.settings} onChange={changeSettings} onReset={() => update({ ...newProfile(), settings: profile.settings })} onBack={() => setScreen('title')} />;
  else if (screen === 'stats') body = <StatsScreen profile={profile} onBack={() => setScreen('title')} />;
  else body = <TitleScreen onPlay={() => setScreen('levels')} onAchievements={() => setScreen('achievements')} onSettings={() => setScreen('settings')} onStats={() => setScreen('stats')} />;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {body}
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
