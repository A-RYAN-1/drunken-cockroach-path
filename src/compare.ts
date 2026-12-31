import { coverSteps } from './coverage';
import { NO_WALLS, TOUR_BUDGET, isClosedTour, solveTourStats, type Cell, type Piece } from './walk';

export type SolverId = 'backtracking' | 'pruned' | 'warnsdorff' | 'walk';

export interface SolverResult {
  id: SolverId;
  label: string;
  /** What the solver does, in one line for the card. */
  note: string;
  /** Moves to finish: a full tour, or a walk's steps until every cell was stood on. Null when it gave up. */
  moves: number | null;
  /** Whether the tour ends one move from its start; null for the walk and for a search that gave up. */
  closed: boolean | null;
  /** Dead ends the search backed out of; null for the walk, which never backs out. */
  backtracks: number | null;
  /** Wall-clock milliseconds in this browser, so it varies from run to run. */
  ms: number;
}

export interface Comparison {
  size: number;
  start: Cell;
  seed: number;
  results: SolverResult[];
  /** Tour solvers with the fewest backtracks among those that finished; the walk is context, not a racer. */
  best: SolverId[];
}

type Clock = () => number;

/**
 * Runs the four solvers on one board from one start cell: the original
 * backtracking order, Warnsdorff's order, and a seeded random walk until it has
 * covered every cell. Counts are deterministic; only `ms` depends on the machine.
 */
export function compareSolvers(
  start: Cell,
  size: number,
  seed: number,
  now: Clock = () => performance.now(),
  walls = NO_WALLS,
  piece: Piece = 'king',
): Comparison {
  const timed = <T>(run: () => T): { value: T; ms: number } => {
    const t0 = now();
    const value = run();
    return { value, ms: now() - t0 };
  };

  const tour = (id: 'backtracking' | 'pruned' | 'warnsdorff', label: string, note: string): SolverResult => {
    const order = id === 'warnsdorff' ? 'warnsdorff' : 'fixed';
    const prune = id === 'pruned';
    const { value, ms } = timed(() => solveTourStats(start, { size, order, prune, walls, piece, budget: TOUR_BUDGET }));
    return {
      id,
      label,
      note,
      moves: value.path ? value.path.length - 1 : null,
      closed: value.path ? isClosedTour(value.path, piece) : null,
      backtracks: value.backtracks,
      ms,
    };
  };

  const walk = timed(() => coverSteps(start, seed, size, undefined, walls));
  const results: SolverResult[] = [
    tour('backtracking', 'Backtracking', 'Original move order, backs out of dead ends'),
    tour('pruned', 'With pruning', 'Same order, drops branches that cannot finish'),
    tour('warnsdorff', 'Warnsdorff', 'Tries the neighbour with fewest onward moves first'),
    {
      id: 'walk',
      label: 'Random walk',
      note: 'Seeded, until every cell has been stood on',
      moves: walk.value,
      closed: null,
      backtracks: null,
      ms: walk.ms,
    },
  ];

  const finished = results.filter((r) => r.id !== 'walk' && r.moves !== null);
  const fewest = Math.min(...finished.map((r) => r.backtracks ?? Infinity));
  const best = finished.filter((r) => r.backtracks === fewest).map((r) => r.id);
  return { size, start, seed, results, best };
}
