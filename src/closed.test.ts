/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { compareSolvers } from './compare';
import { Simulation } from './sim';
import { MAX_SIZE, MIN_SIZE, isClosedTour, solveClosedTour, solveTour, type Cell } from './walk';
import doc from '../docs/closed-tours.md?raw';

const cells = (...pairs: [number, number][]): Cell[] => pairs.map(([x, y]) => ({ x, y }));

/** Closed tours and tours found over every start cell of a board, as the docs table writes them. */
function count(size: number, order: 'warnsdorff' | 'fixed' | 'auto'): string {
  const starts = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size) }));
  const tours = starts.map((s) => solveTour(s, { size, order })).filter((t) => t !== null);
  return `${tours.filter((t) => isClosedTour(t)).length} of ${tours.length}`;
}

describe('isClosedTour', () => {
  it('accepts tours that end beside, above or diagonal to the start', () => {
    const loop = cells([0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [1, 1], [0, 1]);
    const diagonal = cells([0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]);
    expect(isClosedTour(loop)).toBe(true);
    expect(isClosedTour(diagonal)).toBe(true);
    expect(isClosedTour([...diagonal].reverse())).toBe(true);
  });

  it('rejects a tour that ends away from its start, and paths too short to be a loop', () => {
    const snake = cells([0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [1, 2], [2, 2]);
    expect(isClosedTour(snake)).toBe(false);
    expect(isClosedTour(cells([0, 0], [1, 0]))).toBe(false);
    expect(isClosedTour(cells([0, 0]))).toBe(false);
    expect(isClosedTour([])).toBe(false);
  });
});

describe('closed tours on the page', () => {
  const starts = Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) }));
  const closedStart = starts.find((s) => isClosedTour(solveTour(s, { size: 6 })!))!;
  const openStart = starts.find((s) => !isClosedTour(solveTour(s, { size: 6 })!))!;

  it('says closed only when the replay is on the last cell of a closed tour', () => {
    const sim = new Simulation({ mode: 'tour', start: closedStart, seed: 1, size: 6 });
    expect(sim.closed).toBe(false);
    sim.seek(34);
    expect(sim.closed).toBe(false);
    sim.step();
    expect(sim.closed).toBe(true);
    sim.back();
    expect(sim.closed).toBe(false);
  });

  it('never says closed for an open tour or a walk', () => {
    const open = new Simulation({ mode: 'tour', start: openStart, seed: 1, size: 6 });
    open.seek(35);
    expect([open.done, open.closed]).toEqual([true, false]);
    const walk = new Simulation({ mode: 'walk', start: closedStart, seed: 1, size: 6 });
    for (let i = 0; i < 200; i++) {
      walk.step();
      expect(walk.closed).toBe(false);
    }
  });

  it('compares like the headless runs, with no answer for a search that gave up or the walk', () => {
    const start = { x: 7, y: 6 };
    const [fixed, , warnsdorff, walk] = compareSolvers(start, 8, 1).results;
    expect(fixed.closed).toBeNull();
    expect(warnsdorff.closed).toBe(isClosedTour(solveTour(start, { order: 'warnsdorff' })!));
    expect(walk.closed).toBeNull();
  });
});

it.each([5, 8])('docs/closed-tours.md matches the solver on %ix%i', (size) => {
  const row = `| ${size}x${size} | ${size * size} | ${count(size, 'warnsdorff')} | ${count(size, 'fixed')} | ${count(size, 'auto')} |`;
  expect(doc).toContain(row);
});

describe('finding a closed tour', () => {
  it('gives a closed tour of every cell from every start on 3x3 to 12x12', () => {
    for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
      for (let i = 0; i < size * size; i++) {
        const start = { x: i % size, y: Math.floor(i / size) };
        const { path } = solveClosedTour(start, size);
        expect(path?.[0], `${size}x${size} from ${start.x},${start.y}`).toEqual(start);
        expect(new Set(path!.map((c) => `${c.x},${c.y}`)).size).toBe(size * size);
        expect(path!.every((c, n) => n === 0 || Math.max(Math.abs(c.x - path![n - 1].x), Math.abs(c.y - path![n - 1].y)) === 1)).toBe(true);
        expect(isClosedTour(path!)).toBe(true);
      }
    }
  }, 120_000);

  it('says it found nothing when the budget is too small, and nothing outside the board', () => {
    expect(solveClosedTour({ x: 0, y: 0 }, 8, 10)).toMatchObject({ path: null, via: null });
    expect(solveClosedTour({ x: 9, y: 0 }, 8).path).toBeNull();
  });

  it('replays the closed tour it found', () => {
    const sim = new Simulation({ mode: 'tour', start: { x: 7, y: 6 }, seed: 1, closed: true });
    sim.seek(63);
    expect([sim.done, sim.closed]).toEqual([true, true]);
    expect(sim.search!.backtracks).toBeGreaterThanOrEqual(0);
  });
});
