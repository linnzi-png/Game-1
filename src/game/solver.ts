import { type Board, canPour, isSolved, pour } from './engine';

export type Move = readonly [from: number, to: number];

/** Shortest list of pours that solves the board (breadth-first search), or null if none. */
export function solvePath(start: Board, maxStates = 200_000): Move[] | null {
  const key = (b: Board) => b.map((l) => l.join(',')).join('|');
  const seen = new Set([key(start)]);
  let frontier: { board: Board; path: Move[] }[] = [{ board: start, path: [] }];
  while (frontier.length > 0) {
    const next: typeof frontier = [];
    for (const { board, path } of frontier) {
      if (isSolved(board)) return path;
      for (let from = 0; from < board.length; from++) {
        for (let to = 0; to < board.length; to++) {
          if (!canPour(board, from, to)) continue;
          const after = pour(board, from, to);
          const k = key(after);
          if (seen.has(k)) continue;
          if (seen.size >= maxStates) return null;
          seen.add(k);
          next.push({ board: after, path: [...path, [from, to]] });
        }
      }
    }
    frontier = next;
  }
  return null;
}

/** Fewest pours to solve the board, or null if it can't be solved. */
export function solve(start: Board, maxStates = 200_000): number | null {
  return solvePath(start, maxStates)?.length ?? null;
}
