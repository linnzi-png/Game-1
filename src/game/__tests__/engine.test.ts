import { canPour, hasMoves, isSolved, pour, topRun, type Board } from '../engine';
import { LEVELS } from '../levels';
import { solve, solvePath } from '../solver';

describe('topRun', () => {
  it('counts matching flames at the top', () => {
    expect(topRun(['blue', 'red', 'red'])).toEqual({ flame: 'red', count: 2 });
  });
  it('is null for an empty lantern', () => {
    expect(topRun([])).toBeNull();
  });
});

describe('canPour', () => {
  const board: Board = [['blue', 'red'], ['red'], ['blue'], [], ['red', 'red', 'red', 'red']];
  it('allows pouring onto the same colour', () => expect(canPour(board, 0, 1)).toBe(true));
  it('allows pouring into an empty lantern', () => expect(canPour(board, 0, 3)).toBe(true));
  it('blocks pouring onto a different colour', () => expect(canPour(board, 0, 2)).toBe(false));
  it('blocks pouring from an empty lantern', () => expect(canPour(board, 3, 0)).toBe(false));
  it('blocks pouring into a full lantern', () => expect(canPour(board, 1, 4)).toBe(false));
  it('blocks pouring out of a finished lantern', () => expect(canPour(board, 4, 3)).toBe(false));
  it('blocks pouring into itself', () => expect(canPour(board, 0, 0)).toBe(false));
});

describe('pour', () => {
  it('moves the whole matching run when it fits', () => {
    const after = pour([['blue', 'red', 'red'], ['red']], 0, 1);
    expect(after).toEqual([['blue'], ['red', 'red', 'red']]);
  });
  it('moves only as many flames as fit', () => {
    const after = pour([['red', 'red', 'red'], ['red', 'red']], 0, 1);
    expect(after).toEqual([['red'], ['red', 'red', 'red', 'red']]);
  });
  it('does not change the original board', () => {
    const before: Board = [['red'], []];
    pour(before, 0, 1);
    expect(before).toEqual([['red'], []]);
  });
  it('throws on an illegal move', () => {
    expect(() => pour([['red'], ['blue']], 0, 1)).toThrow('Illegal pour from lantern 0 to lantern 1');
  });
});

describe('isSolved and hasMoves', () => {
  it('is solved when every lantern is empty or one full colour', () => {
    expect(isSolved([['red', 'red', 'red', 'red'], [], ['blue', 'blue', 'blue', 'blue']])).toBe(true);
  });
  it('is not solved with a mixed lantern', () => {
    expect(isSolved([['red', 'blue', 'red', 'red'], ['blue', 'blue', 'blue', 'red']])).toBe(false);
  });
  it('reports a stuck board', () => {
    expect(hasMoves([['red', 'blue', 'red', 'blue'], ['blue', 'red', 'blue', 'red']])).toBe(false);
  });
});

describe('levels', () => {
  it.each(LEVELS.map((l) => [l.id, l.board] as const))('level %i can be solved', (_id, board) => {
    expect(solve(board)).not.toBeNull();
  });
  it('has 4 of every colour in each level', () => {
    for (const { board } of LEVELS) {
      const counts = new Map<string, number>();
      board.flat().forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1));
      expect([...counts.values()].every((n) => n === 4)).toBe(true);
    }
  });
});

describe('solve', () => {
  it('finds the fewest pours', () => {
    expect(solve([['blue', 'red', 'red', 'red'], ['red', 'blue', 'blue', 'blue'], []])).toBe(3);
  });
  it('returns 0 for a solved board', () => {
    expect(solve([['red', 'red', 'red', 'red'], []])).toBe(0);
  });
});

describe('solvePath', () => {
  it('returns pours that really solve the board', () => {
    const start: Board = [['blue', 'red', 'red', 'red'], ['red', 'blue', 'blue', 'blue'], []];
    const path = solvePath(start)!;
    const end = path.reduce<Board>((b, [from, to]) => pour(b, from, to), start);
    expect(path).toHaveLength(3);
    expect(isSolved(end)).toBe(true);
  });
  it('returns null for an unsolvable board', () => {
    expect(solvePath([['red', 'blue', 'red', 'blue'], ['blue', 'red', 'blue', 'red']])).toBeNull();
  });
});
