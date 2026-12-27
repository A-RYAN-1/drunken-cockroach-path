import { describe, expect, it } from 'vitest';
import { Lane, recordSearch } from './race';
import { solveTourStats } from './walk';

const cases = [
  { start: { x: 3, y: 4 }, size: 8 },
  { start: { x: 0, y: 0 }, size: 5 },
  { start: { x: 7, y: 6 }, size: 8 }, // the original order gives up here
];

describe('race lanes', () => {
  for (const { start, size } of cases) {
    for (const order of ['fixed', 'warnsdorff'] as const) {
      it(`ends on the counts of the search: ${size}x${size} from ${start.x},${start.y}, ${order}`, () => {
        const solved = solveTourStats(start, { size, order });
        const lane = new Lane(start, recordSearch(start, size, order));
        lane.seek(Infinity);
        expect(lane.backtracks).toBe(solved.backtracks);
        expect(lane.path).toEqual(solved.path ?? [start]);
      });
    }
  }

  it('shows the same board after going back and forward again', () => {
    const start = { x: 3, y: 4 };
    const lane = new Lane(start, recordSearch(start, 8, 'fixed'));
    lane.seek(40);
    const seen = [...lane.path];
    lane.seek(60);
    lane.seek(40);
    expect(lane.path).toEqual(seen);
  });
});
