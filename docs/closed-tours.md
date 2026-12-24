# Closed tours

A tour is closed when its last cell is one move (any of the eight directions) from its first, so it could be walked as a loop. The table counts, for every start cell of every board, how many of the tours each move order found are closed.

| board | start cells | Warnsdorff | original order | the page (original, then Warnsdorff) |
|---|---|---|---|---|
| 3x3 | 9 | 6 of 9 | 4 of 9 | 4 of 9 |
| 4x4 | 16 | 6 of 16 | 7 of 16 | 7 of 16 |
| 5x5 | 25 | 3 of 25 | 3 of 24 | 3 of 25 |
| 6x6 | 36 | 2 of 36 | 9 of 35 | 9 of 36 |
| 7x7 | 49 | 1 of 49 | 3 of 48 | 3 of 49 |
| 8x8 | 64 | 2 of 63 | 13 of 63 | 13 of 64 |
| 9x9 | 81 | 1 of 80 | 3 of 80 | 3 of 81 |
| 10x10 | 100 | 2 of 95 | 15 of 97 | 15 of 100 |
| 11x11 | 121 | 1 of 115 | 1 of 109 | 1 of 121 |
| 12x12 | 144 | 2 of 132 | 19 of 141 | 19 of 144 |

"2 of 63" means 63 start cells gave a tour within the budget of 300,000 extensions and 2 of those tours are closed.

- **An open result is about the search, not the board.** Each order returns the first tour it finds and does not aim to finish next to its start.
- **One closed tour is enough for the whole board.** It is a loop, so it can be started from any of its cells. Every size in the table has at least one.

The search is deterministic, so the counts repeat exactly. Regenerate: `npm run closed-tours`.
