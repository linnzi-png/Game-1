import type { Board } from './engine';

export type Level = { id: number; board: Board };

/** Hand-checked starter levels. Levels 3+ will come from the generator (see design doc). */
export const LEVELS: readonly Level[] = [
  {
    id: 1,
    board: [['red', 'blue', 'red', 'blue'], ['blue', 'red', 'blue', 'red'], [], []],
  },
  {
    id: 2,
    board: [
      ['red', 'pink', 'blue', 'red'],
      ['blue', 'mint', 'pink', 'mint'],
      ['pink', 'red', 'mint', 'blue'],
      ['mint', 'blue', 'red', 'pink'],
      [],
      [],
    ],
  },
];
