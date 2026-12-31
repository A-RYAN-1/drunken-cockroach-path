import { NO_WALLS, solveTourStats, type Cell, type Piece } from './walk';

export interface StartResult {
  start: Cell;
  backtracks: number;
  /** The original order ran out of budget (or of moves) before it had visited every cell. */
  gaveUp: boolean;
  /** A blocked cell: nothing starts here. */
  wall?: boolean;
}

/** The original order's result from every start cell, row by row. Lazy, so a caller can pause between cells. */
export function* solveStarts(size: number, prune = false, walls = NO_WALLS, piece: Piece = 'king'): Generator<StartResult> {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const start = { x, y };
      if (walls.has(y * size + x)) {
        yield { start, backtracks: 0, gaveUp: false, wall: true };
        continue;
      }
      const { path, backtracks } = solveTourStats(start, { size, order: 'fixed', prune, walls, piece });
      yield { start, backtracks, gaveUp: path === null };
    }
  }
}

/** Colour steps grow tenfold, because the counts run from 0 to hundreds of thousands. */
export const LEVELS = ['0', '1 to 9', '10 to 99', '100 to 999', '1,000 or more'] as const;

export const level = (backtracks: number): number =>
  backtracks === 0 ? 0 : Math.min(LEVELS.length - 1, String(backtracks).length);

/** A count short enough for a cell: 999, 1k, 44k. */
export const compact = (n: number): string => (n < 1000 ? String(n) : `${Math.floor(n / 1000)}k`);

const count = (n: number) => n.toLocaleString('en-US');

export function describeStart({ start, backtracks, gaveUp, wall }: StartResult): string {
  if (wall) return `Cell ${start.x}, ${start.y}: a wall`;
  const outcome = gaveUp
    ? `gave up after ${count(backtracks)} backtracks`
    : backtracks === 0
      ? 'finished without a backtrack'
      : `finished after ${count(backtracks)} ${backtracks === 1 ? 'backtrack' : 'backtracks'}`;
  return `Start ${start.x}, ${start.y}: ${outcome}`;
}

export function summariseStarts(all: StartResult[], prune = false): string {
  const results = all.filter((r) => !r.wall);
  const finished = results.filter((r) => !r.gaveUp);
  const clean = finished.filter((r) => r.backtracks === 0).length;
  const hardest = Math.max(0, ...finished.map((r) => r.backtracks));
  return (
    `${prune ? 'With pruning, the' : 'The'} original order finishes from ${finished.length} of ${results.length} start cells, ` +
    `${clean} of them without a backtrack. The hardest that finished took ${count(hardest)}.`
  );
}
