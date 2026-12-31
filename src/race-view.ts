import { Lane, recordSearch } from './race';
import { draw } from './render';
import { NO_WALLS, isClosedTour, type Cell, type Piece, type Walls } from './walk';

/** The slower search takes about this long; short searches run at least at MIN_RATE events a second. */
const SECONDS = 15;
const MIN_RATE = 10;
const RESOLUTION = 1000;

interface Elements {
  play: HTMLButtonElement;
  scrubber: HTMLInputElement;
  boards: HTMLCanvasElement[];
  counts: HTMLElement[];
}

/** Two searches on two boards from one start, driven by one play bar. */
export function createRace(el: Elements) {
  let start: Cell = { x: 0, y: 0 };
  let size = 8;
  let walls: Walls = NO_WALLS;
  let piece: Piece = 'king';
  let lanes: Lane[] | null = null; // recorded on first use: a hard start takes a while to search
  let at = 0;
  let timer = 0;
  let last = 0;

  const longest = () => Math.max(1, ...(lanes ?? []).map((l) => l.events.length));
  const running = () => timer !== 0;

  function record() {
    lanes ??= (['fixed', 'warnsdorff'] as const).map((order) => new Lane(start, recordSearch(start, size, order, undefined, walls, piece)));
  }

  function render() {
    el.boards.forEach((canvas, i) => {
      const lane = lanes?.[i];
      lane?.seek(at);
      const path = lane?.path ?? [start];
      const full = path.length === size * size - walls.size;
      draw(canvas, {
        size,
        walls,
        path,
        current: path[path.length - 1],
        closed: full && isClosedTour(path, piece),
        settings: { mode: 'tour' },
      });
      const backtracks = (lane?.backtracks ?? 0).toLocaleString('en-US');
      const ended = lane && at >= lane.events.length;
      const state = ended ? (full ? `done in ${path.length - 1} moves` : 'gave up') : `${path.length - 1} moves`;
      el.counts[i].textContent = `${state}, ${backtracks} backtracks`;
      canvas.setAttribute('aria-label', `${el.counts[i].textContent}, on a ${size} by ${size} board`);
    });
    const done = lanes !== null && at >= longest();
    el.play.textContent = running() ? 'Pause' : done ? 'Play again' : at > 0 ? 'Resume' : 'Play race';
    el.scrubber.value = String(lanes ? Math.round((at / longest()) * RESOLUTION) : 0);
    el.scrubber.setAttribute('aria-valuetext', `${Math.round(Number(el.scrubber.value) / 10)} percent`);
  }

  function stop() {
    cancelAnimationFrame(timer);
    timer = 0;
  }

  function frame(now: number) {
    at = Math.min(longest(), at + ((now - last) / 1000) * Math.max(MIN_RATE, longest() / SECONDS));
    last = now;
    timer = at < longest() ? requestAnimationFrame(frame) : 0;
    render();
  }

  el.play.addEventListener('click', () => {
    if (running()) {
      stop();
    } else {
      record();
      if (at >= longest()) at = 0;
      // With reduced motion nothing moves: the button shows how both searches ended.
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) at = longest();
      else {
        last = performance.now();
        timer = requestAnimationFrame(frame);
      }
    }
    render();
  });
  el.scrubber.addEventListener('input', () => {
    stop();
    record();
    at = (Number(el.scrubber.value) / RESOLUTION) * longest();
    render();
  });

  return {
    /** A new board or start: both boards go back to the first cell. */
    show(nextStart: Cell, nextSize: number, nextWalls: Walls = NO_WALLS, nextPiece: Piece = 'king') {
      stop();
      start = nextStart;
      size = nextSize;
      walls = nextWalls;
      piece = nextPiece;
      lanes = null;
      at = 0;
      render();
    },
    stop,
    redraw: render,
  };
}
