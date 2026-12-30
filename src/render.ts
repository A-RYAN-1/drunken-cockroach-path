import { visitCounts, type Cell } from './walk';
import type { Simulation } from './sim';

/** What a board needs to be drawn: a run of the simulation, or one side of the race. */
type Board = Pick<Simulation, 'size' | 'path' | 'current' | 'closed'> & {
  settings: Pick<Simulation['settings'], 'mode'>;
  /** Cells to mark as the next legal moves. */
  targets?: readonly Cell[];
  walls?: ReadonlySet<number>;
  /** The cell the keyboard is on while walls are being edited. */
  cursor?: Cell | null;
};

const TRAIL_LENGTH = 250;

function css(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Draws the board, the visited cells, the trail and the cockroach. */
export function draw(canvas: HTMLCanvasElement, sim: Board): void {
  const ratio = window.devicePixelRatio || 1;
  const side = canvas.clientWidth;
  if (canvas.width !== Math.round(side * ratio)) {
    canvas.width = Math.round(side * ratio);
    canvas.height = Math.round(side * ratio);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const size = sim.size;
  const cell = side / size;
  const centre = (c: Cell) => ({ x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell });

  ctx.fillStyle = css('--board');
  ctx.fillRect(0, 0, side, side);

  const counts = visitCounts(sim.path, size);
  const most = Math.max(1, ...counts.flat());
  const walk = sim.settings.mode === 'walk';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = counts[y][x];
      if (n === 0) continue;
      ctx.globalAlpha = walk ? 0.18 + 0.72 * (n / most) : 0.55;
      ctx.fillStyle = css('--visited');
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = css('--grid');
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, side);
    ctx.moveTo(0, i * cell);
    ctx.lineTo(side, i * cell);
    ctx.stroke();
  }

  ctx.fillStyle = css('--wall');
  for (const i of sim.walls ?? []) ctx.fillRect((i % size) * cell + 1, Math.floor(i / size) * cell + 1, cell - 2, cell - 2);
  if (sim.cursor) {
    ctx.strokeStyle = css('--accent');
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(sim.cursor.x * cell + 3, sim.cursor.y * cell + 3, cell - 6, cell - 6);
    ctx.setLineDash([]);
  }

  const trail = sim.path.slice(-TRAIL_LENGTH);
  if (trail.length > 1) {
    ctx.strokeStyle = css('--trail');
    ctx.lineWidth = Math.max(2, cell * 0.05);
    ctx.globalAlpha = 0.85;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    trail.forEach((c, i) => {
      const p = centre(c);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (sim.closed) {
    const from = centre(sim.current);
    const to = centre(sim.path[0]);
    ctx.strokeStyle = css('--accent');
    ctx.lineWidth = Math.max(2, cell * 0.06);
    ctx.setLineDash([cell * 0.12, cell * 0.1]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!walk) {
    ctx.font = `600 ${cell * 0.24}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    sim.path.forEach((c, i) => {
      const p = centre(c);
      ctx.fillStyle = css('--board');
      ctx.beginPath();
      ctx.arc(p.x, p.y, cell * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css('--text');
      ctx.fillText(String(i + 1), p.x, p.y + 1);
    });
  }

  ctx.strokeStyle = css('--accent');
  ctx.lineWidth = 2;
  for (const t of sim.targets ?? []) {
    const p = centre(t);
    ctx.beginPath();
    ctx.arc(p.x, p.y, cell * 0.12, 0, Math.PI * 2);
    ctx.stroke();
  }

  const s = centre(sim.path[0]);
  ctx.strokeStyle = css('--accent');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, cell * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  const c = centre(sim.current);
  ctx.fillStyle = css('--accent');
  ctx.beginPath();
  if (walk) {
    ctx.arc(c.x, c.y, cell * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 4;
    ctx.arc(c.x, c.y, cell * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  }
}
