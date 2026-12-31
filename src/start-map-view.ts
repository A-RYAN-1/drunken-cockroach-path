import { LEVELS, compact, describeStart, level, solveStarts, summariseStarts, type StartResult } from './start-map';
import { NO_WALLS, type Cell, type Piece, type Walls } from './walk';

/** Longest stretch of solving between two paints; one hard cell can still take about 60 ms. */
const SLICE_MS = 12;
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

interface Elements {
  grid: HTMLElement;
  summary: HTMLElement;
  readout: HTMLElement;
  legend: HTMLElement;
  /** Ticked: the map is solved with pruning. */
  prune: HTMLInputElement;
}

/** The grid of start cells on the Compare view. Returns a function that shows a board size and the chosen start. */
export function createStartMap({ grid, summary, readout, legend, prune }: Elements, onPick: (start: Cell) => void) {
  const solved = new Map<string, StartResult[]>();
  const key = () => `${piece} ${size}${prune.checked ? 'p' : ''}:${[...walls].sort((a, b) => a - b).join('.')}`;
  let walls: Walls = NO_WALLS;
  let piece: Piece = 'king';
  let shown = '';
  let size = 0;
  let selected = 0;
  let timer = 0;

  legend.replaceChildren(
    ...LEVELS.map((label, i) => legendItem(`heat-${i}`, label)),
    legendItem('heat-gave-up', 'Gave up', 'x'),
  );

  const cells = () => Array.from(grid.children) as HTMLButtonElement[];
  const indexOf = (target: EventTarget | null) => cells().indexOf(target as HTMLButtonElement);

  function paint(button: HTMLButtonElement, result: StartResult) {
    button.className = `map-cell ${result.wall ? 'map-wall' : result.gaveUp ? 'heat-gave-up' : `heat-${level(result.backtracks)}`}`;
    button.disabled = !!result.wall;
    button.dataset.mark = result.wall ? '' : result.gaveUp ? 'x' : compact(result.backtracks);
    button.setAttribute('aria-label', describeStart(result));
  }

  function showReadout(index: number) {
    const result = solved.get(key())?.[index];
    readout.textContent = result ? `${describeStart(result)}.` : '';
  }

  function build() {
    clearTimeout(timer);
    grid.style.setProperty('--n', String(size));
    grid.replaceChildren(
      ...Array.from({ length: size * size }, (_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'map-cell';
        button.setAttribute('aria-label', `Start ${i % size}, ${Math.floor(i / size)}: working`);
        return button;
      }),
    );
    const known = solved.get(key());
    const pruning = prune.checked;
    if (known) {
      cells().forEach((button, i) => paint(button, known[i]));
      summary.textContent = summariseStarts(known, pruning);
      return;
    }
    summary.textContent = 'Solving from every start cell...';
    const buttons = cells();
    const queue = solveStarts(size, pruning, walls, piece);
    const results: StartResult[] = [];
    const slice = () => {
      const until = performance.now() + SLICE_MS;
      while (performance.now() < until) {
        const next = queue.next();
        if (next.done) {
          solved.set(key(), results);
          summary.textContent = summariseStarts(results, pruning);
          showReadout(selected);
          return;
        }
        paint(buttons[results.length], next.value);
        results.push(next.value);
      }
      timer = window.setTimeout(slice);
    };
    timer = window.setTimeout(slice);
  }

  grid.addEventListener('click', (e) => {
    const i = indexOf(e.target);
    if (i >= 0) onPick({ x: i % size, y: Math.floor(i / size) });
  });
  // One tab stop for the whole grid; the arrow keys move inside it.
  grid.addEventListener('keydown', (e) => {
    const arrow = ARROWS[e.key];
    const i = indexOf(e.target);
    if (!arrow || i < 0) return;
    e.preventDefault();
    const x = (i % size) + arrow[0];
    const y = Math.floor(i / size) + arrow[1];
    if (x >= 0 && y >= 0 && x < size && y < size) cells()[y * size + x].focus();
  });
  for (const event of ['pointerover', 'focusin']) {
    grid.addEventListener(event, (e) => indexOf(e.target) >= 0 && showReadout(indexOf(e.target)));
  }
  for (const event of ['pointerleave', 'focusout']) grid.addEventListener(event, () => showReadout(selected));

  function mark() {
    cells().forEach((button, i) => {
      button.tabIndex = i === selected ? 0 : -1;
      button.setAttribute('aria-pressed', String(i === selected));
    });
    showReadout(selected);
  }

  prune.addEventListener('change', () => {
    shown = key();
    build();
    mark();
  });

  return (newSize: number, start: Cell, newWalls: Walls = NO_WALLS, newPiece: Piece = 'king') => {
    size = newSize;
    walls = newWalls;
    piece = newPiece;
    if (key() !== shown) {
      shown = key();
      build();
    }
    selected = start.y * size + start.x;
    mark();
  };
}

function legendItem(kind: string, label: string, mark = ''): HTMLElement {
  const item = document.createElement('li');
  const swatch = document.createElement('span');
  swatch.className = `map-swatch ${kind}`;
  swatch.setAttribute('aria-hidden', 'true');
  swatch.textContent = mark;
  item.append(swatch, label);
  return item;
}
