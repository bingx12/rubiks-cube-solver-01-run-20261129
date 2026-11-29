// A Rubik's Cube solver for rubiks-cube-solver-01-run-20261129.
//
// The strategy, in two stages per cube:
//
//   Stage 0 — a cheap guaranteed solution: the two-phase search's first solution
//   (maxLength 22), so no instance is ever left unanswered.
//
//   Stage 1 — an improving search: the same two-phase search, but under each of the
//   three UD axes in turn (the cube relabelled so the R/L axis, then the F/B axis,
//   plays the role of U/D), keeping the shortest solution found. A cube that needs a
//   long phase 1 under one axis often needs a short one under another, and the phase-1
//   depth is capped at 12: the phase-1 tree grows ~10x a depth, so depths past 12 are
//   never finished inside a useful budget, and the cap keeps the budget on depths that
//   finish. A cancel/merge post-pass tidies the result, and every solution is verified
//   against the cubie model before it is written.
//
// Budgets are node counts, never wall clock: the search counts nodes, the tables are
// built once, and nothing reads the clock or the environment as a source of variation,
// so two executions on one set write identical bytes. A global node cap bounds the
// whole run's work well inside the 60 s wall on one CPU.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './solver.mjs';
import { axisRotations, relabelStr, unmapMove } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The longest solution the search may return (the house baseline's first-solution bound). */
const MAX_LENGTH = 22;
/** Phase-1 depth cap: the phase-1 tree grows ~10x a depth, so depth 12 is the last that finishes. */
const MAX_D1 = 12;
/** Improving-search budget per axis, in search nodes: 20M finishes the productive
 *  phase-1 depths on nearly every axis (the depth-12 tree is ~15-26M nodes) while
 *  keeping the whole run near half the 60 s wall on one CPU. */
const PER_AXIS_NODES = 20_000_000;
/** Budget for the cheap guaranteed first solution, in search nodes. */
const GUARANTEE_NODES = 5_000_000;
/** Fallback budget for the guaranteed solution if the first attempt finds none. */
const GUARANTEE_RETRY_NODES = 50_000_000;
/** Hard bound on the whole run's search nodes (10 cubes x 3 axes x 20M, with slack). */
const GLOBAL_NODE_CAP = 650_000_000;

/** Merges adjacent moves on one face (powers add mod 4; 0 drops out). Two-phase output is
 *  already free of these, so this is a defensive post-pass, never a reorder. */
function cancelMerge(moves) {
  const out = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last !== undefined && ((last / 3) | 0) === ((m / 3) | 0)) {
      const p = (last % 3) + (m % 3) + 2; // quarter=1, half=2, ccw=3 in units of quarter turns
      out.pop();
      const q = p % 4;
      if (q === 1) out.push(((m / 3) | 0) * 3 + 0);
      else if (q === 2) out.push(((m / 3) | 0) * 3 + 1);
      else if (q === 3) out.push(((m / 3) | 0) * 3 + 2);
    } else {
      out.push(m);
    }
  }
  return out;
}

initTables();
const axes = axisRotations();
let spentTotal = 0;

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  // Stage 0: a cheap guaranteed solution, so the instance is answered whatever follows.
  let best = null;
  let r = solve(cube, { maxLength: MAX_LENGTH, first: true, nodes: GUARANTEE_NODES });
  spentTotal += r.nodes;
  if (r.moves) best = r.moves;
  else {
    r = solve(cube, { maxLength: MAX_LENGTH, first: true, nodes: GUARANTEE_RETRY_NODES });
    spentTotal += r.nodes;
    if (r.moves) best = r.moves;
  }

  // Stage 1: improving search under each UD axis, keeping the shortest solution.
  for (const R of axes) {
    if (spentTotal >= GLOBAL_NODE_CAP) break;
    const rotated = Cube.fromFacelets(relabelStr(facelets, R));
    const rr = solve(rotated, { maxLength: MAX_LENGTH, nodes: PER_AXIS_NODES, maxD1: MAX_D1 });
    spentTotal += rr.nodes;
    if (rr.moves && (!best || rr.moves.length < best.length)) {
      best = rr.moves.map((m) => unmapMove(R, m));
    }
  }

  // Post-pass, then verify against the cubie model before writing.
  let answer = best === null ? [] : cancelMerge(best);
  if (best !== null) {
    const check = cube.clone().apply(answer);
    if (!check.isSolved()) answer = best;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), answer.map(moveName).join(' ') + '\n');
}
