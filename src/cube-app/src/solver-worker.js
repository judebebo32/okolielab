// Solver worker for the Cube Lab app.
// 3x3 and mirror cube: Kociemba two-phase solver (cubejs, MIT licence).
// 2x2: exact distance table over all 3,674,160 positions (corner DBL fixed, moves U, R, F),
// so every 2x2 solution it returns is as short as possible.
import Cube from 'cubejs';

let cubeReady = false;
function ensureCube() {
  if (!cubeReady) { Cube.initSolver(); cubeReady = true; }
}

// ---------- 2x2 ----------
// Kociemba corner order: URF UFL ULB UBR DFR DLF DBL DRB ; DBL (6) stays fixed.
const MOVES2 = {
  U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0] },
  R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2] },
  F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0] },
};
const FREE = [0, 1, 2, 3, 4, 5, 7]; // positions other than DBL
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

function mult(a, m) {
  const cp = new Array(8), co = new Array(8);
  for (let i = 0; i < 8; i++) { cp[i] = a.cp[m.cp[i]]; co[i] = (a.co[m.cp[i]] + m.co[i]) % 3; }
  return { cp, co };
}
function encode(s) {
  // permutation of the 7 free corners (values 0..5,7 mapped to 0..6) as a Lehmer index
  const vals = FREE.map(p => { const v = s.cp[p]; return v === 7 ? 6 : v; });
  let pi = 0;
  for (let i = 0; i < 7; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 7; j++) if (vals[j] < vals[i]) smaller++;
    pi += smaller * FACT[6 - i];
  }
  let oi = 0;
  for (let k = 0; k < 6; k++) oi = oi * 3 + s.co[FREE[k]];
  return pi * 729 + oi;
}
function decode(idx) {
  let pi = Math.floor(idx / 729), oi = idx % 729;
  const avail = [0, 1, 2, 3, 4, 5, 6], vals = [];
  for (let i = 0; i < 7; i++) {
    const f = FACT[6 - i], d = Math.floor(pi / f); pi %= f;
    vals.push(avail.splice(d, 1)[0]);
  }
  const cp = new Array(8), co = new Array(8).fill(0);
  FREE.forEach((p, k) => { cp[p] = vals[k] === 6 ? 7 : vals[k]; });
  cp[6] = 6; co[6] = 0;
  let sum = 0;
  for (let k = 5; k >= 0; k--) { co[FREE[k]] = oi % 3; sum += oi % 3; oi = Math.floor(oi / 3); }
  co[7] = (3 - sum % 3) % 3;
  return { cp, co };
}
const MOVE_LIST2 = [];
for (const f of ['U', 'R', 'F']) {
  let m = MOVES2[f];
  const m2 = mult(m, m), m3 = mult(m2, m);
  MOVE_LIST2.push([f, m], [f + '2', m2], [f + "'", m3]);
}
let dist2 = null, PM = null, OM = null;
function build2() {
  if (dist2) return;
  // separable move tables: corner permutation (5040) and orientation (729)
  PM = new Uint16Array(5040 * 9); OM = new Uint16Array(729 * 9);
  for (let p = 0; p < 5040; p++) {
    const s = decode(p * 729);
    MOVE_LIST2.forEach(([, m], k) => { PM[p * 9 + k] = Math.floor(encode(mult(s, m)) / 729); });
  }
  for (let o = 0; o < 729; o++) {
    const s = decode(o);
    MOVE_LIST2.forEach(([, m], k) => { OM[o * 9 + k] = encode(mult(s, m)) % 729; });
  }
  const N = 5040 * 729;
  dist2 = new Uint8Array(N).fill(255);
  dist2[0] = 0;
  let d = 0, found = 1;
  while (found) {
    found = 0;
    for (let i = 0; i < N; i++) {
      if (dist2[i] !== d) continue;
      const p = (i / 729) | 0, o = i - p * 729;
      for (let k = 0; k < 9; k++) {
        const j = PM[p * 9 + k] * 729 + OM[o * 9 + k];
        if (dist2[j] === 255) { dist2[j] = d + 1; found++; }
      }
    }
    d++;
  }
}
function step2(i, k) { const p = (i / 729) | 0, o = i - p * 729; return PM[p * 9 + k] * 729 + OM[o * 9 + k]; }
const CORNER_FACELETS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const CORNER_COLORS = [['U', 'R', 'F'], ['U', 'F', 'L'], ['U', 'L', 'B'], ['U', 'B', 'R'], ['D', 'F', 'R'], ['D', 'L', 'F'], ['D', 'B', 'L'], ['D', 'R', 'B']];
function parseCorners(str) {
  const cp = new Array(8), co = new Array(8);
  for (let i = 0; i < 8; i++) {
    const f = CORNER_FACELETS[i].map(k => str[k]);
    let ori = 0;
    while (ori < 3 && f[ori] !== 'U' && f[ori] !== 'D') ori++;
    if (ori === 3) throw new Error('bad corner');
    const c1 = f[(ori + 1) % 3], c2 = f[(ori + 2) % 3];
    const j = CORNER_COLORS.findIndex(c => c[1] === c1 && c[2] === c2);
    if (j < 0) throw new Error('bad corner');
    cp[i] = j; co[i] = ori;
  }
  return { cp, co };
}
function solve2(str) {
  build2();
  let i = encode(parseCorners(str));
  const out = [];
  let d = dist2[i];
  if (d === 255) throw new Error('unsolvable');
  while (d > 0) {
    for (let k = 0; k < 9; k++) {
      const j = step2(i, k);
      if (dist2[j] === d - 1) { out.push(MOVE_LIST2[k][0]); i = j; d--; break; }
    }
  }
  return out.join(' ');
}


// ---------- generic piece solver (Pyraminx without tips) ----------
// model: { classes: [{ slots: [[facelet, ...], ...] }], moves: [{ name, perm }] } built from the 3D geometry in the app;
// perm[i] = slot that the sticker in slot i moves to. A class whose pieces never change place only stores twists.
let pieceModel = null;
function buildPieceSolver(model, homeColors) {
  const classes = model.classes.map(c => {
    const n = c.slots.length, k = c.slots[0].length;
    const home = c.slots.map(sl => sl.map(f => homeColors[f]));
    // does any move carry a piece of this class to a different slot?
    const fixed = model.moves.every(m => c.slots.every(sl => c.slots.some(t => t.includes(m.perm[sl[0]]) && t === sl)));
    let fact = 1; for (let i = 2; i <= n; i++) fact *= i;
    const size = (fixed ? 1 : fact) * Math.pow(k, n);
    return { slots: c.slots, n, k, home, fixed, size };
  });
  const FACTS = [1]; for (let i = 1; i < 13; i++) FACTS[i] = FACTS[i - 1] * i;
  function encodeClass(C, colors) {
    const pieceAt = [], ori = [];
    for (let s = 0; s < C.n; s++) {
      const col = C.slots[s].map(f => colors[f]);
      let found = false;
      for (let p = 0; p < C.n && !found; p++) for (let o = 0; o < C.k; o++) {
        if (col.every((c, j) => c === C.home[p][(j + o) % C.k])) { pieceAt.push(p); ori.push(o); found = true; break; }
      }
      if (!found) throw new Error('unreadable piece');
    }
    let oi = 0; for (let s = 0; s < C.n; s++) oi = oi * C.k + ori[s];
    if (C.fixed) return oi;
    let pi = 0;
    for (let i = 0; i < C.n; i++) { let sm = 0; for (let j = i + 1; j < C.n; j++) if (pieceAt[j] < pieceAt[i]) sm++; pi += sm * FACTS[C.n - 1 - i]; }
    return pi * Math.pow(C.k, C.n) + oi;
  }
  function decodeClass(C, idx, colors) {
    const K = Math.pow(C.k, C.n);
    let oi = idx % K, pi = Math.floor(idx / K);
    const ori = new Array(C.n);
    for (let s = C.n - 1; s >= 0; s--) { ori[s] = oi % C.k; oi = Math.floor(oi / C.k); }
    let pieceAt;
    if (C.fixed) pieceAt = C.slots.map((_, i) => i);
    else {
      const avail = C.slots.map((_, i) => i); pieceAt = [];
      for (let i = 0; i < C.n; i++) { const f = FACTS[C.n - 1 - i], d = Math.floor(pi / f); pi %= f; pieceAt.push(avail.splice(d, 1)[0]); }
    }
    for (let s = 0; s < C.n; s++) C.slots[s].forEach((f, j) => { colors[f] = C.home[pieceAt[s]][(j + ori[s]) % C.k]; });
  }
  const nf = homeColors.length;
  const permute = (colors, perm) => { const out = new Array(nf); for (let i = 0; i < nf; i++) out[perm[i]] = colors[i]; return out; };
  // move tables per class
  classes.forEach(C => {
    C.table = new Uint32Array(C.size * model.moves.length);
    const tmp = new Array(nf).fill(-1);
    for (let idx = 0; idx < C.size; idx++) {
      decodeClass(C, idx, tmp);
      model.moves.forEach((m, k) => { C.table[idx * model.moves.length + k] = encodeClass(C, permute(tmp, m.perm)); });
    }
  });
  if (classes.length !== 2) throw new Error('expected two piece classes');
  const [A, B] = classes, M = model.moves.length, N = A.size * B.size;
  const dist = new Uint8Array(N).fill(255);
  const start = encodeClass(A, homeColors) * B.size + encodeClass(B, homeColors);
  dist[start] = 0;
  let d = 0, found = 1;
  while (found) {
    found = 0;
    for (let i = 0; i < N; i++) {
      if (dist[i] !== d) continue;
      const a = Math.floor(i / B.size), b = i - a * B.size;
      for (let k = 0; k < M; k++) {
        const j = A.table[a * M + k] * B.size + B.table[b * M + k];
        if (dist[j] === 255) { dist[j] = d + 1; found++; }
      }
    }
    d++;
  }
  return { A, B, M, dist, encode: (colors) => encodeClass(A, colors) * B.size + encodeClass(B, colors), names: model.moves.map(m => m.name) };
}
function solvePieces(colors) {
  const S = pieceModel;
  let i = S.encode(colors), d = S.dist[i];
  if (d === 255) throw new Error('unsolvable');
  const out = [];
  while (d > 0) {
    const a = Math.floor(i / S.B.size), b = i - a * S.B.size;
    for (let k = 0; k < S.M; k++) {
      const j = S.A.table[a * S.M + k] * S.B.size + S.B.table[b * S.M + k];
      if (S.dist[j] === d - 1) { out.push(S.names[k]); i = j; d--; break; }
    }
  }
  return out.join(' ');
}

self.onmessage = (e) => {
  const { id, kind, facelets, model, home } = e.data;
  try {
    let solution;
    if (kind === 'warm') { ensureCube(); self.postMessage({ id, ok: true, solution: '' }); return; }
    if (kind === 'warm2') { build2(); self.postMessage({ id, ok: true, solution: '' }); return; }
    if (kind === 'pieces') {
      if (!pieceModel) pieceModel = buildPieceSolver(model, home);
      solution = facelets ? solvePieces(facelets) : '';
    } else if (kind === '2x2') solution = solve2(facelets);
    else { ensureCube(); solution = Cube.fromString(facelets).solve(); }
    self.postMessage({ id, ok: true, solution: solution.trim() });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
