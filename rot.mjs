// Whole-cube rotations, so the two-phase search can run under a different UD axis.
//
// Why this matters: the two-phase solver's phase-1 subgroup is <U, D, R2, F2, L2, B2> —
// it is anchored to whichever physical axis plays the role of U/D. A cube that needs a
// long phase 1 under one axis often needs a short one under another, so solving the same
// cube under all three axes (U/D, R/L, F/B as the phase-1 axis) and keeping the shortest
// solution beats solving it once. The 24 rotations of the cube give those axes; the three
// rotations used here are the identity and the two 90-degree rotations that move a new
// axis into U/D's place.
//
// The subtlety: a facelet string's slots are anchored to colours — the centre of slot f
// must be the letter f — so a physical rotation of the cube alone gives a string no cube
// can be in. The valid relabelled cube is the rotated string with its letters renamed by
// the same rotation's face permutation: relabelStr(s, M) is the same physical cube with
// physical face f now called phi(f), and a move on face g in relabelled land is a move on
// physical face phi^-1(g) in the original cube, with the same power (a rotation preserves
// clockwise). Both directions are verified against the cubie model in tests.
//
// Coordinates: each facelet gets a 3D position (x, y, z in -1..1) and an outward normal,
// from Kociemba's facelet order (U, R, F, D, L, B; rows top to bottom as the face is seen
// from outside, F at the bottom of U's picture and at the top of D's).

export const FACES = 'URFDLB';
const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

const POS = [];
const NRM = [];
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      let p;
      if (f === 0) p = [c - 1, 1, r - 1]; // U: rows run B -> F, columns L -> R
      else if (f === 1) p = [1, 1 - r, 1 - c]; // R: columns run F -> B
      else if (f === 2) p = [c - 1, 1 - r, 1]; // F
      else if (f === 3) p = [c - 1, -1, 1 - r]; // D: rows run F -> B
      else if (f === 4) p = [-1, 1 - r, c - 1]; // L: columns run B -> F
      else p = [1 - c, 1 - r, -1]; // B: columns run R -> L
      POS.push(p);
      NRM.push(NORMALS[f]);
    }
  }
}

const key = (v) => v.join(',');
const byPosNrm = new Map();
for (let i = 0; i < 54; i++) byPosNrm.set(key(POS[i]) + '|' + key(NRM[i]), i);

const mul = (M, v) => [
  M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
  M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
  M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
];
const transpose = (M) => [
  [M[0][0], M[1][0], M[2][0]],
  [M[0][1], M[1][1], M[2][1]],
  [M[0][2], M[1][2], M[2][2]],
];

/** The facelet string of the cube after a physical rotation by M (centres wrong; internal use only). */
function rotStr(s, M) {
  const MT = transpose(M);
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    const j = byPosNrm.get(key(mul(MT, POS[i])) + '|' + key(mul(MT, NRM[i])));
    out[i] = s[j];
  }
  return out.join('');
}

/** The face permutation phi of a rotation M: physical face f is called phi(f) after rotating by M. */
export function facePerm(M) {
  const phi = new Array(6);
  for (let f = 0; f < 6; f++) {
    const t = mul(M, NORMALS[f]);
    phi[f] = NORMALS.findIndex((n) => n[0] === t[0] && n[1] === t[1] && n[2] === t[2]);
  }
  return phi;
}

/** The valid relabelled string: the same physical cube, faces renamed by phi. */
export function relabelStr(s, M) {
  const phi = facePerm(M);
  const rs = rotStr(s, M);
  return [...rs].map((ch) => FACES[phi[FACES.indexOf(ch)]]).join('');
}

/** Maps a move number in relabelled land back to the original cube: same power, face phi^-1(f). */
export function unmapMove(M, m) {
  const phi = facePerm(M);
  const inv = new Array(6);
  for (let f = 0; f < 6; f++) inv[phi[f]] = f;
  return inv[(m / 3) | 0] * 3 + (m % 3);
}

/** All 24 rotation matrices of the cube (signed permutation matrices, determinant +1). */
export function allRotations() {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const signs = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
  for (const p of perms) {
    for (const s of signs) {
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i < 3; i++) M[i][p[i]] = s[i];
      const inv = (p[0] > p[1] ? 1 : 0) + (p[0] > p[2] ? 1 : 0) + (p[1] > p[2] ? 1 : 0);
      const det = (inv % 2 === 0 ? 1 : -1) * s[0] * s[1] * s[2];
      if (det === 1) out.push(M);
    }
  }
  return out;
}

/**
 * One rotation per distinct UD axis: the identity (U/D is the phase-1 axis) and the two
 * rotations that bring the R/L axis and the F/B axis into U/D's place. A rotation's axis
 * is the pair of faces that phi^-1 sends U and D to.
 */
export function axisRotations() {
  const seen = new Set();
  const picked = [];
  for (const R of allRotations()) {
    const phi = facePerm(R);
    const inv = new Array(6);
    for (let f = 0; f < 6; f++) inv[phi[f]] = f;
    const axis = [inv[0], inv[3]].sort().join(',');
    if (!seen.has(axis)) {
      seen.add(axis);
      picked.push(R);
    }
  }
  return picked;
}
