<p align="center">
  <img src="docs/images/logo.svg" width="88" alt="Drunken Cockroach Path logo">
</p>

<h1 align="center">Drunken Cockroach Path</h1>

<p align="center">
  A cockroach on an 8x8 board, animated in the browser: a backtracking search that visits every cell once, or a seeded random walk.<br>
  Pick a start cell, press Start, and watch the numbered path draw itself; the same seed always replays the same walk.
</p>

<p align="center">
  <a href="https://drunken-cockroach-path.vercel.app"><strong>Live demo</strong></a>
  &middot;
  <a href="#try-it-live">Try it</a>
  &middot;
  <a href="#how-it-works">How it works</a>
  &middot;
  <a href="#run-it-locally">Run locally</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" alt="Vite 6">
  <img src="https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white" alt="Vitest 5">
  <img src="https://img.shields.io/badge/Vercel-free-000000?logo=vercel&logoColor=white" alt="Hosted on Vercel">
</p>

<p align="center">
  <a href="https://drunken-cockroach-path.vercel.app/#mode=tour&x=3&y=4">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.png">
      <img src="docs/images/hero-light.png" width="90%" alt="The finished tour from cell 3,4: all 64 cells numbered in the order the cockroach visited them, joined by a path">
    </picture>
  </a>
</p>

<p align="center"><sub>The finished tour from start cell (3, 4), 63 steps. Open it live: <a href="https://drunken-cockroach-path.vercel.app/#mode=tour&x=3&y=4">/#mode=tour&x=3&y=4</a>, then press Start.</sub></p>

<p align="center"><sub>Last updated: 2026-12-31 &middot; Live on a free tier (Vercel); no backend, no database</sub></p>

---

## Contents

- [About](#about)
- [Try it live](#try-it-live)
- [Features](#features)
- [Why it exists](#why-it-exists)
- [How it works](#how-it-works)
- [Engineering quality](#engineering-quality)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Status and roadmap](#status-and-roadmap)
- [Credits](#credits)

## About

A drunken cockroach crosses a tiled floor. Where does it go, and how long until it has touched every
tile? This project answers it two ways (and lets you try the route yourself) on a square board (8x8 to begin with, up to 12x12) and lets you watch both: **Tour** finds a route
that visits every tile exactly once, and **Random walk** staggers one tile at a time in a random
direction and shows which tiles it keeps coming back to.

It started as a college graphics program in C++ (`graphics.h`, Windows only). It is now a small web
app that runs in any browser, with the original path-search algorithm ported to TypeScript, a seeded
random walk added next to it, and tests for the logic. The C++ source is kept in [`legacy/`](legacy/).

## Try it live

Open **[drunken-cockroach-path.vercel.app](https://drunken-cockroach-path.vercel.app)**. No sign-in, nothing to install.

Things to try in the first two minutes:

1. Press **Start** in Tour mode. The cockroach walks from cell (0, 0), numbering each tile; at 63 steps every tile is covered.
2. Click any cell on the board to change the start, then press Start again. All 64 start cells work, including (7, 6), where the original program's move order never finishes (see [Design decisions](#design-decisions)).
3. Switch to **Random walk**, set **Speed** to 8x and watch the heat map fill in: darker tiles are visited more often.
4. Type a **Seed**, press Reset and Start, then Reset and Start again: the walk repeats exactly. Press **Random** for a new seed, or share the address bar, which carries the seed.
5. Switch to **Compare** to run the original backtracking order (plain and with pruning), Warnsdorff's order and the seeded walk on the same board and start, side by side; the link carries the view. The map under the cards shows every start cell at once; pick one to compare from there.
6. Switch to **Play** and try to visit every tile yourself: the page says when the path can no longer finish, and **Undo** takes a move back.
7. After a run, drag **Replay** or press comma and full stop to step back and forward; the move list under the board follows and marks the current step.

<table>
  <tr>
    <td width="50%"><img src="docs/images/tour-midway.png" alt="Tour mode after 30 steps: 31 cells numbered, the path still growing"><p align="center"><sub>Tour, 30 steps in: the path so far, current cell ringed (<a href="#the-two-modes">the two modes</a>)</sub></p></td>
    <td width="50%"><img src="docs/images/random-walk.png" alt="Random walk mode after 400 steps from cell 2,2 with seed 999: shaded tiles, a trail, 59 of 64 cells visited"><p align="center"><sub>Random walk, seed 999, 400 steps: 59 of 64 cells touched (<a href="#the-two-modes">the two modes</a>)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/cover-readout.png" alt="Random walk on 8x8 from cell 2,2 with seed 999 after covering every cell, with the cover-time experiment table for 5x5, 12x12 and 8x8 below"><p align="center"><sub>Cover-time experiment: the walk covered all 64 cells at its step counter, and 100 walks per board are tabulated below (2026-11-10)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/replay-controls.png" alt="Tour from cell 3,4 scrubbed back to step 30 of 63: the board shows 31 numbered cells, the Replay slider sits at 30 of 63, and the move list below has Step 30 in bold"><p align="center"><sub>Replay controls in the play bar under the board: Back, Step, the Replay slider and a speed from 0.25x to 8x; the move list marks the step the board is on (retaken 2026-12-07)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/closed-tour.png" alt="A finished tour from cell 0,0 on 8x8: cell 64 sits beside cell 1, a dashed line joins them, and the message says it is a closed tour"><p align="center"><sub>A closed tour: the last cell is one move from the first, and a dashed line joins them (2026-12-24)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/find-closed.png" alt="The closed tour found from cell 3,4: cell 64 sits one move from cell 1, a dashed line joins them, and the message says the search backed out 244 times against 4 for the first tour"><p align="center"><sub>Find a closed tour from cell 3,4 on the live page: 244 backtracks against 4 for the first, open tour (2026-12-26)</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/compare-cards.png" alt="Compare mode on 8x8 from cell 3,4 with seed 999: backtracking 63 moves and 4 backtracks, with pruning 1 backtrack, Warnsdorff 63 moves and 0 backtracks marked fewest, random walk 476 steps to cover"><p align="center"><sub>Compare, 3,4: both searches finish in 63 moves, the original order after 4 backtracks (1 with pruning) and Warnsdorff after none; the walk needs 476 steps (retaken 2026-12-28)</sub></p></td>
    <td width="50%"><img src="docs/images/compare-hard.png" alt="Compare mode from cell 7,6 on 8x8: the original order gave up after 300,139 backtracks, with pruning it finished after 45, Warnsdorff finished in 63 moves with none"><p align="center"><sub>Compare, 7,6: the original order runs out of its 300,000-extension budget; with pruning the same order finishes after 45 backtracks (retaken 2026-12-28)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/start-map.png" alt="Map of all 64 start cells on 8x8 coloured by backtracks: most take 0 to 8, cell 1,0 takes 44 thousand, cell 6,1 takes 21 thousand, and the selected cell 7,6 is marked with an x because the search gave up"><p align="center"><sub>Start-cell map, 8x8: the original order finishes from 63 of 64 start cells; 7,6 is the one that gives up (2026-12-25)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/start-map-pruned.png" alt="The same map with With pruning ticked: every one of the 64 start cells finishes, most after 0 or 1 backtracks, and cell 7,6 after 45"><p align="center"><sub>The same map with pruning: 64 of 64 start cells finish, the hardest after 45 backtracks (2026-12-28)</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/keyboard-text.png" alt="Tour from cell 3,4 after 12 steps with the Text version of the board open, listing each move with a direction such as down-left or right"><p align="center"><sub>Keyboard and text alternative: the board takes arrow keys, and the disclosure below it lists the latest moves in words (2026-11-14)</sub></p></td>
  </tr>
</table>

<p align="center"><img src="docs/images/play.png" alt="Play mode on 8x8: eleven numbered cells visited from the corner, the legal next moves marked with rings, and Undo and Reset under the board" width="100%"></p>
<p align="center"><sub>Play mode, ten moves in, from the live page: rings mark the legal next moves (2026-12-29)</sub></p>

<p align="center"><img src="docs/images/race.png" alt="The race from cell 7,6: the original order, at 58 moves after 81,155 backtracks, beside Warnsdorff, finished in 63 moves with none" width="100%"></p>

<p align="center"><img src="docs/images/walls.png" alt="Tour on 8x8 with eight walls: all 56 open cells visited, ending one move from the start" width="100%"></p>
<p align="center"><sub>The race part way through from the hardest start, from the live page (2026-12-27)</sub></p>

<p align="center"><img src="docs/images/knight-tour.png" alt="A finished knight's tour from cell 0,0 on 8x8: all 64 cells numbered and joined by the knight's jumps" width="100%"></p>
<p align="center"><sub>A knight's tour from the corner, from the live page (2026-12-31)</sub></p>

## Features

- **Board size**: 3x3 to 12x12 cells per side (8x8 by default), kept in the share link as `n`. The tour solves every start cell of every size in that range (measured 2026-10-23: worst 51 ms).
- **King or knight (2026-12-31)**: tour, Play, Compare, the start-cell map and the race can use the knight's jump instead of the king's step. The link keeps it (`p=knight`). On 8x8 Warnsdorff finishes a knight's tour from every start cell (tested), while the original order gives up from 0,0. An odd board started on the minority colour says why no tour exists. In Play, keys 1 to 8 make the jumps, clockwise from the upper left.
- **Tour mode**: a backtracking search finds a path through every cell and the board draws it step by step.
  - Start from any cell, by clicking it or typing x and y (0 to the board size minus 1).
  - Each cell shows its step number; the start is ringed and the current cell is outlined.
  - Reports "no path" instead of hanging if a start has no tour.
- **Closed tours (2026-12-24)**: when a tour finishes, the page says whether it is closed (it ends one move from its start, so it could be walked as a loop) and joins the two ends with a dashed line; Compare shows the same for both searches. Counted over every start cell of 3x3 to 12x12: on 8x8 the original order gives 13 closed tours out of 63 found and Warnsdorff 2 out of 63. Table: [docs/closed-tours.md](docs/closed-tours.md); regenerate with `npm run closed-tours`.
- **Find a closed tour (2026-12-26)**: when a tour ends open, a button searches again for one that ends a move from its start, and says how often that search backed out against the first tour. If the chosen start runs out of budget, a loop found from (0, 0) is walked from that start and the page says so. Every start of 3x3 to 12x12 gets a closed tour of every cell in the tests. The link keeps it (`closed=1`).
- **Play mode (2026-12-29)**: drive the cockroach yourself, one move in any of eight directions onto a cell not yet visited, by clicking a marked cell or with the board focused (arrows, and Q E Z C for the diagonals; Backspace undoes). Before the first move, clicking another cell starts there. A warning says when no tour can finish from the current path (a cell is cut off, or two cells are dead ends). It is never false, but it can come later than the first move that made finishing impossible. The link keeps the board and start (`mode=play`), not the moves.
- **Walls (2026-12-30)**: block cells (Edit walls, then click, or arrows and Enter) and the tour, closed tour, Play, the
  walk and Compare all go around them. Walls travel in the share link as `w`. When no tour can exist the page says why:
  which cells are cut off, or which dead ends; otherwise it says only that none was found. The walk covers the cells it
  can reach. Changing the board size clears the walls.
- **Random walk mode**: one step up, down, left or right per tick, drawn uniformly among the moves that stay on the board.
  - Cells shade by how often they have been visited.
  - A trail of the last 250 steps shows the recent route.
- **Seeded and replayable**: a seed (0 to 4294967295) fixes every random choice, so a run can be repeated or shared as a link.
- **Playback controls**: one play bar under the board holds Start, Pause and Resume, Step, Back, Reset, the Replay slider and a speed from 0.25x to 8x (10 steps per second at 1x, so 2.5 to 80). Legend chips under the board name the start ring, the cockroach and the visited cells (2026-12-07).
- **Replay**: a slider seeks to any step that exists, Back and Step move one step, and Home and End jump to the start and the end. The tour is solved up front, so the slider covers all 63 steps at once; a walk is drawn from the seeded generator the first time the cursor reaches a step and kept, so going back and forward again shows the same walk. The cover step shows only once the replay has reached it.
- **Compare mode**: a third switch option runs the solvers on one board and start and shows a card each. Moves (steps to cover for the walk) and backtracks (cells taken back off the path in a dead end) are counted and repeat exactly; time is measured in the browser and varies. The tour solver with fewer backtracks is marked, a solver that exceeds its 300,000-extension budget shows Gave up, and the walk is shown for context, not as a competitor. Measured 2026-12-07 on the live site: from 3,4 on 8x8 the original order takes 4 backtracks and Warnsdorff 0 (63 moves each); from 7,6 the original order gives up after 300,139 and Warnsdorff finishes with 0. The link carries `mode=compare` with `n`, `x`, `y` and `seed`, and a Copy link button copies it.
- **Race (2026-12-27)**: in Compare mode, two boards replay the original order and Warnsdorff from the same start, one search step each at a time, so you can watch the path shrink out of every dead end. One play bar drives both, and each board ends on the counts on its card. With reduced motion, Play shows the end of both at once.
- **Pruning (2026-12-28)**: the search can drop a branch as soon as an unvisited cell is cut off, or two unvisited cells are both dead ends (only the last cell of a tour can be one). With the same move order it finds the same tour with fewer or equal backtracks, and it finishes from every start of 3x3 to 12x12, where the plain order gives up on some. Compare has a card for it and the start-cell map a *With pruning* switch; the Tour page is unchanged. Totals per board size: [docs/pruning.md](docs/pruning.md); regenerate with `npm run pruning`.
- **Start-cell map (2026-12-25)**: under the Compare cards, a grid of every start cell coloured by how often the original order had to back out, in tenfold steps, with the count in the cell and an x where it gave up. Pick a cell (click, tap or arrow keys and Enter) to compare from there. Measured 2026-12-25: on 8x8 it finishes from 63 of 64 start cells, 18 without a backtrack, and the hardest that finished took 44,213; on 12x12 it finishes from 141 of 144. The board is solved in short slices so the page stays usable; all of 11x11, the slowest size, took 0.8 s in Node.
- **Live counters**: steps taken, cells visited out of the board's total, the current position, and the step at which a random walk first covered every cell.
- **Move-ordering experiment (measured, not in the page)**: a small learned ordering of the search's next cell, fitted offline on solved tours of 4x4 to 7x7 boards, compared with Warnsdorff's rule and the original order on every start cell of 3x3 to 12x12 boards. Result, 2026-11-16: it matches Warnsdorff on the boards it trained on and is worse on larger ones (8x8: 49 of 64 start cells within the budget, against 63 for Warnsdorff; 12x12: 105 of 144 against 132), so the page keeps the original order with Warnsdorff as the fallback. Table and method: [docs/move-ordering-results.md](docs/move-ordering-results.md); regenerate with `npx tsx scripts/compare-orderings.ts`.
- **Cover-time experiment**: one button runs 100 seeded walks (seeds counting up from the current one) from the current start on the current board and adds a row of min, median, mean and max steps to a history table, so boards can be compared. Measured 2026-11-10 from cell 0,0, seeds 1 to 100: median 27.5 steps on 3x3, 159 on 5x5, 684.5 on 8x8 and 1,976 on 12x12; 100 walks take 11 ms at 12x12.
- **Keyboard and text alternative**: the board takes focus; the arrow keys move the start cell and Enter or Space starts or pauses. Outside form fields, comma and full stop step back and forward, Home and End jump to the start and end, and the square brackets change the speed. Its label states the mode, board, start, progress and position and updates as the run goes. A "Text version of the board" disclosure lists 50 moves around the current step (the latest 50 while the replay is at the end) with a direction (up, down, left, right, or a pair such as down-left for the tour's diagonal steps).
- **Light and dark themes** that follow the system setting, a top bar with a Tour, Play, Random walk and Compare switch, a layout that works down to phone width, and labelled controls. A result that ends a run shows as a coloured callout: green when every cell was visited, red when a start has no tour.

## Why it exists

The original (September 2024) was a first graphics program: a grid, a recursive search and `graphics.h` calls. It only ran on a Windows machine with an old graphics library, so nobody could open it. Porting it was a way to keep the idea, make it something a reviewer can open in one click, and learn what the old code actually did: the README claimed a random walk and a Knight's Tour, and the code was neither (see below).

## How it works

```mermaid
flowchart LR
    U[Browser] -->|loads once| V["Vercel static hosting (free)<br>index.html + 26 KB JS"]
    subgraph B[In the browser]
        M[main.ts<br>controls and timer] --> S[sim.ts<br>Simulation]
        S --> W[walk.ts<br>tour and random walk]
        M --> R[render.ts<br>canvas drawing]
    end
    U --- B
```

Everything runs on the client; there is no server, no request after the page loads and nothing stored. What happens on each tick while playing:

```mermaid
sequenceDiagram
    actor User
    participant Main as main.ts
    participant Sim as Simulation
    participant Walk as walk.ts
    participant Draw as render.ts
    User->>Main: Start
    loop every animation frame
        Main->>Main: steps owed = elapsed time x speed
        Main->>Sim: step() for each owed step (the cursor moves, and Back and the slider move it too)
        alt Tour
            Sim->>Sim: show the next cell of the solved path
        else Random walk
            Sim->>Walk: randomStep(last generated cell, seeded generator), only past the furthest step
            Walk-->>Sim: next cell
        end
        Main->>Draw: draw(canvas, simulation)
    end
```

The speed sets steps per second, not steps per frame, so the pace is the same on a 60 Hz and a 144 Hz screen.

### The two modes

| | Tour | Random walk |
|---|---|---|
| Moves | 8 directions (the four sides and four diagonals) | 4 directions (up, down, left, right) |
| Choice | Backtracking search, solved once at the start | One uniformly random legal move per step |
| Ends | After 63 steps, when all 64 cells are visited | Never; stop it when you like |
| Seed | Not used (the search is deterministic) | Fixes every choice |
| Board shows | Step number on each cell | Visit count as shade, last 250 steps as a trail |

### Tech stack

| Layer | Technology |
|---|---|
| Language | TypeScript 5.9 (strict), no runtime dependencies |
| Build | Vite 6; output is one 26 KB script (10 KB gzipped), 11 KB of CSS (3 KB gzipped) |
| Drawing | HTML canvas, with CSS variables for the light and dark themes |
| Tests and checks | Vitest 5, ESLint 9 with typescript-eslint |
| Hosting | Vercel Hobby (free) |
| Toolchain pin | Node 22 through `mise.toml` |

### Design decisions

1. **Port to a web canvas instead of keeping `graphics.h`.** The browser runs on every machine and deploys free. Trade-off: the original C++ no longer builds from the repo root; it is kept in `legacy/` for reference.
2. **Keep the logic in `walk.ts` with no DOM.** The path search, the generator and the step rule are plain functions, so the tests run without a browser and the renderer stays thin. Trade-off: a little more wiring between modules.
3. **A seeded generator (mulberry32) instead of `Math.random`.** A run is then reproducible from three numbers (mode, start, seed), which makes the tests exact and lets a link replay a walk. Trade-off: a 32-bit generator is not cryptographic, which does not matter here.
4. **Two move orders for the tour search.** The original move order never finishes from start cell (7, 6) (over 2 million attempts without a result, measured 2026-10-17), while Warnsdorff ordering (try the neighbour with the fewest onward moves first) alone is slow from (4, 2) (about 50 seconds). The two failures do not overlap, so the search tries the original order within a budget of 300,000 attempts and falls back to Warnsdorff. All 64 starts then solve in under 40 ms (worst: 39.5 ms from (7, 6), measured 2026-10-17). Trade-off: two code paths for one result.

<details>
<summary><strong>Project structure</strong></summary>

```
index.html            page shell and controls
src/
  main.ts             controls, animation loop, URL hash
  sim.ts              Simulation: one run, step by step
  walk.ts             tour search, seeded generator, random step
  render.ts           canvas drawing
  start-map.ts        every start cell solved, labels and colour steps
  start-map-view.ts   the start-cell map on the page
  prune.test.ts       tests for pruning
  style.css           layout and light/dark theme variables
  walk.test.ts        tests for the logic
  sim.test.ts         tests for the simulation
public/favicon.svg    tab icon
legacy/               the original C++ program (graphics.h)
docs/images/          README screenshots (taken from the live site)
mise.toml             Node version pin
vercel.json           build settings for the host
```

</details>

## Engineering quality

| Area | What is in place |
|---|---|
| Tests | Unit tests, all passing in CI on 2026-12-29, including the Play rules (only legal moves, undo and redo, no warning along a real tour), the pruning rules, the closed-tour check on known tours and the 5x5 and 8x8 rows of its table. The move-ordering tests check the features, that the weights file matches the training script, and that the learned order still returns real tours. They cover: a tour exists from all 64 starts and visits every cell once with legal moves; the 7,6 case under each move order; the generator (same seed same sequence, range); the random walk (reproducible, legal moves only, never leaves the board, works from a corner); the simulation (reveal, finish, replay, a tour of 3x3, 5x5 and 12x12 boards, a walk kept on a 4x4 board, the replay cursor: the step shown equals the solver move at every index, a walk unchanged after going back); the replay helpers (speeds, key map, move window); the cover-time experiment; the start-cell map (it agrees with the Compare card, labels, colour steps); the canvas label and the text list of moves (direction words, diagonal tour moves, the 50-move cap). |
| Browser check | A Playwright script drove the production build and the live site in Chrome on 2026-10-17: tour to 63 steps from two starts, step button, seed replay (same seed same position after 400 steps, different seed different), click-to-set-start, no page errors, no horizontal scroll at 375 px. |
| Lint and types | ESLint 9 and `tsc --noEmit` (strict) clean; both run in `npm run build` and `npm run check`. |
| Dependencies | No runtime dependencies (the experiment scripts add `tsx` as a dev dependency). `npm audit`: 0 vulnerabilities on 2026-10-17. |
| Security | A static page: no input goes to a server. The seed and start cell are read from the URL hash, parsed as numbers and clamped to their ranges. |
| CI | GitHub Actions runs lint, tests, the strict type check with the build, and `npm audit` (high and above) on every push and pull request; CodeQL scans the code and the workflows weekly and on every pull request; Dependabot opens grouped weekly update pull requests. |

Run them:

```bash
npm run lint     # ESLint
npm test         # Vitest
npm run build    # type-check and production build into dist/
npm run check    # all three
```

## Run it locally

Works on Windows (Git Bash), macOS and Linux. You need **Node 22**, pinned in `mise.toml` (install [mise](https://mise.jdx.dev) and it picks the version up, or install Node 22 yourself); npm comes with Node. There is nothing else to install: no database, no keys.

```bash
git clone https://github.com/A-RYAN-1/drunken-cockroach-path.git
cd drunken-cockroach-path
mise install          # skip if you already have Node 22
npm ci
npm run dev
```

It is ready when this returns `200`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173/
```

Open http://localhost:5173. To serve the production build instead: `npm run build && npm run preview` (port 4173).

## Environment variables

None. The app reads no configuration at build or run time, so there is no `.env` file and no `.env.example`.

## Deployment

The whole app is a static site on **Vercel Hobby (free)**, project `drunken-cockroach-path`, at https://drunken-cockroach-path.vercel.app.

| Part | Host | Deploys | Variables the host needs |
|---|---|---|---|
| Static site (`dist/`) | Vercel | automatically on every push to `main` (Git-linked); or `vercel deploy --prod` | none |

Settings live in `vercel.json` (Vite framework, `npm run build`, output `dist`). The project is linked to this GitHub repo, so every push to `main` redeploys production (checked 2026-10-17: the merge deployed in 5 seconds).

Free-tier limits a visitor notices (checked 2026-10-17): none; it is static files, there is no sleep or cold start.

<details>
<summary><strong>Recreate the deploy from nothing</strong></summary>

1. Install the Vercel CLI and sign in (`vercel login`).
2. From the repo root run `vercel deploy --prod --yes`. Vercel detects Vite from `vercel.json`; no variables are needed.
3. Open the printed URL and press Start.

</details>

## Status and roadmap

**Reached:** deployed free, Git-linked, and checked on the live URL on 2026-10-17 (tour, random walk, seed replay, click-to-set-start). Runs locally on Windows with Node 22 (`npm run check` passes).

**Known limitations**

- The learned move ordering is a negative result from one linear model with five features and one training recipe tried twice (2026-11-16); a richer model or other features might do better, and it was not tried. The page does not use it.
- In Play, the warning checks two necessary conditions only, so a path can be hopeless for a while before it says so.
- The first search returns the first tour it finds, so "open" describes that tour, not the board; *Find a closed tour* searches again.
- Tour mode ignores the seed: the search is deterministic, so there is one route per start cell.
- The cover-time figures come from 100 consecutive seeds per board (2026-11-10); they describe those seeds, not a proven expectation, and the experiment history is kept only until the page is reloaded.
- The text version lists 50 moves at a time, around the current step, so the whole of a long walk is not in the list at once; the Replay slider reaches every step.
- Compare times come from one run in your browser, so the same link shows slightly different milliseconds each time; the counts do not change. The Copy link button depends on the browser allowing clipboard access and says so when it cannot.
- On a 390 px phone the start-cell map has 26 px cells at 12x12, below the 44 px used for other controls; the Start x and y fields do the same job.
- The top speed is 80 steps per second; before 2026-11-21 the slider went to 200. A walk has no steps to jump to beyond the furthest one reached, so its slider ends there.
- The page was checked in Chrome only. axe-core found 0 violations on the live page on 2026-11-14, with the text version open and closed; that is an automated check, not a screen-reader test, and Lighthouse on the live site scored 100 for performance, accessibility, best practices and SEO on 2026-12-02 (headless Chrome, 1440 and 390 px), before the play bar change of 2026-12-07; it has not been re-run since.

**Planned**

- [x] GitHub Actions workflow running the checks on every push (2026-10-20).
- [x] A board-size control, 3x3 to 12x12 (2026-10-23).
- [x] A "steps until every cell is covered" readout and a cover-time experiment for the random walk (2026-11-10).
- [x] Keyboard control and a text version of the board (2026-11-14).
- [x] Learned move ordering compared with Warnsdorff: measured, did not win (2026-11-16).
- [x] Replay controls: step back and forward, a scrubber and a 0.25x to 8x speed (2026-11-21).
- [x] Lighthouse measured on the live site, 100 in all four categories (2026-12-02).
- [x] UI pass: top bar, tokens, legend chips and one play bar under the board (2026-12-07).
- [x] Compare mode: backtracking, Warnsdorff and the random walk side by side (2026-12-07).
- [x] Closed tours: shown on the page and counted per board size (2026-12-24).
- [x] Start-cell map: every start cell coloured by how hard the search had to work (2026-12-25).
- [x] Pruning of branches that cannot finish, compared with the plain search (2026-12-28).
- [x] Find a closed tour from any start (2026-12-26).
- [x] Play mode: drive the route yourself, with undo and a warning (2026-12-29).
- [x] Walls: block cells and run the tour, the walk and Compare around them (2026-12-30).
- [x] Knight moves as a choice of piece (2026-12-31).

## Credits

Built by [Aryan Deshmukh](https://github.com/A-RYAN-1): the original C++ program (2024) and the web port, tests and deployment (2026). No co-authors.
