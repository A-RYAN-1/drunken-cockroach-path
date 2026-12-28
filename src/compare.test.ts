import { describe, expect, it } from 'vitest';
import { compareSolvers } from './compare';
import { coverSteps } from './coverage';
import { TOUR_BUDGET, solveTourStats } from './walk';

const tick = () => {
  let t = 0;
  return () => (t += 2);
};
const result = (c: ReturnType<typeof compareSolvers>, id: string) => c.results.find((r) => r.id === id)!;

describe('compareSolvers', () => {
  it('reports the same counts as the headless runs', () => {
    const start = { x: 3, y: 4 };
    const c = compareSolvers(start, 8, 999, tick());
    const fixed = solveTourStats(start, { size: 8, order: 'fixed', budget: TOUR_BUDGET });
    const warns = solveTourStats(start, { size: 8, order: 'warnsdorff', budget: TOUR_BUDGET });
    expect(result(c, 'backtracking').moves).toBe(fixed.path!.length - 1);
    expect(result(c, 'backtracking').backtracks).toBe(fixed.backtracks);
    expect(result(c, 'warnsdorff').moves).toBe(warns.path!.length - 1);
    expect(result(c, 'warnsdorff').backtracks).toBe(warns.backtracks);
    const pruned = solveTourStats(start, { size: 8, order: 'fixed', prune: true });
    expect(result(c, 'pruned').backtracks).toBe(pruned.backtracks);
    expect(result(c, 'walk').moves).toBe(coverSteps(start, 999, 8));
    expect(result(c, 'walk').backtracks).toBeNull();
  });

  it('gives every tour solver a full tour of size*size - 1 moves when it finishes', () => {
    const c = compareSolvers({ x: 0, y: 0 }, 6, 1, tick());
    expect(result(c, 'backtracking').moves).toBe(35);
    expect(result(c, 'warnsdorff').moves).toBe(35);
  });

  it('uses the clock it is given for the time of each solver', () => {
    const c = compareSolvers({ x: 0, y: 0 }, 5, 1, tick());
    expect(c.results.map((r) => r.ms)).toEqual([2, 2, 2, 2]);
  });

  it('marks the tour solver with fewer backtracks, and both on a tie', () => {
    // From 7,6 on 8x8 the original order exceeds the budget (README) and Warnsdorff finishes.
    const hard = compareSolvers({ x: 7, y: 6 }, 8, 1, tick());
    expect(result(hard, 'backtracking').moves).toBeNull();
    expect(result(hard, 'warnsdorff').moves).toBe(63);
    expect(result(hard, 'pruned').backtracks).toBe(45);
    expect(hard.best).toEqual(['warnsdorff']);

    const any = compareSolvers({ x: 0, y: 0 }, 3, 1, tick());
    const finished = any.results.filter((r) => r.id !== 'walk' && r.moves !== null);
    const fewest = Math.min(...finished.map((r) => r.backtracks!));
    expect(any.best).toEqual(finished.filter((r) => r.backtracks === fewest).map((r) => r.id));
  });
});
