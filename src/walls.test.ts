import { describe, expect, it } from 'vitest';
import { coverSteps } from './coverage';
import { Simulation } from './sim';
import { solveStarts, summariseStarts } from './start-map';
import { isClosedTour, solveClosedTour, solveTour, tourObstacle } from './walk';

const at = (x: number, y: number, size: number) => y * size + x;

describe('walls', () => {
  it('a tour visits every open cell and never a wall', () => {
    const walls = new Set([at(2, 2, 5), at(3, 2, 5)]);
    const path = solveTour({ x: 0, y: 0 }, { size: 5, walls })!;
    expect(path).toHaveLength(23);
    expect(new Set(path.map((c) => at(c.x, c.y, 5))).size).toBe(23);
    expect(path.some((c) => walls.has(at(c.x, c.y, 5)))).toBe(false);
  });

  it('a closed tour goes round a walled corner', () => {
    const walls = new Set([0]);
    const { path } = solveClosedTour({ x: 2, y: 2 }, 5, undefined, walls);
    expect(path).toHaveLength(24);
    expect(isClosedTour(path!)).toBe(true);
    expect(path![0]).toEqual({ x: 2, y: 2 });
  });

  it('names the cells walls cut off', () => {
    const walls = new Set([at(1, 0, 4), at(0, 1, 4), at(1, 1, 4)]);
    expect(solveTour({ x: 3, y: 3 }, { size: 4, walls })).toBeNull();
    expect(tourObstacle({ x: 3, y: 3 }, 4, walls)).toContain('cut off 1 cell (column, row: 0, 0)');
    expect(tourObstacle({ x: 0, y: 0 }, 4, new Set())).toBeNull();
  });

  it('a walk covers only what it can reach, and a boxed one stays put', () => {
    const corner = new Set([at(1, 0, 4), at(0, 1, 4)]);
    expect(coverSteps({ x: 0, y: 0 }, 1, 4, 100, corner)).toBe(0);
    const sim = new Simulation({ mode: 'walk', start: { x: 0, y: 0 }, seed: 1, size: 4, walls: corner });
    sim.step();
    expect(sim.current).toEqual({ x: 0, y: 0 });
  });

  it('play never offers a wall and is done when the open cells are', () => {
    const sim = new Simulation({ mode: 'play', start: { x: 0, y: 0 }, seed: 1, size: 3, walls: new Set([1, 3, 4, 5, 6, 7, 8]) });
    expect(sim.targets).toEqual([]);
    expect(sim.openCells).toBe(2);
  });

  it('the start map skips walls', () => {
    const results = [...solveStarts(3, false, new Set([4]))];
    expect(results.filter((r) => r.wall)).toHaveLength(1);
    expect(summariseStarts(results)).toContain('of 8 start cells');
  });
});
