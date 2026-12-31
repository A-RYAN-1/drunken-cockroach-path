import './style.css';
import { draw } from './render';
import { Simulation, type Mode } from './sim';
import { currentMoveIndex, moves, summary } from './describe';
import { DEFAULT_SPEED_INDEX, SPEEDS, actionForKey, speedIndex, speedLabel, stepsPerSecond } from './replay';
import { coverExperiment, summarise } from './coverage';
import { compareSolvers, type SolverResult } from './compare';
import { createStartMap } from './start-map-view';
import { createRace } from './race-view';
import { MAX_SIZE, MIN_SIZE, SIZE, solveTourStats, tourObstacle, movesOf, type Cell, type Piece } from './walk';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const canvas = $<HTMLCanvasElement>('board');
const sizeInput = $<HTMLInputElement>('size');
const startX = $<HTMLInputElement>('start-x');
const startY = $<HTMLInputElement>('start-y');
const seedInput = $<HTMLInputElement>('seed');
const seedRow = $('seed-row');
const speed = $<HTMLInputElement>('speed');
const speedOut = $('speed-out');
const playBtn = $<HTMLButtonElement>('play');
const stepBtn = $<HTMLButtonElement>('step');
const backBtn = $<HTMLButtonElement>('back');
const scrubber = $<HTMLInputElement>('scrubber');
const scrubberOut = $('scrubber-out');
const message = $('message');
const findClosed = $<HTMLButtonElement>('find-closed');
const textView = $<HTMLDetailsElement>('text-view');
const modeInputs = document.querySelectorAll<HTMLInputElement>('input[name="mode"]');

const EXPERIMENT_RUNS = 100;
const HISTORY_LIMIT = 8;
const MAX_SEED = 2 ** 32 - 1;
const SEED_RANGE = 1_000_000;
const MAX_STEPS_PER_FRAME = 500;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const readInt = (el: HTMLInputElement, lo: number, hi: number, fallback: number) => {
  const n = Math.floor(Number(el.value));
  return Number.isFinite(n) && el.value !== '' ? clamp(n, lo, hi) : fallback;
};

type View = 'tour' | 'play' | 'walk' | 'compare';

function currentView(): View {
  const value = Array.from(modeInputs).find((i) => i.checked)?.value;
  return value === 'play' || value === 'walk' || value === 'compare' ? value : 'tour';
}

const pieceInputs = document.querySelectorAll<HTMLInputElement>('input[name="piece"]');
const currentPiece = (): Piece => (Array.from(pieceInputs).find((i) => i.checked)?.value === 'knight' ? 'knight' : 'king');

/** The simulation behind the board: Compare sits on a tour. */
function currentMode(): Mode {
  const view = currentView();
  return view === 'compare' ? 'tour' : view;
}

/** Settings live in the URL hash, so a link replays the same run. */
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const wanted = params.get('mode');
  if (wanted === 'play' || wanted === 'walk' || wanted === 'compare') modeInputs.forEach((i) => (i.checked = i.value === wanted));
  if (params.has('n')) sizeInput.value = String(clamp(Math.floor(Number(params.get('n'))) || SIZE, MIN_SIZE, MAX_SIZE));
  const size = readInt(sizeInput, MIN_SIZE, MAX_SIZE, SIZE);
  if (params.has('x')) startX.value = String(clamp(Math.floor(Number(params.get('x'))) || 0, 0, size - 1));
  if (params.has('y')) startY.value = String(clamp(Math.floor(Number(params.get('y'))) || 0, 0, size - 1));
  wantClosed = params.get('closed') === '1';
  const piece = params.get('p') === 'knight' ? 'knight' : 'king';
  pieceInputs.forEach((i) => (i.checked = i.value === piece));
  const cells = (params.get('w') ?? '').split('.').filter(Boolean).map(Number);
  // At least one cell stays open, or there is nowhere to stand.
  walls = new Set(cells.filter((i) => Number.isInteger(i) && i >= 0 && i < size * size).slice(0, size * size - 1));
  wallSize = size;
  if (params.has('seed')) seedInput.value = String(clamp(Math.floor(Number(params.get('seed'))) || 0, 0, MAX_SEED));
}

function writeHash(sim: Simulation, view: View) {
  const { start, seed } = sim.settings;
  const params = new URLSearchParams({ mode: view, n: String(sim.size), x: String(start.x), y: String(start.y) });
  if (view === 'walk' || view === 'compare') params.set('seed', String(seed));
  if (view === 'tour' && sim.settings.closed) params.set('closed', '1');
  if (view !== 'walk' && currentPiece() === 'knight') params.set('p', 'knight');
  if (walls.size) params.set('w', [...walls].sort((a, b) => a - b).join('.'));
  history.replaceState(null, '', `#${params}`);
}

let sim: Simulation;
let running = false;
let timer = 0;
let lastFrame = 0;
let owed = 0;
/** Set by the button and by a shared link; any change to the board clears it. */
let wantClosed = false;
/** Blocked cells of the current board; they go with the size, so a new size clears them. */
let walls = new Set<number>();
let wallSize = 0;
/** Where the keyboard is while walls are being edited; null when they are not. */
let cursor: Cell | null = null;

function build() {
  stop();
  const size = readInt(sizeInput, MIN_SIZE, MAX_SIZE, SIZE);
  sizeInput.value = String(size);
  startX.max = startY.max = String(size - 1);
  if (wallSize !== size) {
    if (wallSize) walls = new Set();
    wallSize = size;
    cursor = cursor && { x: 0, y: 0 };
  }
  const start = { x: readInt(startX, 0, size - 1, 0), y: readInt(startY, 0, size - 1, 0) };
  // A start on a wall (typed, or from a link) moves to the next open cell.
  if (walls.has(start.y * size + start.x)) {
    let i = start.y * size + start.x;
    while (walls.has(i)) i = (i + 1) % (size * size);
    start.x = i % size;
    start.y = Math.floor(i / size);
  }
  sim = new Simulation({
    mode: currentMode(),
    walls,
    piece: currentPiece(),
    start,
    seed: readInt(seedInput, 0, MAX_SEED, 1),
    size,
    closed: wantClosed && currentView() === 'tour',
  });
  startX.value = String(sim.settings.start.x);
  startY.value = String(sim.settings.start.y);
  const view = currentView();
  document.body.dataset.mode = view;
  seedRow.hidden = view === 'tour' || view === 'play';
  backBtn.textContent = view === 'play' ? 'Undo' : 'Back';
  // While playing, the warning sits under the board, where a phone can see it.
  if (view === 'play') canvas.after(message);
  else findClosed.before(message);
  writeHash(sim, view);
  $('clear-walls').hidden = walls.size === 0;
  $('wall-count').textContent = walls.size === 0 ? '' : `${walls.size} ${walls.size === 1 ? 'wall' : 'walls'}`;
  refresh();
  if (view === 'compare') renderCompare();
  else race.stop();
}

const fmtMs = (ms: number) => (ms < 0.1 ? 'under 0.1 ms' : ms < 10 ? `${ms.toFixed(1)} ms` : `${Math.round(ms)} ms`);
const fmtCount = (n: number) => n.toLocaleString('en-US');

function solverCard(r: SolverResult, best: boolean): HTMLElement {
  const card = document.createElement('article');
  card.className = 'card solver';
  const head = document.createElement('div');
  head.className = 'solver-head';
  const title = document.createElement('h3');
  title.textContent = r.label;
  head.append(title);
  if (best) head.append(chip('Fewest backtracks', 'chip-good'));
  if (r.moves === null) head.append(chip('Gave up', 'chip-bad'));
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = r.note;
  const facts = document.createElement('dl');
  facts.className = 'facts';
  const gaveUp = r.id === 'walk' ? 'not covered in time' : 'gave up';
  const rows: [string, string][] = [
    [r.id === 'walk' ? 'Steps to cover' : 'Moves', r.moves === null ? gaveUp : fmtCount(r.moves)],
    ['Backtracks', r.backtracks === null ? 'none, never backs out' : fmtCount(r.backtracks)],
    ['Time', fmtMs(r.ms)],
  ];
  if (r.closed !== null) rows.splice(1, 0, ['Ends', r.closed ? 'next to its start (closed)' : 'away from its start (open)']);
  for (const [label, value] of rows) {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    row.append(dt, dd);
    facts.append(row);
  }
  card.append(head, note, facts);
  return card;
}

function chip(text: string, kind: string): HTMLElement {
  const el = document.createElement('span');
  el.className = `chip ${kind}`;
  el.textContent = text;
  return el;
}

const showStartMap = createStartMap(
  { grid: $('map-grid'), summary: $('map-summary'), readout: $('map-readout'), legend: $('map-legend'), prune: $<HTMLInputElement>('map-prune') },
  (start) => {
    startX.value = String(start.x);
    startY.value = String(start.y);
    rebuild();
  },
);

const race = createRace({
  play: $<HTMLButtonElement>('race-play'),
  scrubber: $<HTMLInputElement>('race-scrubber'),
  boards: [$<HTMLCanvasElement>('race-fixed'), $<HTMLCanvasElement>('race-warnsdorff')],
  counts: [$('race-fixed-count'), $('race-warnsdorff-count')],
});

const boardName = () => `${sim.size}x${sim.size}${sim.piece === 'knight' ? ' knight' : ''}${walls.size ? ` with ${walls.size} walls` : ''}`;

function renderCompare() {
  const { start, seed } = sim.settings;
  const c = compareSolvers(start, sim.size, seed, undefined, walls, sim.piece);
  $('cmp-summary').textContent = `Board ${boardName()}, start ${start.x}, ${start.y}, seed ${seed}.`;
  $('cmp-cards').replaceChildren(...c.results.map((r) => solverCard(r, c.best.includes(r.id))));
  showStartMap(sim.size, start, walls, sim.piece);
  race.show(start, sim.size, walls, sim.piece);
}

function redraw() {
  if (currentView() === 'compare') return;
  draw(canvas, {
    size: sim.size,
    path: sim.path,
    current: sim.current,
    closed: sim.closed,
    settings: sim.settings,
    targets: sim.targets,
    walls,
    cursor,
  });
}

function refresh() {
  redraw();
  canvas.setAttribute('aria-label', summary(sim));
  if (textView.open) renderText();
  $('stat-steps').textContent = String(sim.steps);
  $('stat-cells').textContent = `${sim.visitedCells} / ${sim.openCells}`;
  $('stat-pos').textContent = `${sim.current.x}, ${sim.current.y}`;
  $('stat-cover').textContent = sim.coveredAt === null ? '-' : String(sim.coveredAt);
  if (sim.settings.mode === 'play' && sim.done) showCallout('success', `You visited every cell in ${sim.steps} moves. ${endNote(sim.closed)}`);
  else if (sim.stuck) showCallout('error', 'No tour can finish from here: a cell is cut off, or two cells are dead ends. Undo a move.');
  else if (sim.unsolvable) showCallout('error', tourObstacle(sim.settings.start, sim.size, walls, sim.piece) ?? (sim.settings.closed ? 'No closed tour was found within the search budget.' : 'No path through every cell was found from this start.'));
  else if (sim.done) showCallout('success', `Done: every cell visited in ${sim.steps} steps. ${endNote(sim.closed)}${searchNote()}`);
  else showCallout(null, '');
  // Offered once a tour has finished open, so there is something to improve on.
  findClosed.hidden = !(currentView() === 'tour' && sim.done && !sim.closed && !sim.unsolvable);
  playBtn.textContent = running ? 'Pause' : sim.steps > 0 ? 'Resume' : 'Start';
  playBtn.disabled = sim.done;
  stepBtn.disabled = sim.done;
  backBtn.disabled = sim.steps === 0;
  scrubber.max = String(sim.generated);
  scrubber.value = String(sim.steps);
  scrubber.setAttribute('aria-valuetext', `Step ${sim.steps} of ${sim.generated}`);
  scrubberOut.textContent = `${sim.steps} / ${sim.generated}`;
}

const endNote = (closed: boolean) =>
  closed ? 'A closed tour: it ends one move from its start.' : 'An open tour: it ends away from its start.';

function searchNote() {
  const found = sim.search;
  if (!found) return '';
  const first = solveTourStats(sim.settings.start, { size: sim.size, walls, piece: sim.piece }).backtracks;
  const loop = found.via
    ? ` The search from this start ran out, so this walks a loop found from ${found.via.x}, ${found.via.y}.`
    : '';
  return ` The search backed out ${fmtCount(found.backtracks)} times; the first tour took ${fmtCount(first)}.${loop}`;
}

function showCallout(kind: 'error' | 'success' | null, text: string) {
  message.hidden = kind === null;
  message.className = kind ? `callout callout-${kind}` : 'callout';
  message.textContent = text;
}

function renderText() {
  $('text-summary').textContent = summary(sim);
  const list = $('text-moves');
  const current = currentMoveIndex(sim);
  list.replaceChildren(
    ...moves(sim).map((text, i) => {
      const li = document.createElement('li');
      li.textContent = text;
      if (i === current) {
        li.setAttribute('aria-current', 'step');
        li.className = 'current-move';
      }
      return li;
    }),
  );
  const row = list.querySelector<HTMLElement>('.current-move');
  if (row) list.scrollTop = row.offsetTop - list.offsetTop - list.clientHeight / 2;
}

function stop() {
  running = false;
  cancelAnimationFrame(timer);
}

function frame(now: number) {
  if (!running) return;
  owed += ((now - lastFrame) / 1000) * stepsPerSecond(Number(speed.value));
  lastFrame = now;
  const due = Math.min(Math.floor(owed), MAX_STEPS_PER_FRAME);
  owed -= Math.floor(owed);
  for (let i = 0; i < due; i++) if (!sim.step()) break;
  if (sim.done) running = false;
  refresh();
  if (running) timer = requestAnimationFrame(frame);
}

function toggle() {
  if (sim.done || sim.settings.mode === 'play') return;
  if (running) {
    stop();
    refresh();
    return;
  }
  running = true;
  lastFrame = performance.now();
  owed = 0;
  refresh();
  timer = requestAnimationFrame(frame);
}

interface HistoryRow {
  board: string;
  start: string;
  seeds: string;
  cells: string[];
}
const experiments: HistoryRow[] = [];

function renderHistory() {
  const body = document.querySelector('#exp-table tbody');
  if (!body) return;
  body.replaceChildren(
    ...experiments.map((row) => {
      const tr = document.createElement('tr');
      [row.board, row.start, row.seeds, ...row.cells].forEach((text) => {
        const td = document.createElement('td');
        td.textContent = text;
        tr.append(td);
      });
      return tr;
    }),
  );
  $('exp-table').hidden = experiments.length === 0;
  $('exp-empty').hidden = experiments.length > 0;
}

$('run-exp').addEventListener('click', () => {
  const { start } = sim.settings;
  const first = sim.settings.seed;
  const stats = summarise(coverExperiment(start, first, EXPERIMENT_RUNS, sim.size, undefined, walls));
  const fmt = (n: number) => String(Math.round(n));
  experiments.unshift({
    board: boardName(),
    start: `${start.x}, ${start.y}`,
    seeds: `${first} to ${first + EXPERIMENT_RUNS - 1}`,
    cells: stats ? [stats.min, stats.median, stats.mean, stats.max].map(fmt) : ['-', '-', '-', '-'],
  });
  experiments.length = Math.min(experiments.length, HISTORY_LIMIT);
  renderHistory();
});
$('clear-exp').addEventListener('click', () => {
  experiments.length = 0;
  renderHistory();
});

playBtn.addEventListener('click', toggle);
stepBtn.addEventListener('click', () => {
  stop();
  sim.step();
  refresh();
});
backBtn.addEventListener('click', () => {
  stop();
  sim.back();
  refresh();
});
scrubber.addEventListener('input', () => {
  stop();
  sim.seek(Number(scrubber.value));
  refresh();
});
$('reset').addEventListener('click', build);
findClosed.addEventListener('click', () => {
  wantClosed = true;
  build();
  sim.seek(sim.generated);
  refresh();
});
$('copy-link').addEventListener('click', () => {
  navigator.clipboard.writeText(location.href).then(
    () => showCallout('success', 'Link copied. It opens this comparison.'),
    () => showCallout('error', 'Could not copy. Copy the address bar instead.'),
  );
});
$('new-seed').addEventListener('click', () => {
  seedInput.value = String(Math.floor(Math.random() * SEED_RANGE));
  build();
});
/** A new board or start is a new question: back to the first tour. */
function rebuild() {
  wantClosed = false;
  build();
}
modeInputs.forEach((i) => i.addEventListener('change', rebuild));
pieceInputs.forEach((i) => i.addEventListener('change', rebuild));
[sizeInput, startX, startY, seedInput].forEach((i) => i.addEventListener('change', rebuild));
function showSpeed() {
  speedOut.textContent = speedLabel(Number(speed.value));
  speed.setAttribute('aria-valuetext', speedLabel(Number(speed.value)));
}
speed.addEventListener('input', showSpeed);
function play(x: number, y: number) {
  if (sim.move({ x, y })) refresh();
}

function toggleWall(c: Cell) {
  cursor = c;
  const i = c.y * sim.size + c.x;
  if (c.x === sim.settings.start.x && c.y === sim.settings.start.y) {
    showCallout('error', 'The cockroach starts there. Move the start first.');
    redraw();
    return;
  }
  walls = new Set(walls);
  if (!walls.delete(i)) walls.add(i);
  rebuild();
}

$('edit-walls').addEventListener('click', () => {
  cursor = cursor ? null : { ...sim.settings.start };
  $('edit-walls').setAttribute('aria-pressed', String(cursor !== null));
  $('edit-walls').textContent = cursor ? 'Done editing' : 'Edit walls';
  $('wall-hint').hidden = cursor === null;
  // On a phone the button is below the board it edits.
  if (cursor) canvas.scrollIntoView({ block: 'nearest' });
  redraw();
});
$('clear-walls').addEventListener('click', () => {
  walls = new Set();
  rebuild();
});

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = clamp(Math.floor(((e.clientX - r.left) / r.width) * sim.size), 0, sim.size - 1);
  const y = clamp(Math.floor(((e.clientY - r.top) / r.height) * sim.size), 0, sim.size - 1);
  if (cursor) {
    toggleWall({ x, y });
    return;
  }
  // In play a click moves; before the first move, a cell out of reach picks the start instead.
  if (sim.settings.mode === 'play' && (sim.generated > 0 || sim.targets.some((c) => c.x === x && c.y === y))) {
    play(x, y);
    return;
  }
  if (walls.has(y * sim.size + x)) return;
  startX.value = String(x);
  startY.value = String(y);
  rebuild();
});
textView.addEventListener('toggle', () => textView.open && renderText());
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
const DIAGONALS: Record<string, [number, number]> = { q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1] };
canvas.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (cursor) {
    const step = ARROWS[e.key];
    if (step) {
      cursor = { x: clamp(cursor.x + step[0], 0, sim.size - 1), y: clamp(cursor.y + step[1], 0, sim.size - 1) };
      redraw();
      canvas.setAttribute('aria-label', `Editing walls, column ${cursor.x}, row ${cursor.y}, ${walls.has(cursor.y * sim.size + cursor.x) ? 'a wall' : 'open'}`);
    } else if (e.key === 'Enter' || e.key === ' ') toggleWall(cursor);
    else return;
    e.preventDefault();
    return;
  }
  const playing = sim.settings.mode === 'play';
  const arrow = ARROWS[e.key];
  // A knight's eight jumps are keys 1 to 8, clockwise from the upper left.
  const jump = playing && sim.piece === 'knight' ? movesOf('knight')[Number(e.key) - 1] : undefined;
  const step = playing && sim.piece === 'king' ? (arrow ?? DIAGONALS[e.key.toLowerCase()]) : undefined;
  const way: [number, number] | undefined = jump ? [jump.x, jump.y] : step;
  if (way) play(sim.current.x + way[0], sim.current.y + way[1]);
  else if (playing && e.key === 'Backspace') backBtn.click();
  else if (arrow) {
    // The start steps over walls; with only walls ahead it stays.
    let { x, y } = sim.settings.start;
    do {
      x += arrow[0];
      y += arrow[1];
    } while (walls.has(y * sim.size + x) && x >= 0 && y >= 0 && x < sim.size && y < sim.size);
    if (x < 0 || y < 0 || x >= sim.size || y >= sim.size) return e.preventDefault();
    startX.value = String(x);
    startY.value = String(y);
    rebuild();
  } else if (e.key === 'Enter' || e.key === ' ') toggle();
  else return;
  e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  const action = actionForKey(e.key);
  const target = e.target as HTMLElement;
  if (!action || currentView() === 'compare' || e.ctrlKey || e.metaKey || e.altKey || target.closest('input, select, textarea')) return;
  if (action === 'back') backBtn.click();
  else if (action === 'forward') stepBtn.click();
  else if (action === 'start' || action === 'end') {
    stop();
    sim.seek(action === 'start' ? 0 : sim.generated);
    refresh();
  } else {
    speed.value = String(speedIndex(Number(speed.value) + (action === 'faster' ? 1 : -1)));
    showSpeed();
  }
  e.preventDefault();
});
window.addEventListener('hashchange', () => {
  readHash();
  build();
});
window.addEventListener('resize', () => {
  redraw();
  if (currentView() === 'compare') race.redraw();
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  redraw();
  if (currentView() === 'compare') race.redraw();
});

readHash();
speed.max = String(SPEEDS.length - 1);
speed.value = String(DEFAULT_SPEED_INDEX);
showSpeed();
build();
