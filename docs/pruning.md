# Pruning the search

The original move order, with and without pruning, from every start cell of every board. Pruning drops a branch when an unvisited cell can no longer be reached, or when two unvisited cells have at most one neighbour left. "Backtracks" is the total over all start cells; a start that gives up (budget 300,000 extensions) adds what it used.

| board | start cells | plain: solved | plain: backtracks | pruned: solved | pruned: backtracks |
|---|---|---|---|---|---|
| 3x3 | 9 | 9 | 44 | 9 | 22 |
| 4x4 | 16 | 16 | 1,300 | 16 | 28 |
| 5x5 | 25 | 24 | 300,393 | 25 | 125 |
| 6x6 | 36 | 35 | 302,903 | 36 | 62 |
| 7x7 | 49 | 48 | 310,034 | 49 | 1,009 |
| 8x8 | 64 | 63 | 366,071 | 64 | 100 |
| 9x9 | 81 | 80 | 569,388 | 81 | 5,675 |
| 10x10 | 100 | 97 | 901,132 | 100 | 146 |
| 11x11 | 121 | 109 | 5,779,181 | 121 | 28,011 |
| 12x12 | 144 | 141 | 901,834 | 144 | 200 |

Regenerate with `npm run pruning`.
