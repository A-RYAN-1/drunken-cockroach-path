import { features, score, type OrderingWeights } from './ordering';

export const SIZE = 8;

/** Smallest and largest board the page offers; the tour solves every start cell in this range. */
export const MIN_SIZE = 3;
export const MAX_SIZE = 12;

export interface Cell {
  x: number;
  y: number;
}

/** The eight moves of the original C++ solver, in its order. */
export const TOUR_MOVES: readonly Cell[] = [
  { x: -1, y: 1 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
];

/** The knight's eight L-shaped jumps: two cells one way and one across. */
export const KNIGHT_MOVES: readonly Cell[] = [
  { x: -1, y: -2 },
  { x: 1, y: -2 },
  { x: 2, y: -1 },
  { x: 2, y: 1 },
  { x: 1, y: 2 },
  { x: -1, y: 2 },
  { x: -2, y: 1 },
  { x: -2, y: -1 },
];

/** How a tour or a played path may move: one step any way, or a chess knight's jump. */
export type Piece = 'king' | 'knight';
export const movesOf = (piece: Piece): readonly Cell[] => (piece === 'knight' ? KNIGHT_MOVES : TOUR_MOVES);

/** Up, down, left and right: the drunken cockroach's moves. */
export const WALK_MOVES: readonly Cell[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

export function inBounds(c: Cell, size = SIZE): boolean {
  return c.x >= 0 && c.x < size && c.y >= 0 && c.y < size;
}

/** Extensions the search may use per attempt before it gives up on an ordering. */
export const TOUR_BUDGET = 300_000;

/** Blocked cells, each as y * size + x. */
export type Walls = ReadonlySet<number>;
export const NO_WALLS: Walls = new Set();

export interface TourOptions {
  walls?: Walls;
  size?: number;
  /** The piece that moves; the king (the original C++ moves) by default. */
  piece?: Piece;
  /**
   * "fixed" tries the moves in the original C++ order. "warnsdorff" tries the
   * neighbour with the fewest onward moves first (ties keep the original
   * order). "auto" runs "fixed" first and "warnsdorff" if that ran out of
   * budget: the original order explodes from one start cell (7,6) and
   * Warnsdorff from another (4,2), so together they cover the whole board.
   */
  order?: 'auto' | 'fixed' | 'warnsdorff' | 'learned';
  /** Weights for the "learned" order; defaults to the trained file in src/learned-weights.json. */
  model?: OrderingWeights;
  /** Give up (return null) after this many extensions, per ordering tried. */
  budget?: number;
  /** Only accept a tour that ends one move from its start (see isClosedTour). */
  closed?: boolean;
  /** Drop a branch as soon as canStillFinish says no tour can come out of it. */
  prune?: boolean;
  /** Called with each cell the search puts on the path, and with null when it takes one off. */
  onMove?: (cell: Cell | null) => void;
}

/**
 * Backtracking search for a path that visits every cell of the board exactly
 * once, moving one cell in any of eight directions per step (the algorithm of
 * legacy/Drunken_Cockroach.cpp). Returns the cells in visiting order, or null
 * when no such path starts at `start` or the budget ran out.
 */
export function solveTour(start: Cell, options: TourOptions = {}): Cell[] | null {
  return solveTourStats(start, options).path;
}

export interface TourStats {
  path: Cell[] | null;
  /** Extensions tried, summed over the orderings an "auto" run used. */
  extensions: number;
  /** Cells taken back off the path because the search ran into a dead end, summed like `extensions`. */
  backtracks: number;
}

/** solveTour that also reports how much search it took, for comparing orderings. */
export function solveTourStats(start: Cell, options: TourOptions = {}): TourStats {
  const { size = SIZE, order = 'auto', budget = TOUR_BUDGET, model, closed = false, onMove, walls = NO_WALLS, piece = 'king' } = options;
  const ways = movesOf(piece);
  // Walls make hopeless branches common, so a walled board is searched with pruning unless told otherwise.
  const prune = options.prune ?? (order === 'auto' && walls.size > 0);
  if (!inBounds(start, size) || walls.has(start.y * size + start.x)) return { path: null, extensions: 0, backtracks: 0 };
  if (order === 'auto') {
    const first = solveTourStats(start, { size, order: 'fixed', budget, closed, prune, walls, piece });
    if (first.path) return first;
    const second = solveTourStats(start, { size, order: 'warnsdorff', budget, closed, prune, walls, piece });
    return {
      path: second.path,
      extensions: first.extensions + second.extensions,
      backtracks: first.backtracks + second.backtracks,
    };
  }
  const visited = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => walls.has(y * size + x)));
  const open_cells = size * size - walls.size;
  const path: Cell[] = [start];
  visited[start.y][start.x] = true;
  let used = 0;
  let backtracks = 0;

  const open = (c: Cell) => inBounds(c, size) && !visited[c.y][c.x];
  const neighbours = (at: Cell): Cell[] =>
    ways.map((m) => ({ x: at.x + m.x, y: at.y + m.y })).filter(open);
  const onward = (c: Cell) => neighbours(c).length;
  // A closed tour must end beside the start, so once every such cell is used the path cannot close.
  const canStillClose = () => path.length === open_cells ? isClosedTour(path, piece) : neighbours(start).length > 0;

  const extend = (at: Cell): boolean => {
    if (closed && !canStillClose()) return false;
    if (path.length === open_cells) return true;
    if (prune && !canStillFinish(at, visited, size, ways)) return false;
    if (++used > budget) return false;
    const next = neighbours(at);
    if (order === 'warnsdorff') next.sort((a, b) => onward(a) - onward(b));
    else if (order === 'learned') {
      const placed = path.length;
      const keyed = next.map((c) => ({ c, key: score(features(c, neighbours, size, placed), model) }));
      keyed.sort((a, b) => a.key - b.key);
      return tryAll(keyed.map((k) => k.c));
    }
    return tryAll(next);
  };

  const tryAll = (next: Cell[]): boolean => {
    for (const c of next) {
      visited[c.y][c.x] = true;
      path.push(c);
      onMove?.(c);
      if (extend(c)) return true;
      path.pop();
      onMove?.(null);
      backtracks++;
      visited[c.y][c.x] = false;
    }
    return false;
  };

  return { path: extend(start) ? path : null, extensions: used, backtracks };
}

/**
 * False when no tour can finish from `at`: some unvisited cell can no longer be reached, or two of them
 * have at most one neighbour left, and only the last cell of a tour can be such a dead end.
 * True is not a promise that a tour exists.
 */
export function canStillFinish(
  at: Cell,
  visited: readonly (readonly boolean[])[],
  size = SIZE,
  moves = TOUR_MOVES,
): boolean {
  const free = (x: number, y: number) => x >= 0 && x < size && y >= 0 && y < size && !visited[y][x];
  let left = 0;
  let deadEnds = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (visited[y][x]) continue;
      left++;
      let ways = 0;
      for (const m of moves) {
        const nx = x + m.x;
        const ny = y + m.y;
        if (free(nx, ny) || (nx === at.x && ny === at.y)) ways++;
      }
      if (ways <= 1 && ++deadEnds > 1) return false;
    }
  }
  const seen = new Uint8Array(size * size);
  const stack = [at];
  let reached = 0;
  while (stack.length > 0) {
    const from = stack.pop()!;
    for (const m of moves) {
      const x = from.x + m.x;
      const y = from.y + m.y;
      if (!free(x, y) || seen[y * size + x]) continue;
      seen[y * size + x] = 1;
      reached++;
      stack.push({ x, y });
    }
  }
  return reached === left;
}

/**
 * True when the tour ends one move of its piece from where it began, so the cockroach
 * could walk it as a loop. Expects a finished tour, not a partial path.
 */
export function isClosedTour(tour: readonly Cell[], piece: Piece = 'king'): boolean {
  if (tour.length < 3) return false;
  const first = tour[0];
  const last = tour[tour.length - 1];
  return movesOf(piece).some((m) => last.x + m.x === first.x && last.y + m.y === first.y);
}

export interface ClosedTour extends TourStats {
  /** Where the loop was found when the search from `start` ran out of budget; null when it did not. */
  via: Cell | null;
}

/**
 * A closed tour from `start`. A closed tour is a loop, so when the search from `start` runs out,
 * a loop found from the corner is walked from `start` instead. Counts include both searches.
 */
export function solveClosedTour(
  start: Cell,
  size = SIZE,
  budget = TOUR_BUDGET,
  walls = NO_WALLS,
  piece: Piece = 'king',
): ClosedTour {
  const search = (from: Cell) => solveTourStats(from, { size, budget, closed: true, order: 'warnsdorff', walls, prune: walls.size > 0, piece });
  const direct = search(start);
  if (direct.path || !inBounds(start, size) || walls.has(start.y * size + start.x)) return { ...direct, via: null };
  // The first free cell, which is the corner unless a wall stands there.
  let free = 0;
  while (walls.has(free)) free++;
  const corner = { x: free % size, y: Math.floor(free / size) };
  const loop = search(corner);
  const at = loop.path?.findIndex((c) => c.x === start.x && c.y === start.y) ?? -1;
  return {
    path: loop.path && [...loop.path.slice(at), ...loop.path.slice(0, at)],
    extensions: direct.extensions + loop.extensions,
    backtracks: direct.backtracks + loop.backtracks,
    via: loop.path ? corner : null,
  };
}

/** mulberry32: a small seeded generator, so a run can be reproduced. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One random step: picks uniformly among the moves that stay on the board. */
export function randomStep(at: Cell, rng: () => number, size = SIZE, walls = NO_WALLS): Cell {
  const options = WALK_MOVES.map((m) => ({ x: at.x + m.x, y: at.y + m.y })).filter((c) =>
    inBounds(c, size) && !walls.has(c.y * size + c.x),
  );
  // Walled in on all four sides: it stays where it is.
  return options[Math.floor(rng() * options.length)] ?? at;
}

/** The first `steps` cells of a seeded random walk, starting cell included. */
export function randomWalk(start: Cell, steps: number, seed: number, size = SIZE): Cell[] {
  const rng = createRng(seed);
  const path: Cell[] = [start];
  for (let i = 0; i < steps; i++) path.push(randomStep(path[path.length - 1], rng, size));
  return path;
}

/** How many times each cell appears in the path, as a size x size grid. */
export function visitCounts(path: readonly Cell[], size = SIZE): number[][] {
  const counts = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  for (const c of path) counts[c.y][c.x] += 1;
  return counts;
}

/** Cells of the board the path has not touched yet. */
export function unvisited(path: readonly Cell[], size = SIZE): number {
  return visitCounts(path, size).flat().filter((n) => n === 0).length;
}

/** Indexes of the cells that can be reached from start by these moves, start included. */
export function reachable(start: Cell, size: number, walls: Walls, ways: readonly Cell[]): Set<number> {
  const seen = new Set([start.y * size + start.x]);
  const stack = [start];
  while (stack.length > 0) {
    const from = stack.pop()!;
    for (const m of ways) {
      const c = { x: from.x + m.x, y: from.y + m.y };
      const i = c.y * size + c.x;
      if (!inBounds(c, size) || walls.has(i) || seen.has(i)) continue;
      seen.add(i);
      stack.push(c);
    }
  }
  return seen;
}

const NAMED = 4;
const nameCells = (cells: readonly number[], size: number) =>
  cells.slice(0, NAMED).map((i) => `${i % size}, ${Math.floor(i / size)}`).join('; ') +
  (cells.length > NAMED ? ` and ${cells.length - NAMED} more` : '');

/**
 * Why no tour can exist from start, when that can be shown without searching: cells cut off, or two or
 * more dead ends. Null proves nothing either way.
 */
export function tourObstacle(start: Cell, size: number, walls: Walls, piece: Piece = 'king'): string | null {
  const moves = movesOf(piece);
  // A knight changes colour on every jump, so on an open odd board the tour must start on the corner's colour.
  if (piece === 'knight' && walls.size === 0 && size % 2 === 1 && (start.x + start.y) % 2 === 1) {
    return `No tour: a knight changes colour on every jump, and a ${size}x${size} board has one cell fewer of this start's colour.`;
  }
  const reached = reachable(start, size, walls, moves);
  const cutOff: number[] = [];
  const deadEnds: number[] = [];
  const from = start.y * size + start.x;
  for (let i = 0; i < size * size; i++) {
    if (walls.has(i) || i === from) continue;
    if (!reached.has(i)) {
      cutOff.push(i);
      continue;
    }
    const ways = moves.filter((m) => {
      const c = { x: (i % size) + m.x, y: Math.floor(i / size) + m.y };
      return inBounds(c, size) && !walls.has(c.y * size + c.x);
    }).length;
    if (ways === 1) deadEnds.push(i);
  }
  if (cutOff.length > 0) {
    return `No tour: walls cut off ${cutOff.length} ${cutOff.length === 1 ? 'cell' : 'cells'} (column, row: ${nameCells(cutOff, size)}).`;
  }
  if (deadEnds.length > 1) {
    return `No tour: ${deadEnds.length} dead ends (column, row: ${nameCells(deadEnds, size)}), and a path can finish in only one.`;
  }
  return null;
}
