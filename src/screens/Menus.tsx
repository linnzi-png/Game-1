import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACHIEVEMENTS, type Profile, type Settings } from '../game/progress';
import { audio } from '../game/audio';
import { BRAND, TD } from '../game/sprites';
import { levelOpen, LEVELS } from '../game/td/levels';
import { Stars } from './TdScreen';
import { ArtButton, clock, ui } from './ui';

/** Linnzi's title and loading art are wide; they are shown whole across the screen's width, never cropped. */
const BRAND_ASPECT = 720 / 1280;

/** Shown while the saved profile loads. */
export function LoadingScreen() {
  const { width } = useWindowDimensions();
  return (
    <View testID="loading" style={[ui.page, ui.center]}>
      <Image source={BRAND.loading} style={{ width, height: width * BRAND_ASPECT }} accessibilityLabel="Last Lantern" />
    </View>
  );
}

/** The saved progress could not be read. Nothing is replaced until the player chooses to start fresh. */
export function LoadErrorScreen({ message, onStartFresh }: { message: string; onStartFresh: () => void }) {
  return (
    <View testID="load-error" style={[ui.page, ui.center, { padding: 24, gap: 16 }]}>
      <Text style={ui.title}>Saved progress could not be read</Text>
      <Text style={ui.dim}>{message}</Text>
      <ArtButton label="Start fresh" onPress={onStartFresh} width={220} />
    </View>
  );
}

export function TitleScreen(p: { onPlay: () => void; onAchievements: () => void; onSettings: () => void; onStats: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bw = Math.min(260, width * 0.7);
  return (
    <View testID="title" style={[ui.page, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, justifyContent: 'center', gap: 12 }]}>
      <Image source={BRAND.title} style={{ width, height: width * BRAND_ASPECT, marginBottom: 20 }} accessibilityLabel="Last Lantern" />
      <ArtButton label="Play" onPress={p.onPlay} width={bw} />
      <ArtButton label="Achievements" onPress={p.onAchievements} width={bw} />
      <ArtButton label="Settings" onPress={p.onSettings} width={bw} />
      <ArtButton label="Lifetime Statistics" onPress={p.onStats} width={bw} />
    </View>
  );
}

function Page({ title, onBack, children, testID }: { title: string; onBack: () => void; children: React.ReactNode; testID: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={[ui.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <Text style={ui.title}>{title}</Text>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>{children}</ScrollView>
      <ArtButton label="Back" onPress={onBack} width={180} />
    </View>
  );
}

/** The four levels, each with its marker and best stars. A level opens once the one before it is beaten. */
export function LevelsScreen({ stars, onPick, onBack }: { stars: Record<string, number>; onPick: (index: number) => void; onBack: () => void }) {
  return (
    <Page testID="levels" title="Choose a level" onBack={onBack}>
      {LEVELS.map((l, i) => {
        const open = levelOpen(i, stars);
        const best = stars[l.id] ?? 0;
        return (
          <Pressable
            key={l.id}
            accessibilityRole="button"
            accessibilityLabel={open ? `${l.name}, ${best} of 3 stars` : `${l.name}, locked`}
            accessibilityState={{ disabled: !open }}
            disabled={!open}
            onPress={() => {
              audio.play(['uiTap']);
              onPick(i);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}
          >
            <Image source={!open ? TD.marker.locked : best > 0 ? TD.marker.completed : TD.marker.unlocked} style={{ width: 96, height: 96 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[ui.body, { textAlign: 'left', fontSize: 19, fontWeight: '800', color: open ? '#ffe3a8' : '#8a82a8' }]}>{l.name}</Text>
              {open ? <Stars count={best} size={30} /> : <Text style={[ui.dim, { textAlign: 'left' }]}>Beat {LEVELS[i - 1].name} to open</Text>}
            </View>
          </Pressable>
        );
      })}
    </Page>
  );
}

export function AchievementsScreen({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const { width } = useWindowDimensions();
  const size = Math.min(110, (width - 80) / 2);
  const got = ACHIEVEMENTS.filter((a) => profile.unlocked[a.id] !== undefined).length;
  return (
    <Page testID="achievements" title="Achievements" onBack={onBack}>
      <Text style={ui.dim}>
        {got} of {ACHIEVEMENTS.length} unlocked
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 }}>
        {ACHIEVEMENTS.map((a) => {
          const at = profile.unlocked[a.id];
          return (
            <View key={a.id} testID={`badge-${a.id}${at === undefined ? '-locked' : ''}`} style={{ width: size + 24, alignItems: 'center', gap: 4 }}>
              <Image source={BRAND.achievements[a.id]} style={{ width: size, height: size, opacity: at === undefined ? 0.25 : 1 }} />
              <Text style={[ui.body, { fontWeight: '800', color: at === undefined ? '#8a82a8' : a.glow }]}>{a.title}</Text>
              <Text style={ui.dim}>{a.text}</Text>
              {at !== undefined && <Text style={[ui.dim, { fontSize: 11 }]}>Unlocked {new Date(at).toLocaleDateString()}</Text>}
            </View>
          );
        })}
      </View>
    </Page>
  );
}

export function SettingsScreen({ settings, onChange, onReset, onBack }: { settings: Settings; onChange: (s: Settings) => void; onReset: () => void; onBack: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Page testID="settings" title="Settings" onBack={onBack}>
      <ArtButton testID="toggle-music" label={`Music: ${settings.music ? 'On' : 'Off'}`} onPress={() => onChange({ ...settings, music: !settings.music })} width={240} />
      <ArtButton testID="toggle-sfx" label={`Sound effects: ${settings.sfx ? 'On' : 'Off'}`} onPress={() => onChange({ ...settings, sfx: !settings.sfx })} width={240} />
      {confirming ? (
        <View testID="reset-confirm" style={{ gap: 10, marginTop: 12 }}>
          <Text style={ui.body}>Erase every achievement and statistic? This cannot be undone.</Text>
          <ArtButton
            label="Yes, reset"
            onPress={() => {
              setConfirming(false);
              onReset();
            }}
            width={200}
          />
          <ArtButton label="Cancel" onPress={() => setConfirming(false)} width={200} />
        </View>
      ) : (
        <ArtButton label="Reset progress" onPress={() => setConfirming(true)} width={240} />
      )}
    </Page>
  );
}

export function StatsScreen({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const st = profile.stats;
  const rows: [string, string][] = [
    ['Runs played', String(st.runs)],
    ['Dawns reached', String(st.dawns)],
    ['Best survival time', clock(st.bestTime)],
    ['Total time survived', clock(st.totalTime)],
    ['Shadows defeated', String(st.kills)],
    ['Embers collected', String(st.embers)],
    ['Hollow Owls beaten', String(st.owlsBeaten)],
    ['Long Nights beaten', String(st.longNightsBeaten)],
    ['Chests opened', String(st.chestsOpened)],
  ];
  return (
    <Page testID="stats" title="Lifetime Statistics" onBack={onBack}>
      {rows.map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: 'rgba(255,227,168,0.15)', paddingVertical: 8 }}>
          <Text style={[ui.body, { textAlign: 'left' }]}>{k}</Text>
          <Text testID={`stat-${k}`} style={[ui.body, { color: '#ffe3a8', fontWeight: '800' }]}>
            {v}
          </Text>
        </View>
      ))}
    </Page>
  );
}
