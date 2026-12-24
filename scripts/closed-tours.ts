// Counts how many start cells give a closed tour (one that ends a move from its start) on every
// board size and writes docs/closed-tours.md.   npm run closed-tours
import { writeFileSync } from 'node:fs';
import { MAX_SIZE, MIN_SIZE, TOUR_BUDGET, isClosedTour, solveTour } from '../src/walk';

const ORDERS = ['warnsdorff', 'fixed', 'auto'] as const;
const cells: string[][] = [];
const sizesWithout: number[] = [];

for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
  const starts = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size) }));
  let any = false;
  const counts = ORDERS.map((order) => {
    const tours = starts.map((s) => solveTour(s, { size, order })).filter((t) => t !== null);
    const closed = tours.filter(isClosedTour).length;
    any ||= closed > 0;
    return `${closed} of ${tours.length}`;
  });
  if (!any) sizesWithout.push(size);
  cells.push([`${size}x${size}`, String(starts.length), ...counts]);
}

const table = [
  '| board | start cells | Warnsdorff | original order | the page (original, then Warnsdorff) |',
  '|---|---|---|---|---|',
  ...cells.map((row) => `| ${row.join(' | ')} |`),
].join('\n');

const existence = sizesWithout.length
  ? `No order found a closed tour on ${sizesWithout.map((s) => `${s}x${s}`).join(', ')}; that does not prove there is none.`
  : 'Every size in the table has at least one.';

writeFileSync(
  new URL('../docs/closed-tours.md', import.meta.url),
  `# Closed tours

A tour is closed when its last cell is one move (any of the eight directions) from its first, so it could be walked as a loop. The table counts, for every start cell of every board, how many of the tours each move order found are closed.

${table}

"2 of 63" means 63 start cells gave a tour within the budget of ${TOUR_BUDGET.toLocaleString('en-US')} extensions and 2 of those tours are closed.

- **An open result is about the search, not the board.** Each order returns the first tour it finds and does not aim to finish next to its start.
- **One closed tour is enough for the whole board.** It is a loop, so it can be started from any of its cells. ${existence}

The search is deterministic, so the counts repeat exactly. Regenerate: \`npm run closed-tours\`.
`,
);
console.log(table);
