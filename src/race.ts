import { NO_WALLS, TOUR_BUDGET, solveTourStats, type Cell, type Piece } from './walk';

export type RaceOrder = 'fixed' | 'warnsdorff';

/** One search, kept as the order it put cells on the path (a cell) and took them off (null). */
export function recordSearch(start: Cell, size: number, order: RaceOrder, budget = TOUR_BUDGET, walls = NO_WALLS, piece: Piece = 'king'): (Cell | null)[] {
  const events: (Cell | null)[] = [];
  solveTourStats(start, { size, order, budget, walls, piece, onMove: (cell) => events.push(cell) });
  return events;
}

/** The path and the dead ends after the first `n` events of a recorded search. */
export class Lane {
  path: Cell[];
  backtracks = 0;
  private cursor = 0;

  constructor(
    private readonly start: Cell,
    readonly events: readonly (Cell | null)[],
  ) {
    this.path = [start];
  }

  seek(n: number): void {
    const to = Math.min(n, this.events.length);
    if (to < this.cursor) {
      this.path = [this.start];
      this.backtracks = 0;
      this.cursor = 0;
    }
    for (; this.cursor < to; this.cursor++) {
      const cell = this.events[this.cursor];
      if (cell) this.path.push(cell);
      else {
        this.path.pop();
        this.backtracks++;
      }
    }
  }
}
