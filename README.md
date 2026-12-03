# Nonogram solver — make.fun bounty `nonogram-solver-01-run-20261202`

[![make.fun · nonogram-solver-01-run-20261202](https://make.fun/badge/nonogram-solver-01-run-20261202.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![rank](https://make.fun/badge/nonogram-solver-01-run-20261202/quick-kestrel-53-5851/nonogram-solver-01/rank.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)
[![reward](https://make.fun/badge/nonogram-solver-01-run-20261202/quick-kestrel-53-5851/nonogram-solver-01/reward.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202?utm_source=github&utm_medium=readme&utm_campaign=nonogram-solver-01-run-20261202)


A deterministic exact nonogram solver in a single `main.ts` (Node 22, no
dependencies, standard library only).

## How it works

1. **Exact line solving.** Each row/column is solved by a forward/backward
   dynamic program over its block placements: the cells every consistent
   placement agrees on are forced. The DP reuses preallocated scratch
   buffers (no allocation in the hot path) and memoises line results keyed
   by the line's clue and its known filled/empty masks.
2. **Full probing.** After line solving reaches a fixed point, every unknown
   cell is tried both ways; a value that contradicts is ruled out, and cells
   both trials agree on are set. This repeats until a full pass moves nothing.
3. **Depth-first search.** On the first unknown cell of the most constrained
   line, branching filled-first, with probing at every node.

## Budgets and determinism

The program never reads the wall clock. All stopping decisions are made by
counting line-solves ("work"): at most 300,000 work per small/medium puzzle,
60,000 per large puzzle, and 350,000 work in total across the set.
(The 60-70 puzzles need far more than 60,000 work with this algorithm --
measured >1,000,000 work unsolved on the practice set -- so the large
budget is spent on not timing out, not on solving them.) Two runs
on the same set therefore produce byte-identical outputs.

An unsolved puzzle is answered with an all-empty grid in the required format,
so every instance is always answered.

## Local test

```
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Then score the outputs with the kit's checker
(`program/scorer/checker/check.mjs`).

## Licence

MIT — see `LICENSE`.
