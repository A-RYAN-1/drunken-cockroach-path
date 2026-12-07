import './style.css';
import { draw } from './render';
import { Simulation, type Mode } from './sim';
import { currentMoveIndex, moves, summary } from './describe';
import { DEFAULT_SPEED_INDEX, SPEEDS, actionForKey, speedIndex, speedLabel, stepsPerSecond } from './replay';
import { coverExperiment, summarise } from './coverage';
import { MAX_SIZE, MIN_SIZE, SIZE } from './walk';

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

function currentMode(): Mode {
  return Array.from(modeInputs).find((i) => i.checked)?.value === 'walk' ? 'walk' : 'tour';
}

/** Settings live in the URL hash, so a link replays the same run. */
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get('mode') === 'walk') modeInputs.forEach((i) => (i.checked = i.value === 'walk'));
  if (params.has('n')) sizeInput.value = String(clamp(Math.floor(Number(params.get('n'))) || SIZE, MIN_SIZE, MAX_SIZE));
  const size = readInt(sizeInput, MIN_SIZE, MAX_SIZE, SIZE);
  if (params.has('x')) startX.value = String(clamp(Math.floor(Number(params.get('x'))) || 0, 0, size - 1));
  if (params.has('y')) startY.value = String(clamp(Math.floor(Number(params.get('y'))) || 0, 0, size - 1));
  if (params.has('seed')) seedInput.value = String(clamp(Math.floor(Number(params.get('seed'))) || 0, 0, MAX_SEED));
}

function writeHash(sim: Simulation) {
  const { mode, start, seed } = sim.settings;
  const params = new URLSearchParams({ mode, n: String(sim.size), x: String(start.x), y: String(start.y) });
  if (mode === 'walk') params.set('seed', String(seed));
  history.replaceState(null, '', `#${params}`);
}

let sim: Simulation;
let running = false;
let timer = 0;
let lastFrame = 0;
let owed = 0;

function build() {
  stop();
  const size = readInt(sizeInput, MIN_SIZE, MAX_SIZE, SIZE);
  sizeInput.value = String(size);
  startX.max = startY.max = String(size - 1);
  sim = new Simulation({
    mode: currentMode(),
    start: { x: readInt(startX, 0, size - 1, 0), y: readInt(startY, 0, size - 1, 0) },
    seed: readInt(seedInput, 0, MAX_SEED, 1),
    size,
  });
  startX.value = String(sim.settings.start.x);
  startY.value = String(sim.settings.start.y);
  seedRow.hidden = sim.settings.mode !== 'walk';
  writeHash(sim);
  refresh();
}

function refresh() {
  draw(canvas, sim);
  canvas.setAttribute('aria-label', summary(sim));
  if (textView.open) renderText();
  $('stat-steps').textContent = String(sim.steps);
  $('stat-cells').textContent = `${sim.visitedCells} / ${sim.size ** 2}`;
  $('stat-pos').textContent = `${sim.current.x}, ${sim.current.y}`;
  $('stat-cover').textContent = sim.coveredAt === null ? '-' : String(sim.coveredAt);
  if (sim.unsolvable) showCallout('error', 'No path through every cell was found from this start.');
  else if (sim.done) showCallout('success', `Done: every cell visited in ${sim.steps} steps.`);
  else showCallout(null, '');
  playBtn.textContent = running ? 'Pause' : sim.steps > 0 ? 'Resume' : 'Start';
  playBtn.disabled = sim.done;
  stepBtn.disabled = sim.done;
  backBtn.disabled = sim.steps === 0;
  scrubber.max = String(sim.generated);
  scrubber.value = String(sim.steps);
  scrubber.setAttribute('aria-valuetext', `Step ${sim.steps} of ${sim.generated}`);
  scrubberOut.textContent = `${sim.steps} / ${sim.generated}`;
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
  if (sim.done) return;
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
  size: number;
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
      [`${row.size}x${row.size}`, row.start, row.seeds, ...row.cells].forEach((text) => {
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
  const stats = summarise(coverExperiment(start, first, EXPERIMENT_RUNS, sim.size));
  const fmt = (n: number) => String(Math.round(n));
  experiments.unshift({
    size: sim.size,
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
$('new-seed').addEventListener('click', () => {
  seedInput.value = String(Math.floor(Math.random() * SEED_RANGE));
  build();
});
modeInputs.forEach((i) => i.addEventListener('change', build));
[sizeInput, startX, startY, seedInput].forEach((i) => i.addEventListener('change', build));
function showSpeed() {
  speedOut.textContent = speedLabel(Number(speed.value));
  speed.setAttribute('aria-valuetext', speedLabel(Number(speed.value)));
}
speed.addEventListener('input', showSpeed);
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  startX.value = String(clamp(Math.floor(((e.clientX - r.left) / r.width) * sim.size), 0, sim.size - 1));
  startY.value = String(clamp(Math.floor(((e.clientY - r.top) / r.height) * sim.size), 0, sim.size - 1));
  build();
});
textView.addEventListener('toggle', () => textView.open && renderText());
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
canvas.addEventListener('keydown', (e) => {
  const arrow = ARROWS[e.key];
  if (arrow) {
    startX.value = String(clamp(sim.settings.start.x + arrow[0], 0, sim.size - 1));
    startY.value = String(clamp(sim.settings.start.y + arrow[1], 0, sim.size - 1));
    build();
  } else if (e.key === 'Enter' || e.key === ' ') toggle();
  else return;
  e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  const action = actionForKey(e.key);
  const target = e.target as HTMLElement;
  if (!action || e.ctrlKey || e.metaKey || e.altKey || target.closest('input, select, textarea')) return;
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
window.addEventListener('resize', () => draw(canvas, sim));
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw(canvas, sim));

readHash();
speed.max = String(SPEEDS.length - 1);
speed.value = String(DEFAULT_SPEED_INDEX);
showSpeed();
build();
