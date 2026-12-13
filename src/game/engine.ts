/** Core rules for Ember Sort. Pure functions, no React, so they are easy to test. */

export type Flame = 'red' | 'pink' | 'blue' | 'violet' | 'mint';

/** A lantern's flames, listed bottom to top. */
export type Lantern = readonly Flame[];

export type Board = readonly Lantern[];

export const CAPACITY = 4;

/** The top flame and how many of the same colour sit directly under it (inclusive). */
export function topRun(lantern: Lantern): { flame: Flame; count: number } | null {
  if (lantern.length === 0) return null;
  const flame = lantern[lantern.length - 1];
  let count = 0;
  for (let i = lantern.length - 1; i >= 0 && lantern[i] === flame; i--) count++;
  return { flame, count };
}

export function canPour(board: Board, from: number, to: number, capacity = CAPACITY): boolean {
  if (from === to) return false;
  const source = board[from];
  const target = board[to];
  if (!source || !target) return false;
  const run = topRun(source);
  if (!run) return false;
  if (target.length >= capacity) return false;
  if (isLanternDone(source, capacity)) return false;
  const targetTop = target[target.length - 1];
  return targetTop === undefined || targetTop === run.flame;
}

/** Pour as many matching top flames as fit. Returns a new board; throws on an illegal move. */
export function pour(board: Board, from: number, to: number, capacity = CAPACITY): Board {
  if (!canPour(board, from, to, capacity)) {
    throw new Error(`Illegal pour from lantern ${from} to lantern ${to}`);
  }
  const run = topRun(board[from])!;
  const moved = Math.min(run.count, capacity - board[to].length);
  return board.map((lantern, i) => {
    if (i === from) return lantern.slice(0, lantern.length - moved);
    if (i === to) return [...lantern, ...Array<Flame>(moved).fill(run.flame)];
    return lantern;
  });
}

/** A lantern is done when it is full of a single colour. */
export function isLanternDone(lantern: Lantern, capacity = CAPACITY): boolean {
  return lantern.length === capacity && lantern.every((f) => f === lantern[0]);
}

export function isSolved(board: Board, capacity = CAPACITY): boolean {
  return board.every((l) => l.length === 0 || isLanternDone(l, capacity));
}

export function hasMoves(board: Board, capacity = CAPACITY): boolean {
  for (let from = 0; from < board.length; from++) {
    for (let to = 0; to < board.length; to++) {
      if (canPour(board, from, to, capacity)) return true;
    }
  }
  return false;
}
