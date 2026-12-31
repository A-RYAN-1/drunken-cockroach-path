import {
  NO_WALLS,
  SIZE,
  movesOf,
  WALK_MOVES,
  reachable,
  canStillFinish,
  createRng,
  inBounds,
  isClosedTour,
  randomStep,
  solveClosedTour,
  solveTour,
  visitCounts,
  type Cell,
  type ClosedTour,
  type Piece,
  type Walls,
} from './walk';

export type Mode = 'tour' | 'walk' | 'play';

export interface Settings {
  mode: Mode;
  start: Cell;
  seed: number;
  /** Cells per side; defaults to the 8x8 board. */
  size?: number;
  /** In tour mode, look for a tour that ends one move from its start. */
  closed?: boolean;
  walls?: Walls;
  /** How tour and play move; the king by default. The walk has its own four steps. */
  piece?: Piece;
}

/**
 * One run of the cockroach, with a cursor that can move both ways. In "tour"
 * mode the whole path is solved up front; in "walk" mode each new step is drawn
 * from the seeded generator the first time the cursor reaches it, so the same
 * settings always give the same walk and stepping back never changes it. In
 * "play" mode the visitor chooses each step, so back undoes and step redoes.
 */
export class Simulation {
  readonly settings: Settings;
  /** True when the tour mode has no path from the start cell. */
  readonly unsolvable: boolean;
  /** Cells per side of this run's board. */
  readonly size: number;
  readonly walls: Walls;
  readonly piece: Piece;
  /** Cells the walk can ever stand on; walls may shut some off. */
  private readonly target: number;
  /** What the closed-tour search cost; null unless one was asked for. */
  readonly search: ClosedTour | null;
  private readonly rng: () => number;
  /** Every cell that exists so far, start included. */
  private readonly trace: Cell[];
  private position = 0;
  private covered: number | null = null;
  private readonly seen: Uint8Array;
  private distinct = 1;

  constructor(settings: Settings) {
    this.settings = settings;
    this.size = settings.size ?? SIZE;
    this.walls = settings.walls ?? NO_WALLS;
    this.piece = settings.piece ?? 'king';
    this.target = reachable(settings.start, this.size, this.walls, WALK_MOVES).size;
    this.rng = createRng(settings.seed);
    const touring = settings.mode === 'tour';
    this.search = touring && settings.closed ? solveClosedTour(settings.start, this.size, undefined, this.walls, this.piece) : null;
    const tour = this.search ? this.search.path : touring ? solveTour(settings.start, { size: this.size, walls: this.walls, piece: this.piece }) : null;
    this.unsolvable = settings.mode === 'tour' && tour === null;
    this.trace = tour ?? [settings.start];
    this.seen = new Uint8Array(this.size ** 2);
    this.seen[settings.start.y * this.size + settings.start.x] = 1;
  }

  /** Cells that are not walls. */
  get openCells(): number {
    return this.size ** 2 - this.walls.size;
  }

  /** Steps shown so far (the start cell is step 0). */
  get steps(): number {
    return this.position;
  }

  /** How many steps exist: the whole tour, or the walk generated so far. */
  get generated(): number {
    return this.trace.length - 1;
  }

  /** Every step that exists, including the ones after the cursor. */
  get fullPath(): readonly Cell[] {
    return this.trace;
  }

  /** Cells visited up to the cursor, start included. */
  get path(): Cell[] {
    return this.position === this.generated ? this.trace : this.trace.slice(0, this.position + 1);
  }

  get current(): Cell {
    return this.trace[this.position];
  }

  /** Step at which a walk first stood on every cell, once the cursor has reached it; null before (and in tour mode). */
  get coveredAt(): number | null {
    return this.covered !== null && this.covered <= this.position ? this.covered : null;
  }

  /** A tour is finished on its last cell, a played path once it fills the board; a walk never finishes. */
  get done(): boolean {
    if (this.settings.mode === 'play') return this.position === this.openCells - 1;
    return this.settings.mode === 'tour' && this.position === this.generated;
  }

  /** Cells the visitor may move to next: one move of the piece away and not yet visited. Empty outside play. */
  get targets(): Cell[] {
    if (this.settings.mode !== 'play') return [];
    const { x, y } = this.current;
    const path = this.path;
    return movesOf(this.piece).map((m) => ({ x: x + m.x, y: y + m.y })).filter(
      (c) => inBounds(c, this.size) && !this.walls.has(c.y * this.size + c.x) && !path.some((p) => p.x === c.x && p.y === c.y),
    );
  }

  /** True when the path played so far can no longer visit every cell; false is not a promise that it can. */
  get stuck(): boolean {
    if (this.settings.mode !== 'play' || this.done) return false;
    const visited = visitCounts(this.path, this.size).map((row) => row.map((n) => n > 0));
    for (const i of this.walls) visited[Math.floor(i / this.size)][i % this.size] = true;
    return !canStillFinish(this.current, visited, this.size, movesOf(this.piece));
  }

  /** Plays one move, dropping anything that was undone. False when the cell is not a legal move. */
  move(to: Cell): boolean {
    if (!this.targets.some((c) => c.x === to.x && c.y === to.y)) return false;
    this.trace.length = this.position + 1;
    this.trace.push(to);
    this.position++;
    return true;
  }

  /** True when the cursor is on the last cell of a tour that ends one move from its start. */
  get closed(): boolean {
    return this.done && !this.unsolvable && isClosedTour(this.trace, this.piece);
  }

  get visitedCells(): number {
    return visitCounts(this.path, this.size).flat().filter((n) => n > 0).length;
  }

  /** One step forward: along the steps that exist, else a new walk step. False when there is none. */
  step(): boolean {
    if (this.done || (this.settings.mode === 'play' && this.position === this.generated)) return false;
    if (this.position === this.generated) this.extend();
    this.position++;
    return true;
  }

  /** One step back. False at the start. */
  back(): boolean {
    if (this.position === 0) return false;
    this.position--;
    return true;
  }

  /** Moves the cursor to a step, clamped to the steps that exist, and returns where it ended. */
  seek(target: number): number {
    const to = Math.min(this.generated, Math.max(0, Math.floor(target) || 0));
    this.position = to;
    return to;
  }

  private extend(): void {
    const next = randomStep(this.trace[this.trace.length - 1], this.rng, this.size, this.walls);
    this.trace.push(next);
    const i = next.y * this.size + next.x;
    if (!this.seen[i]) {
      this.seen[i] = 1;
      this.distinct++;
      if (this.distinct === this.target) this.covered = this.generated;
    }
  }
}
