import { describe, expect, it } from 'vitest';
import { Simulation } from './sim';
import { solveTour } from './walk';

const playFrom = (x: number, y: number, size = 5) =>
  new Simulation({ mode: 'play', start: { x, y }, seed: 1, size });

describe('Simulation (play)', () => {
  it('accepts only a king move onto an unvisited cell', () => {
    const sim = playFrom(0, 0);
    expect(sim.targets).toHaveLength(3);
    expect(sim.move({ x: 2, y: 0 })).toBe(false);
    expect(sim.move({ x: -1, y: 0 })).toBe(false);
    expect(sim.move({ x: 1, y: 1 })).toBe(true);
    expect(sim.move({ x: 0, y: 0 })).toBe(false);
    expect(sim.steps).toBe(1);
  });

  it('undoes, redoes, and drops the undone moves once a new one is played', () => {
    const sim = playFrom(0, 0);
    sim.move({ x: 1, y: 0 });
    expect(sim.back()).toBe(true);
    expect(sim.step()).toBe(true);
    expect(sim.step()).toBe(false);
    sim.back();
    expect(sim.move({ x: 0, y: 1 })).toBe(true);
    expect(sim.fullPath).toEqual([{ x: 0, y: 0 }, { x: 0, y: 1 }]);
  });

  it('never warns while a real tour is followed, and is done on its last cell', () => {
    for (const [x, y, size] of [[0, 0, 5], [7, 6, 8], [3, 4, 12]]) {
      const sim = playFrom(x, y, size);
      for (const cell of solveTour({ x, y }, { size })!.slice(1)) {
        expect(sim.stuck).toBe(false);
        expect(sim.move(cell)).toBe(true);
      }
      expect(sim.done).toBe(true);
      expect(sim.stuck).toBe(false);
    }
  });

  it('warns once two cells can only be the last one, and takes the warning back on undo', () => {
    const sim = playFrom(1, 0, 3);
    sim.move({ x: 1, y: 1 });
    expect(sim.stuck).toBe(false);
    sim.move({ x: 1, y: 2 });
    expect(sim.stuck).toBe(true);
    sim.back();
    expect(sim.stuck).toBe(false);
  });
});
