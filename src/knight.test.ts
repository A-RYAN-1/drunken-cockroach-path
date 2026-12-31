import { describe, expect, it } from 'vitest';
import { Simulation } from './sim';
import { moves } from './describe';
import { KNIGHT_MOVES, isClosedTour, solveClosedTour, solveTour, solveTourStats, tourObstacle, type Cell } from './walk';

const isJump = (a: Cell, b: Cell) => KNIGHT_MOVES.some((m) => a.x + m.x === b.x && a.y + m.y === b.y);

function expectKnightTour(path: Cell[] | null, size: number) {
  expect(path).not.toBeNull();
  expect(new Set(path!.map((c) => c.y * size + c.x)).size).toBe(size * size);
  path!.slice(1).forEach((c, i) => expect(isJump(path![i], c)).toBe(true));
}

describe('knight moves', () => {
  it.each([5, 6, 8])('tours a %i board from the corner using only jumps', (size) => {
    expectKnightTour(solveTour({ x: 0, y: 0 }, { size, piece: 'knight' }), size);
  });

  it('finds a tour from every start cell of the 8 board', () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) expectKnightTour(solveTour({ x, y }, { piece: 'knight' }), 8);
    }
  });

  it('finds a closed tour that ends one jump from the start', () => {
    const { path } = solveClosedTour({ x: 0, y: 0 }, 8, undefined, undefined, 'knight');
    expectKnightTour(path, 8);
    expect(isClosedTour(path!, 'knight')).toBe(true);
  });

  it.each([3, 4])('has no tour on a %i board and gives up without finding one', (size) => {
    expect(solveTourStats({ x: 0, y: 0 }, { size, piece: 'knight' }).path).toBeNull();
  });

  it('explains the colour rule on an odd board', () => {
    expect(tourObstacle({ x: 1, y: 0 }, 5, new Set(), 'knight')).toMatch(/colour/);
    expect(solveTour({ x: 1, y: 0 }, { size: 5, piece: 'knight' })).toBeNull();
    expect(tourObstacle({ x: 0, y: 0 }, 5, new Set(), 'knight')).toBeNull();
  });

  it('offers only jumps in play and spells them out in the text view', () => {
    const sim = new Simulation({ mode: 'play', start: { x: 0, y: 0 }, seed: 1, piece: 'knight' });
    expect(sim.targets).toEqual([{ x: 2, y: 1 }, { x: 1, y: 2 }]);
    expect(sim.move({ x: 1, y: 1 })).toBe(false);
    expect(sim.move({ x: 2, y: 1 })).toBe(true);
    expect(moves(sim)).toEqual(['Step 1: jump 1 down, 2 right, to column 2, row 1']);
  });
});
