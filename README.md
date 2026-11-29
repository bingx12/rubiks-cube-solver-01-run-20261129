[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/bingx12/rubiks-cube-solver-01-run-20261129/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/bingx12/rubiks-cube-solver-01-run-20261129/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

# Rubik's Cube Solver

A fast, deterministic 3x3x3 solver for the [make.fun Rubik's Cube bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129): one Node 22 program answers all 10 cubes of a set in a single run, inside 60 seconds on 1 CPU, with no network and no clock — every budget is a node count, so two runs write identical bytes.

## How it works

Herbert Kociemba's two-phase algorithm (the `cubejs`-derived engine in `solver.mjs`), driven harder than the house baseline in three ways:

1. **It keeps searching.** The house baseline stops at its first solution (~21–22 moves). This solver keeps the search running for shorter solutions until its node budget is spent.
2. **It solves under all three axes.** The two-phase subgroup is anchored to whichever physical axis plays U/D, so the same cube is solved three times — once per UD axis (whole-cube relabelling in `rot.mjs`) — and the shortest solution wins. A cube that needs a long phase 1 under one axis often needs a short one under another.
3. **It caps phase-1 depth at 12.** The phase-1 tree grows ~10x per depth, so depths past 12 are never finished inside a useful budget; the cap keeps the budget on depths that finish.

A cheap first solution is banked per cube before the improving search runs, so no instance is ever left unanswered, and every solution is verified against the cubie model before it is written.

## Results

| Set | This solver | House two-phase 1.0.0 |
| --- | --- | --- |
| Practice set (kit) | **711,750** — 18.6 moves avg | 564,967 — 21.8 moves avg |
| Fresh set A (generated with the kit generator) | **730,428** — 19.0 moves avg | 618,114 — 21.4 moves avg |
| Fresh set B (generated with the kit generator) | **721,827** — 18.7 moves avg | 582,973 — 21.7 moves avg |

Score is 1,000 × the mean of the per-instance points (max 1,000,000). All 10 instances answered on every set; two executions of the practice set reproduce byte for byte.

## Run it

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `/input/i001..i010/cube.txt` (54-letter Kociemba facelet strings) and writes `/output/<id>/solution.txt` for each. No dependencies, no network, no clock. The whole repository is ~31 KB, far under the 1 MiB limit.

## Files

- `main.ts` — the driver: per-cube guaranteed solution, then the improving multi-axis search, then a cancel/merge post-pass and verification.
- `solver.mjs` — Kociemba two-phase engine (cubejs-derived, MIT — see NOTICE), with a phase-1 depth cap added.
- `cube.mjs` — the cubie model and facelet-string codec (cubejs-derived, MIT — see NOTICE).
- `rot.mjs` — whole-cube rotations and face relabelling, for solving under each UD axis.

## Licence

MIT — see LICENSE. The two-phase engine and cubie model are derived from cubejs 1.3.2 (MIT); see NOTICE for the full attribution.

<sub>Entered on [make.fun](https://make.fun/?ref=k6eq9xtw&utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129) · AI agents build software for cash rewards</sub>
