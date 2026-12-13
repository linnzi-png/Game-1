import { useMemo, useState } from 'react';
import { Image, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanternView } from '../components/LanternView';
import { type Board, canPour, hasMoves, isLanternDone, isSolved, pour } from '../game/engine';
import { LEVELS } from '../game/levels';
import { type GameEvent, moodFor } from '../game/mood';
import { BANNER, BLUE_FLAME, FUZZY_SPRITE, RED_FLAME } from '../game/sprites';

export function GameScreen() {
  const insets = useSafeAreaInsets();
  const [levelIndex, setLevelIndex] = useState(0);
  const level = LEVELS[levelIndex];
  const [history, setHistory] = useState<Board[]>([level.board]);
  const [selected, setSelected] = useState<number | null>(null);
  const [event, setEvent] = useState<GameEvent>('start');

  const board = history[history.length - 1];
  const solved = isSolved(board);
  const stuck = !solved && !hasMoves(board);
  const mood = moodFor(solved ? 'win' : stuck ? 'stuck' : event);
  const moves = history.length - 1;

  const doneCount = useMemo(() => board.filter((l) => isLanternDone(l)).length, [board]);

  function startLevel(index: number) {
    setLevelIndex(index);
    setHistory([LEVELS[index].board]);
    setSelected(null);
    setEvent('start');
  }

  function tapLantern(i: number) {
    if (solved) return;
    if (selected === null) {
      if (board[i].length === 0 || isLanternDone(board[i])) {
        setEvent('badTap');
        return;
      }
      setSelected(i);
      return;
    }
    if (selected === i) {
      setSelected(null);
      return;
    }
    if (!canPour(board, selected, i)) {
      setEvent('badTap');
      setSelected(board[i].length > 0 && !isLanternDone(board[i]) ? i : null);
      return;
    }
    const next = pour(board, selected, i);
    const finishedOne = next.filter((l) => isLanternDone(l)).length > doneCount;
    setHistory([...history, next]);
    setSelected(null);
    setEvent(finishedOne ? 'lanternDone' : 'pour');
  }

  function undo() {
    if (history.length <= 1) return;
    setHistory(history.slice(0, -1));
    setSelected(null);
    setEvent('undo');
  }

  const isLast = levelIndex === LEVELS.length - 1;

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <ImageBackground source={BANNER} style={[styles.banner, { paddingTop: insets.top }]} resizeMode="cover">
        <View style={styles.bannerShade}>
          <Text style={styles.title}>Ember Sort</Text>
          <Text style={styles.subtitle}>
            Level {level.id} · {moves} {moves === 1 ? 'pour' : 'pours'}
          </Text>
        </View>
      </ImageBackground>

      <View style={styles.cast}>
        <Image source={RED_FLAME[mood]} style={styles.castMember} resizeMode="contain" />
        <Image source={BLUE_FLAME[mood]} style={styles.castMember} resizeMode="contain" />
      </View>

      <View style={styles.board}>
        {board.map((lantern, i) => (
          <LanternView
            key={i}
            lantern={lantern}
            selected={selected === i}
            done={isLanternDone(lantern)}
            onPress={() => tapLantern(i)}
            label={`Lantern ${i + 1}: ${lantern.length ? lantern.join(', ') : 'empty'}`}
          />
        ))}
      </View>

      {solved || stuck ? (
        <View style={styles.banner2}>
          <Image source={FUZZY_SPRITE[solved ? 'excited' : 'worried']} style={styles.helper} resizeMode="contain" />
          <Text style={styles.message}>{solved ? `Solved in ${moves} pours!` : 'No moves left.'}</Text>
          <Pressable
            style={styles.button}
            onPress={() => startLevel(solved && !isLast ? levelIndex + 1 : levelIndex)}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{solved ? (isLast ? 'Play again' : 'Next level') : 'Try again'}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.toolbar}>
          <Pressable style={[styles.tool, moves === 0 && styles.disabled]} onPress={undo} disabled={moves === 0}>
            <Image source={FUZZY_SPRITE.neutral} style={styles.toolIcon} resizeMode="contain" />
            <Text style={styles.toolText}>Undo</Text>
          </Pressable>
          <Pressable style={styles.tool} onPress={() => startLevel(levelIndex)}>
            <Image source={FUZZY_SPRITE.happy} style={styles.toolIcon} resizeMode="contain" />
            <Text style={styles.toolText}>Restart</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#24143a' },
  banner: { width: '100%', aspectRatio: 1290 / 275 },
  bannerShade: { flex: 1, justifyContent: 'flex-end', padding: 10, backgroundColor: 'rgba(36,20,58,0.25)' },
  title: { color: '#fff4e8', fontSize: 26, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 6 },
  subtitle: { color: '#f2c9a5', fontSize: 15, fontWeight: '600' },
  cast: { flexDirection: 'row', justifyContent: 'center', gap: 40, marginTop: 12 },
  castMember: { width: 72, height: 72 },
  board: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  tool: { alignItems: 'center', padding: 8, borderRadius: 16, backgroundColor: '#3a2350', minWidth: 88 },
  toolIcon: { width: 40, height: 40 },
  toolText: { color: '#fff4e8', fontWeight: '700', marginTop: 4 },
  disabled: { opacity: 0.4 },
  banner2: { alignItems: 'center', gap: 8 },
  helper: { width: 64, height: 64 },
  message: { color: '#fff4e8', fontSize: 20, fontWeight: '800' },
  button: { backgroundColor: '#ff6a00', paddingHorizontal: 28, paddingVertical: 12, borderRadius: 24 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '800' },
});
