import { describe, expect, it } from 'vitest';
import { compareSolvers } from './compare';
import { compact, describeStart, level, solveStarts, summariseStarts } from './start-map';

describe('solveStarts', () => {
  const board = [...solveStarts(8)];

  it('covers every start cell once, row by row', () => {
    expect(board).toHaveLength(64);
    expect(board[6 * 8 + 7].start).toEqual({ x: 7, y: 6 });
  });

  it('agrees with the Compare card for the same start', () => {
    for (const start of [{ x: 3, y: 4 }, { x: 7, y: 6 }]) {
      const cell = board[start.y * 8 + start.x];
      const card = compareSolvers(start, 8, 1).results[0];
      expect(cell.backtracks).toBe(card.backtracks);
      expect(cell.gaveUp).toBe(card.moves === null);
    }
  });

  it('finds 7,6 as the only start of 8x8 that gives up', () => {
    expect(board.filter((r) => r.gaveUp).map((r) => r.start)).toEqual([{ x: 7, y: 6 }]);
    expect(summariseStarts(board)).toBe(
      'The original order finishes from 63 of 64 start cells, 18 of them without a backtrack. The hardest that finished took 44,213.',
    );
  });
});

describe('labels', () => {
  it('puts counts in tenfold steps', () => {
    expect([0, 1, 9, 10, 99, 100, 999, 1000, 297_776].map(level)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('shortens counts to fit a cell without rounding up', () => {
    expect([0, 999, 1000, 44_213, 297_776].map(compact)).toEqual(['0', '999', '1k', '44k', '297k']);
  });

  it('says how a start ended', () => {
    const start = { x: 1, y: 2 };
    expect(describeStart({ start, backtracks: 0, gaveUp: false })).toBe('Start 1, 2: finished without a backtrack');
    expect(describeStart({ start, backtracks: 1, gaveUp: false })).toBe('Start 1, 2: finished after 1 backtrack');
    expect(describeStart({ start, backtracks: 300_139, gaveUp: true })).toBe('Start 1, 2: gave up after 300,139 backtracks');
  });
});
