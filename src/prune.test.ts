import { describe, expect, it } from 'vitest';
import { MAX_SIZE, MIN_SIZE, canStillFinish, solveTourStats } from './walk';

/** A board drawn as rows: "#" is visited, "@" is where the search stands (also visited). */
function check(rows: string[]) {
  const visited = rows.map((r) => [...r].map((c) => c !== '.'));
  const y = rows.findIndex((r) => r.includes('@'));
  return canStillFinish({ x: rows[y].indexOf('@'), y }, visited, rows.length);
}

describe('canStillFinish', () => {
  it('allows an open board and a single dead end', () => {
    expect(check(['@..', '...', '...'])).toBe(true);
    expect(check(['@..', '###', '###'])).toBe(true);
  });

  it('refuses a cell that can no longer be reached', () => {
    expect(check(['@.#.', '..#.', '####', '####'])).toBe(false);
  });

  it('refuses two dead ends, since a tour has one last cell', () => {
    expect(check(['.#.', '#@#', '###'])).toBe(false);
  });
});

describe('pruned search', () => {
  it('finds the same tour as the plain search with no more backtracks, on every start up to 6x6', () => {
    for (let size = MIN_SIZE; size <= 6; size++) {
      for (let i = 0; i < size * size; i++) {
        const start = { x: i % size, y: Math.floor(i / size) };
        const plain = solveTourStats(start, { size, order: 'fixed' });
        const pruned = solveTourStats(start, { size, order: 'fixed', prune: true });
        if (plain.path) expect(pruned.path).toEqual(plain.path);
        expect(pruned.backtracks).toBeLessThanOrEqual(plain.backtracks);
      }
    }
  });

  it('finishes from every start of every board the page offers', () => {
    for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
      for (let i = 0; i < size * size; i++) {
        const start = { x: i % size, y: Math.floor(i / size) };
        const { path } = solveTourStats(start, { size, order: 'fixed', prune: true });
        expect(path, `${size}x${size} from ${start.x},${start.y}`).toHaveLength(size * size);
      }
    }
  }, 30_000);
});
