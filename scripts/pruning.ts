// Runs the original move order with and without pruning from every start cell of every board size and
// writes docs/pruning.md.   npm run pruning
import { writeFileSync } from 'node:fs';
import { MAX_SIZE, MIN_SIZE, TOUR_BUDGET, solveTourStats } from '../src/walk';

const rows: string[] = [];
for (let size = MIN_SIZE; size <= MAX_SIZE; size++) {
  const starts = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size) }));
  const run = (prune: boolean) => {
    const t0 = performance.now();
    const all = starts.map((s) => solveTourStats(s, { size, order: 'fixed', prune }));
    const ms = performance.now() - t0;
    return { solved: all.filter((r) => r.path).length, back: all.reduce((n, r) => n + r.backtracks, 0), ms };
  };
  const plain = run(false);
  const pruned = run(true);
  const n = (v: number) => v.toLocaleString('en-US');
  rows.push(`| ${size}x${size} | ${starts.length} | ${plain.solved} | ${n(plain.back)} | ${pruned.solved} | ${n(pruned.back)} |`);
  console.log(`${size}: plain ${Math.round(plain.ms)} ms, pruned ${Math.round(pruned.ms)} ms`);
}

writeFileSync(
  new URL('../docs/pruning.md', import.meta.url),
  `# Pruning the search

The original move order, with and without pruning, from every start cell of every board. Pruning drops a branch when an unvisited cell can no longer be reached, or when two unvisited cells have at most one neighbour left. "Backtracks" is the total over all start cells; a start that gives up (budget ${TOUR_BUDGET.toLocaleString('en-US')} extensions) adds what it used.

| board | start cells | plain: solved | plain: backtracks | pruned: solved | pruned: backtracks |
|---|---|---|---|---|---|
${rows.join('\n')}

Regenerate with \`npm run pruning\`.
`,
);
