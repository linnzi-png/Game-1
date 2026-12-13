import type { Mood } from './sprites';

export type GameEvent = 'start' | 'pour' | 'lanternDone' | 'badTap' | 'undo' | 'stuck' | 'win';

/** How Red Flame and Blue Flame react to what just happened. */
export function moodFor(event: GameEvent): Mood {
  switch (event) {
    case 'start':
      return 'neutral';
    case 'pour':
      return 'happy';
    case 'lanternDone':
      return 'excited';
    case 'badTap':
      return 'worried';
    case 'undo':
    case 'stuck':
      return 'sad';
    case 'win':
      return 'inlove';
  }
}
