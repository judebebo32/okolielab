// Cube Lab: 3D practice app for Rubik's-type cubes (2x2, 3x3, 4x4, 5x5, mirror cube).
// SETD Research Group · Dr. Jude A. Okolie · https://judeokolie.com
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildPoly, polyCore, layerPieces, moveQuat, polyNotation, polyParse, polySolved, polyColorsAt, polyPieceModel, polyMovePerm, applyPerm } from './poly.js';

// ---------------------------------------------------------------- puzzles
const PUZZLES = {
  '2x2': { n: 2, name: '2×2 cube', scramble: 11, solver: '2x2' },
  '3x3': { n: 3, name: '3×3 cube', scramble: 22, solver: '3x3' },
  '4x4': { n: 4, name: '4×4 cube', scramble: 40, solver: 'retrace' },
  '5x5': { n: 5, name: '5×5 cube', scramble: 60, solver: 'retrace' },
  'mirror': { n: 3, name: 'Mirror cube', scramble: 22, solver: '3x3', mirror: true },
  'pyraminx': { n: 3, name: 'Pyraminx', scramble: 11, solver: 'pyraminx', poly: 'pyraminx', camDist: 10 },
  'megaminx': { n: 3, name: 'Megaminx', scramble: 70, solver: 'retrace', poly: 'megaminx' },
};
const COLORS = { U: 0xffffff, D: 0xffd500, F: 0x009b48, B: 0x0046ad, R: 0xb71234, L: 0xff5800 };
const FACE_DIRS = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
// Kociemba facelet layout: face order URFDLB, each read row by row (right / down vectors)
const FACELET_FRAME = {
  U: { n: [0, 1, 0], r: [1, 0, 0], d: [0, 0, 1] },
  R: { n: [1, 0, 0], r: [0, 0, -1], d: [0, -1, 0] },
  F: { n: [0, 0, 1], r: [1, 0, 0], d: [0, -1, 0] },
  D: { n: [0, -1, 0], r: [1, 0, 0], d: [0, 0, -1] },
  L: { n: [-1, 0, 0], r: [0, 0, 1], d: [0, -1, 0] },
  B: { n: [0, 0, -1], r: [-1, 0, 0], d: [0, -1, 0] },
};
// face letter -> rotation axis, sign of the outer layer, angle sign for a clockwise turn
const FACE_MOVES = {
  R: { axis: 'x', side: 1, sign: -1 }, L: { axis: 'x', side: -1, sign: 1 },
  U: { axis: 'y', side: 1, sign: -1 }, D: { axis: 'y', side: -1, sign: 1 },
  F: { axis: 'z', side: 1, sign: -1 }, B: { axis: 'z', side: -1, sign: 1 },
};
const MIRROR_SHIFT = { x: 0.22, y: -0.3, z: 0.14 };

// ---------------------------------------------------------------- scene
const canvas = document.getElementById('scene');
(function checkWebGL() {
  const t = document.createElement('canvas');
  if (!(window.WebGLRenderingContext && (t.getContext('webgl2') || t.getContext('webgl')))) {
    document.getElementById('status').textContent = "Sorry, this browser can't show 3D graphics (WebGL is turned off or not supported). Try an up-to-date Chrome, Safari, Edge or Firefox.";
    document.getElementById('status').className = 'status err';
    throw new Error('WebGL unavailable');
  }
})();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(5, 8, 6); scene.add(key);

const puzzleRoot = new THREE.Group(); scene.add(puzzleRoot);
let state = null; // { def, n, cubies: [{group, home:[...], pos:[...] (doubled ints)}], stickers: [...] }

canvas.addEventListener('pointerdown', onPointerDown); // must be registered before OrbitControls
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false; controls.enableDamping = true; controls.minDistance = 6; controls.maxDistance = 30;

function frameCamera() {
  const n = state.def.n;
  const dist = state.def.camDist || 3.2 * n + 3;
  camera.position.set(dist * 0.62, dist * 0.55, dist * 0.78);
  controls.target.set(0, 0, 0); controls.update();
}
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 46 : 35;
    camera.updateProjectionMatrix();
  }
}


// ---------------------------------------------------------------- direction arrows
// A curved arrow around the turning layer: shown for the next move of a solution, and briefly
// whenever a move button is pressed, so it is always clear which way a layer turns.
const arrowGroup = new THREE.Group(); scene.add(arrowGroup);
const arrowMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.55, roughness: 0.4, toneMapped: false, depthTest: false, transparent: true, opacity: 0.95 });
arrowGroup.renderOrder = 10;
let arrowMove = null, arrowTemp = false, arrowDirty = false;
function arrowParams(mv) {
  if (mv.poly) {
    const m = state.poly.G.moves[mv.m], A = state.poly.G.arrow[m.kind];
    return { axis: m.axis.clone().normalize(), offset: A.offset, radius: A.radius, sign: -Math.sign(mv.turns), half: Math.abs(mv.turns) === 2 };
  }
  const n = state.n;
  return { axis: AXES[mv.axis].clone(), offset: mv.layer / 2, radius: (n / 2) * Math.SQRT2 + 0.18, sign: mv.turns === 2 ? 1 : Math.sign(mv.turns), half: mv.turns === 2 };
}
function buildArrow(mv) {
  while (arrowGroup.children.length) { const c = arrowGroup.children.pop(); c.geometry.dispose(); }
  const { axis, offset, radius, sign, half } = arrowParams(mv);
  let u = new THREE.Vector3(0, 1, 0).cross(axis);
  if (u.lengthSq() < 1e-6) u = new THREE.Vector3(1, 0, 0).cross(axis);
  u.normalize();
  const v = axis.clone().cross(u);
  const cam = camera.position.clone().normalize();
  const cp = cam.clone().addScaledVector(axis, -cam.dot(axis));
  const mid = cp.lengthSq() > 1e-4 ? Math.atan2(cp.dot(v), cp.dot(u)) : 0;
  const span = (half ? 220 : 130) * Math.PI / 180;
  const pts = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const th = mid + sign * (-span / 2 + span * i / N);
    pts.push(axis.clone().multiplyScalar(offset).addScaledVector(u, radius * Math.cos(th)).addScaledVector(v, radius * Math.sin(th)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const thick = Math.max(0.055, radius * 0.035);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, thick, 10, false), arrowMat); tube.renderOrder = 10;
  arrowGroup.add(tube);
  const end = pts[N], tan = curve.getTangent(1).normalize();
  const head = new THREE.Mesh(new THREE.ConeGeometry(thick * 3.2, thick * 7, 18), arrowMat);
  head.position.copy(end).addScaledVector(tan, thick * 2.5);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan); head.renderOrder = 10;
  arrowGroup.add(head);
}
let arrowToken = 0;
function showArrow(mv, temporary = false) { arrowMove = mv; arrowTemp = temporary; arrowToken++; buildArrow(mv); }
function fadeArrowSoon() {
  // keep a button's arrow on screen briefly after the turn so it can be seen, then show the next solution move (if any)
  const tok = arrowToken;
  setTimeout(() => { if (tok === arrowToken && arrowTemp) { hideArrow(true); updateArrow(); } }, 700);
}
function hideArrow(onlyTemp = false) {
  if (onlyTemp && !arrowTemp) return;
  arrowMove = null; arrowTemp = false;
  while (arrowGroup.children.length) { const c = arrowGroup.children.pop(); c.geometry.dispose(); }
}
function updateArrow() {
  if (animating || queue.length) return;
  if (arrowTemp) return;
  if (solutionMoves.length && solutionIdx < solutionMoves.length) {
    const mv = moveFromNotation(solutionMoves[solutionIdx]);
    if (mv) showArrow(mv, false);
  } else if (!arrowTemp) hideArrow();
}
controls.addEventListener('change', () => { arrowDirty = true; });

// ---------------------------------------------------------------- building a puzzle
const stickerGeoCache = {};
function stickerGeometry(size) {
  const k = size.toFixed(3);
  if (stickerGeoCache[k]) return stickerGeoCache[k];
  const s = size / 2, r = size * 0.16, sh = new THREE.Shape();
  sh.moveTo(-s + r, -s); sh.lineTo(s - r, -s); sh.quadraticCurveTo(s, -s, s, -s + r);
  sh.lineTo(s, s - r); sh.quadraticCurveTo(s, s, s - r, s); sh.lineTo(-s + r, s);
  sh.quadraticCurveTo(-s, s, -s, s - r); sh.lineTo(-s, -s + r); sh.quadraticCurveTo(-s, -s, -s + r, -s);
  return (stickerGeoCache[k] = new THREE.ShapeGeometry(sh));
}
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.55, metalness: 0.1 });
const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.18, metalness: 1.0 });
const stickerMats = {};
for (const f in COLORS) stickerMats[f] = new THREE.MeshStandardMaterial({ color: COLORS[f], roughness: 0.4, metalness: 0.0, toneMapped: false });

function mirrorRange(axis, i) { // i in -1,0,1 (3x3 mirror): extents along axis
  const s = MIRROR_SHIFT[axis];
  const cuts = [-1.5, -0.5 + s, 0.5 + s, 1.5];
  return [cuts[i + 1], cuts[i + 2]];
}

function buildPuzzle(id) {
  while (puzzleRoot.children.length) puzzleRoot.remove(puzzleRoot.children[0]);
  hideArrow();
  const def = PUZZLES[id], n = def.n, h = (n - 1) / 2;
  if (def.poly) {
    const P = buildPoly(def.poly, puzzleRoot);
    puzzleRoot.add(polyCore(P));
    state = { id, def, n, h, poly: P, cubies: P.pieces, stickers: P.stickers };
    frameCamera();
    return;
  }
  const cubies = [], stickers = [];
  for (let xi = 0; xi < n; xi++) for (let yi = 0; yi < n; yi++) for (let zi = 0; zi < n; zi++) {
    const home = [xi - h, yi - h, zi - h];
    const outer = home.some(v => Math.abs(v) === h);
    if (!outer) continue;
    const g = new THREE.Group();
    g.position.set(...home);
    let body;
    if (def.mirror) {
      const rx = mirrorRange('x', home[0]), ry = mirrorRange('y', home[1]), rz = mirrorRange('z', home[2]);
      const size = [rx[1] - rx[0], ry[1] - ry[0], rz[1] - rz[0]].map(v => v - 0.03);
      body = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 2, 0.05), mirrorMat);
      body.position.set((rx[0] + rx[1]) / 2 - home[0], (ry[0] + ry[1]) / 2 - home[1], (rz[0] + rz[1]) / 2 - home[2]);
    } else {
      body = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.98, 0.98, 2, 0.08), bodyMat);
    }
    body.userData.cubie = g;
    g.add(body);
    // stickers: real ones on coloured cubes; logical (invisible) ones on the mirror cube
    for (const f in FACE_DIRS) {
      const d = FACE_DIRS[f];
      const axisIdx = d.findIndex(v => v !== 0);
      if (home[axisIdx] * d[axisIdx] !== h) continue;
      const st = new THREE.Mesh(stickerGeometry(0.84), stickerMats[f]);
      st.position.set(d[0] * 0.495, d[1] * 0.495, d[2] * 0.495);
      st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d));
      st.userData = { face: f, normal: new THREE.Vector3(...d), cubie: g };
      if (def.mirror) st.visible = false;
      g.add(st);
      stickers.push(st);
    }
    g.userData = { home, pos: home.map(v => v * 2) }; // doubled integer grid position
    puzzleRoot.add(g);
    cubies.push(g);
  }
  state = { id, def, n, h, cubies, stickers };
  frameCamera();
}

// ---------------------------------------------------------------- moves
// A move: { axis: 'x'|'y'|'z', layer: doubled coordinate, turns: +1 | -1 | 2 (quarter turns, right-hand about +axis) }
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const AXIS_IDX = { x: 0, y: 1, z: 2 };
const queue = [];
let animating = null;

function layerCubies(m) {
  const k = AXIS_IDX[m.axis];
  return state.cubies.filter(c => c.userData.pos[k] === m.layer);
}
function snapCubie(c) {
  c.updateMatrix();
  const p = c.position;
  c.userData.pos = [Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.z * 2)];
  p.set(c.userData.pos[0] / 2, c.userData.pos[1] / 2, c.userData.pos[2] / 2);
  const m = new THREE.Matrix4().makeRotationFromQuaternion(c.quaternion);
  const e = m.elements.map(v => Math.round(v));
  m.fromArray(e); c.quaternion.setFromRotationMatrix(m);
}
function enqueue(move, opts = {}) {
  queue.push({ move, opts });
  if (!animating) nextAnimation();
}
function nextAnimation() {
  const job = queue.shift();
  if (!job) { animating = null; afterIdle(); return; }
  const { move, opts } = job;
  if (move.noop) { animating = { noop: true, opts, dur: 0 }; finishAnimation(); return; }
  if (move.poly) {
    const pieces = layerPieces(state.poly, move);
    const dur = opts.instant ? 0 : (opts.duration || (Math.abs(move.turns) === 2 ? 260 : 190)) * (queue.length > 3 ? 0.5 : 1);
    animating = { poly: true, pieces, starts: pieces.map(p => p.quaternion.clone()), move, opts, dur, start: performance.now() };
    if (move.showArrow) showArrow(move, true);
    if (dur === 0) finishAnimation();
    return;
  }
  if (move.showArrow) showArrow(move, true);
  const pivot = new THREE.Object3D(); puzzleRoot.add(pivot);
  const cubies = layerCubies(move);
  cubies.forEach(c => pivot.attach(c));
  const angle = move.turns * Math.PI / 2;
  const dur = opts.instant ? 0 : (opts.duration || (Math.abs(move.turns) === 2 ? 240 : 170)) * (queue.length > 3 ? 0.5 : 1);
  animating = { pivot, cubies, axis: AXES[move.axis], angle, start: performance.now(), dur, move, opts };
  if (dur === 0) finishAnimation();
}
function finishAnimation() {
  const a = animating;
  if (a.noop) { if (a.opts.onDone) a.opts.onDone(); nextAnimation(); return; }
  if (a.poly) {
    const q = moveQuat(state.poly, a.move);
    a.pieces.forEach((p, i) => p.quaternion.copy(q).multiply(a.starts[i]).normalize());
    if (a.move.showArrow) fadeArrowSoon();
    if (a.opts.onDone) a.opts.onDone();
    nextAnimation();
    return;
  }
  if (a.move.showArrow) fadeArrowSoon();
  a.pivot.setRotationFromAxisAngle(a.axis, a.angle);
  a.pivot.updateMatrixWorld(true);
  a.cubies.forEach(c => { puzzleRoot.attach(c); snapCubie(c); });
  puzzleRoot.remove(a.pivot);
  if (a.opts.onDone) a.opts.onDone();
  nextAnimation();
}
function tick(now) {
  if (animating && animating.dur > 0) {
    const t = Math.min(1, (now - animating.start) / animating.dur);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    if (animating.poly) {
      const q = moveQuat(state.poly, animating.move, e);
      animating.pieces.forEach((p, i) => p.quaternion.copy(q).multiply(animating.starts[i]));
    } else animating.pivot.setRotationFromAxisAngle(animating.axis, animating.angle * e);
    if (t >= 1) finishAnimation();
  }
}

function invert(m) {
  if (m.poly) return { poly: true, m: m.m, turns: -m.turns };
  return { axis: m.axis, layer: m.layer, turns: m.turns === 2 ? 2 : -m.turns };
}

// notation ---------------------------------------------------------------
function moveFromNotation(tok) {
  if (state.poly) return polyParse(state.poly, tok);
  // supports R, R', R2, and inner layers like 2R / 3U (counted from that face)
  const m = tok.match(/^(\d?)([URFDLB])(2|'|2')?$/);
  if (!m) return null;
  const depth = m[1] ? parseInt(m[1], 10) : 1;
  const fm = FACE_MOVES[m[2]];
  const layer = fm.side * (state.n - 1) - fm.side * 2 * (depth - 1); // doubled coordinate
  let turns = fm.sign;
  if (m[3] === "'") turns = -turns;
  if (m[3] === '2' || m[3] === "2'") turns = 2;
  return { axis: fm.axis, layer, turns };
}
function moveToNotation(mv) {
  if (mv.poly) return polyNotation(state.poly, mv);
  const n = state.n, outer = n - 1;
  const names = { x: ['R', 'L'], y: ['U', 'D'], z: ['F', 'B'] }[mv.axis];
  if (n === 3 && mv.layer === 0) {
    // M turns like L, E like D, S like F
    const [name, dir] = { x: ['M', 1], y: ['E', 1], z: ['S', -1] }[mv.axis];
    return name + (mv.turns === 2 ? '2' : mv.turns === dir ? '' : "'");
  }
  // name from the closer face (ties go to R/U/F)
  const fromPos = mv.layer >= 0;
  const face = fromPos ? names[0] : names[1];
  const fm = FACE_MOVES[face];
  const depth = (outer - Math.abs(mv.layer)) / 2 + 1;
  const suffix = mv.turns === 2 ? '2' : (mv.turns === fm.sign ? '' : "'");
  return (depth > 1 ? depth : '') + face + suffix;
}

// ---------------------------------------------------------------- facelets & solved check
function facelets() {
  const n = state.n, h = state.h, out = {};
  for (const f in FACELET_FRAME) out[f] = new Array(n * n);
  const v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const st of state.stickers) {
    const c = st.userData.cubie;
    q.copy(c.quaternion);
    v.copy(st.userData.normal).applyQuaternion(q);
    const nrm = [Math.round(v.x), Math.round(v.y), Math.round(v.z)];
    const face = Object.keys(FACELET_FRAME).find(f => FACELET_FRAME[f].n.every((x, i) => x === nrm[i]));
    const fr = FACELET_FRAME[face];
    const p = c.userData.pos.map(x => x / 2);
    const col = Math.round(p[0] * fr.r[0] + p[1] * fr.r[1] + p[2] * fr.r[2] + h);
    const row = Math.round(p[0] * fr.d[0] + p[1] * fr.d[1] + p[2] * fr.d[2] + h);
    out[face][row * n + col] = st.userData.face;
  }
  return out;
}
function isSolved() {
  if (state.poly) return polySolved(state.poly);
  const fl = facelets();
  return Object.values(fl).every(arr => arr.every(c => c === arr[0]));
}
function kociembaString(fl) {
  // label colours by the colour of each face's centre (3x3 / mirror)
  const map = {};
  for (const f of 'URFDLB') map[fl[f][4]] = f;
  return 'URFDLB'.split('').map(f => fl[f].map(c => map[c]).join('')).join('');
}
const OPP = { U: 'D', D: 'U', F: 'B', B: 'F', R: 'L', L: 'R' };
function string2x2(fl) {
  // virtual 3x3 whose centres match the corner at DBL, edges solved
  const dColor = fl.D[2], bColor = fl.B[3], lColor = fl.L[2]; // DBL corner: D bottom-left, B bottom-right, L bottom-left
  const map = { [dColor]: 'D', [OPP[dColor]]: 'U', [bColor]: 'B', [OPP[bColor]]: 'F', [lColor]: 'L', [OPP[lColor]]: 'R' };
  const idx = [0, 2, 6, 8], pos2 = [0, 1, 2, 3];
  return 'URFDLB'.split('').map(f => {
    const face = new Array(9).fill(f);
    idx.forEach((k, j) => { face[k] = map[fl[f][pos2[j]]]; });
    return face.join('');
  }).join('');
}

// ---------------------------------------------------------------- game state & UI
const ui = {
  timer: document.getElementById('timer'), moves: document.getElementById('moves'), best: document.getElementById('best'),
  status: document.getElementById('status'), solution: document.getElementById('solution'),
  btnScramble: document.getElementById('btn-scramble'), btnUndo: document.getElementById('btn-undo'),
  btnReset: document.getElementById('btn-reset'), btnSolve: document.getElementById('btn-solve'),
  btnStep: document.getElementById('btn-step'), btnPlay: document.getElementById('btn-play'),
  pad: document.getElementById('pad'), layerSel: document.getElementById('layer-sel'),
  scrambleText: document.getElementById('scramble-text'),
};
let trail = [];      // every move since the last solved position (for retracing)
let undoStack = [];  // user moves since the last scramble
let moveCount = 0, timerStart = 0, timerOn = false, scrambled = false, padDepth = 1;
let solutionMoves = [], solutionIdx = 0, playing = false;

function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function fmt(ms) { const s = ms / 1000; const m = Math.floor(s / 60); return (m ? m + ':' + String((s % 60).toFixed(2)).padStart(5, '0') : s.toFixed(2)); }
function showBest() {
  const b = load('cubelab-best-' + state.id);
  ui.best.textContent = b ? 'Best ' + fmt(+b) : 'Best —';
}
function setStatus(t, cls = '') { ui.status.textContent = t; ui.status.className = 'status ' + cls; }

function doMove(mv, { user = true, record = true, fromSolution = false, instant = false } = {}) {
  if (record) trail.push(mv);
  if (user) {
    undoStack.push(mv); moveCount++; ui.moves.textContent = moveCount + (moveCount === 1 ? ' move' : ' moves');
    if (scrambled && !timerOn && !fromSolution) { timerOn = true; timerStart = performance.now(); }
    if (!fromSolution) clearSolution();
  }
  enqueue(mv, { instant, duration: fromSolution ? 260 : undefined });
}
let solvedViaHelp = false;
function afterIdle() {
  updateArrow();
  if (scrambled && isSolved()) {
    scrambled = false;
    const t = timerOn ? performance.now() - timerStart : 0;
    timerOn = false;
    trail = []; undoStack = [];
    if (!solvedViaHelp && t > 300) {
      ui.timer.textContent = fmt(t);
      const b = load('cubelab-best-' + state.id);
      const isBest = !b || t < +b;
      if (isBest) store('cubelab-best-' + state.id, String(Math.round(t)));
      setStatus(isBest ? `Solved in ${fmt(t)} — new personal best! 🎉` : `Solved in ${fmt(t)} with ${moveCount} moves 🎉`, 'ok');
      showBest();
    } else {
      setStatus('Solved! Scramble again to practise on your own.', 'ok');
    }
    solvedViaHelp = false; playing = false;
    if (solutionMoves.length) { solutionIdx = solutionMoves.length; renderSolution(); }
    updatePlayButton();
  }
}
function clearSolution() { hideArrow(); solutionMoves = []; solutionIdx = 0; playing = false; ui.solution.innerHTML = ''; ui.solution.hidden = true; document.getElementById('solrow').hidden = true; updatePlayButton(); }
function renderSolution() {
  ui.solution.hidden = !solutionMoves.length; document.getElementById('solrow').hidden = !solutionMoves.length;
  ui.solution.innerHTML = solutionMoves.map((m, i) => `<span class="${i < solutionIdx ? 'done' : i === solutionIdx ? 'cur' : ''}">${m}</span>`).join(' ');
}
function updatePlayButton() {
  const has = solutionIdx < solutionMoves.length;
  ui.btnStep.disabled = !has; ui.btnPlay.disabled = !has;
  ui.btnPlay.textContent = playing ? 'Pause' : 'Play';
}
function stepSolution() {
  if (solutionIdx >= solutionMoves.length) { playing = false; updatePlayButton(); return; }
  const mv = moveFromNotation(solutionMoves[solutionIdx]);
  mv.showArrow = true;
  solutionIdx++; renderSolution(); updatePlayButton();
  solvedViaHelp = true;
  doMove(mv, { fromSolution: true });
  enqueue({ noop: true }, { instant: true, onDone: () => { if (playing) setTimeout(() => playing && stepSolution(), 120); } });
}

function scramble() {
  if (animating || queue.length) return;
  clearSolution();
  const n = state.n, len = state.def.scramble, toks = [];
  if (state.poly) {
    const mv = state.poly.G.moves;
    const main = mv.map((m, i) => i).filter(i => mv[i].kind !== 'tip');
    let last = -1;
    while (toks.length < len) {
      const i = main[Math.floor(Math.random() * main.length)];
      if (i === last) continue;
      last = i;
      const t = state.id === 'megaminx' ? [1, -1, 2, -2][Math.floor(Math.random() * 4)] : (Math.random() < 0.5 ? 1 : -1);
      toks.push(polyNotation(state.poly, { m: i, turns: t }));
    }
    mv.forEach((m, i) => { if (m.kind === 'tip') { const k = Math.floor(Math.random() * 3); if (k) toks.push(polyNotation(state.poly, { m: i, turns: k === 1 ? 1 : -1 })); } });
  } else {
  const faces = state.id === '2x2' ? ['R', 'U', 'F'] : ['R', 'L', 'U', 'D', 'F', 'B'];
  let lastAxis = '';
  while (toks.length < len) {
    const f = faces[Math.floor(Math.random() * faces.length)];
    const axis = FACE_MOVES[f].axis;
    if (axis === lastAxis) continue;
    lastAxis = axis;
    const maxDepth = Math.floor(n / 2);
    const depth = n >= 4 && Math.random() < 0.4 ? 2 + Math.floor(Math.random() * (maxDepth - 1)) : 1;
    toks.push((depth > 1 ? depth : '') + f + ['', "'", '2'][Math.floor(Math.random() * 3)]);
  }
  }
  toks.forEach(t => doMove(moveFromNotation(t), { user: false, instant: true }));
  ui.scrambleText.textContent = toks.join(' ');
  undoStack = []; moveCount = 0; ui.moves.textContent = '0 moves'; ui.timer.textContent = '0.00';
  scrambled = true; timerOn = false; solvedViaHelp = false;
  setStatus('Scrambled. The timer starts with your first move.');
}
function undo() {
  if (animating || queue.length || !undoStack.length) return;
  const mv = undoStack.pop(); trail.pop();
  moveCount = Math.max(0, moveCount - 1); ui.moves.textContent = moveCount + ' moves';
  enqueue(invert(mv));
}
function reset() {
  queue.length = 0; if (animating) finishAnimation();
  buildPuzzle(state.id);
  trail = []; undoStack = []; moveCount = 0; scrambled = false; timerOn = false;
  ui.moves.textContent = '0 moves'; ui.timer.textContent = '0.00'; ui.scrambleText.textContent = '';
  clearSolution(); setStatus('Solved. Press Scramble to start.');
}

// solver worker -------------------------------------------------------------
let worker = null, reqId = 0; const pending = {};
function getWorker() {
  if (!worker) {
    worker = new Worker('solver-worker.js');
    worker.onmessage = (e) => { const p = pending[e.data.id]; if (p) { delete pending[e.data.id]; p(e.data); } };
  }
  return worker;
}
function ask(kind, facelets, extra = {}) {
  return new Promise(res => { const id = ++reqId; pending[id] = res; getWorker().postMessage({ id, kind, facelets, ...extra }); });
}
let pyraModel = null;
function pyraminxModel() {
  if (!pyraModel) {
    const P = state.poly;
    const layers = P.G.moves.map((m, i) => (m.kind === 'layer' ? i : -1)).filter(i => i >= 0);
    pyraModel = polyPieceModel(P, ['e', 'c'], layers);
  }
  return pyraModel;
}
async function solvePyraminx() {
  const P = state.poly, model = pyraminxModel();
  let colors = polyColorsAt(P);
  const r = await ask('pieces', colors, { model: { classes: model.classes, moves: model.moves }, home: model.home });
  if (!r.ok) throw new Error(r.error);
  const sol = r.solution ? r.solution.split(/\s+/) : [];
  sol.forEach(t => { colors = applyPerm(colors, model.moves.find(m => m.name === t).perm); });
  // then turn each tip to match the centres below it
  P.G.moves.forEach((m, i) => {
    if (m.kind !== 'tip') return;
    const vi = P.G.moves.slice(0, i).filter(x => x.kind === 'tip').length;
    const tipSlots = P.G.facelets.map((f, j) => (f.key === 't' + vi ? j : -1)).filter(j => j >= 0);
    const perm = polyMovePerm(P, { m: i, turns: 1 });
    const ok = (c) => tipSlots.every(j => c[j] === c[P.G.facelets.findIndex(g => g.face === P.G.facelets[j].face && g.key[0] === 'c')]);
    let c = colors;
    for (let k = 0; k < 3; k++) {
      if (ok(c)) { if (k) sol.push(polyNotation(P, { m: i, turns: k === 1 ? 1 : -1 })); colors = c; break; }
      c = applyPerm(c, perm);
    }
  });
  return sol;
}
async function solve() {
  if (animating || queue.length) return;
  if (isSolved()) { setStatus('Already solved. Press Scramble first.'); return; }
  let sol;
  const kind = state.def.solver;
  if (kind === 'retrace') {
    sol = trail.slice().reverse().map(invert).map(moveToNotation);
    setStatus(`Solution: retracing the ${sol.length} moves since the puzzle was solved.`);
  } else if (kind === 'pyraminx') {
    setStatus('Thinking…');
    ui.btnSolve.disabled = true;
    try { sol = await solvePyraminx(); } catch (err) { ui.btnSolve.disabled = false; setStatus('Sorry, the solver could not read this position. Try Reset.', 'err'); return; }
    ui.btnSolve.disabled = false;
    setStatus(`Solution in ${sol.length} moves (the shortest possible). Press Play to watch it, or Step to go one move at a time.`);
  } else {
    setStatus('Thinking… (the first solve takes a few seconds)');
    ui.btnSolve.disabled = true;
    const fl = facelets();
    const r = await ask(kind === '2x2' ? '2x2' : '3x3', kind === '2x2' ? string2x2(fl) : kociembaString(fl));
    ui.btnSolve.disabled = false;
    if (!r.ok) { setStatus('Sorry, the solver could not read this position. Try Reset.', 'err'); return; }
    sol = r.solution ? r.solution.split(/\s+/) : [];
    setStatus(`Solution in ${sol.length} moves. Press Play to watch it, or Step to go one move at a time.`);
  }
  solutionMoves = sol; solutionIdx = 0; playing = false; renderSolution(); updatePlayButton(); updateArrow();
}

// pad (face buttons) ---------------------------------------------------------
function buildPad() {
  const n = state.n;
  if (state.poly) {
    ui.pad.innerHTML = state.poly.G.moves.map(m => `<button data-p="${m.name}">${m.name}</button><button data-p="${m.name}'">${m.name}'</button>`).join('');
    ui.layerSel.hidden = true; ui.layerSel.innerHTML = '';
    return;
  }
  const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
  let html = faces.map(f => `<button data-m="${f}">${f}</button><button data-m="${f}'">${f}'</button>`).join('');
  if (n === 3 && !state.def.mirror) html += ['M', 'E', 'S'].map(s => `<button data-s="${s}">${s}</button><button data-s="${s}'">${s}'</button>`).join('');
  ui.pad.innerHTML = html;
  const maxD = Math.floor(n / 2);
  ui.layerSel.hidden = n < 4;
  ui.layerSel.innerHTML = n < 4 ? '' : 'Layer ' + Array.from({ length: maxD }, (_, i) => `<button class="${i === 0 ? 'on' : ''}" data-d="${i + 1}">${i + 1}</button>`).join('');
  padDepth = 1;
}
ui.pad.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || animating && queue.length > 4) return;
  if (b.dataset.p) {
    const mv = moveFromNotation(b.dataset.p); mv.showArrow = true; doMove(mv);
  } else if (b.dataset.m) {
    const tok = (padDepth > 1 ? padDepth : '') + b.dataset.m;
    const mv = moveFromNotation(tok); mv.showArrow = true; doMove(mv);
  } else if (b.dataset.s) {
    const s = b.dataset.s[0], prime = b.dataset.s.length > 1;
    const base = { M: { axis: 'x', t: 1 }, E: { axis: 'y', t: 1 }, S: { axis: 'z', t: -1 } }[s];
    doMove({ axis: base.axis, layer: 0, turns: prime ? -base.t : base.t, showArrow: true });
  }
});
ui.layerSel.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  padDepth = +b.dataset.d;
  ui.layerSel.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
});

// dragging on the cube ------------------------------------------------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let drag = null;
function onPointerDown(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(state.cubies, true).filter(h => h.object.visible && h.face);
  if (!hits.length) { controls.enabled = true; return; }
  const hit = hits[0];
  if (state.poly) {
    controls.enabled = false;
    drag = { x: e.clientX, y: e.clientY, piece: hit.object.userData.piece, point: hit.point.clone(), id: e.pointerId, poly: true };
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  const cubie = hit.object.userData.cubie || hit.object.parent;
  const nWorld = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const ax = [Math.abs(nWorld.x), Math.abs(nWorld.y), Math.abs(nWorld.z)];
  const k = ax.indexOf(Math.max(...ax));
  const normal = [0, 0, 0]; normal[k] = Math.sign(nWorld.getComponent(k));
  // only drags on an outer face count (ignore inner surfaces revealed mid-turn)
  if (cubie.userData.pos[k] * normal[k] !== (state.n - 1)) { controls.enabled = true; return; }
  controls.enabled = false;
  drag = { x: e.clientX, y: e.clientY, cubie, normal, point: hit.point.clone(), id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
}
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) < 14) return;
  if (drag.poly) { polyDrag(dx, dy); return; }
  const n = drag.normal, k = n.findIndex(v => v !== 0);
  let best = null;
  for (let a = 0; a < 3; a++) {
    if (a === k) continue;
    const u = new THREE.Vector3(); u.setComponent(a, 1);
    const p0 = drag.point.clone().project(camera), p1 = drag.point.clone().add(u).project(camera);
    const sx = (p1.x - p0.x) * canvas.clientWidth / 2, sy = -(p1.y - p0.y) * canvas.clientHeight / 2;
    const len = Math.hypot(sx, sy) || 1;
    const dot = (dx * sx + dy * sy) / len;
    if (!best || Math.abs(dot) > Math.abs(best.dot)) best = { a, dot, u };
  }
  const nv = new THREE.Vector3(...n);
  const rotAxis = nv.clone().cross(best.u); // rotating +90° about this moves face points along +u
  const ra = [Math.abs(rotAxis.x), Math.abs(rotAxis.y), Math.abs(rotAxis.z)];
  const ai = ra.indexOf(1);
  const axis = ['x', 'y', 'z'][ai];
  const sign = Math.sign(rotAxis.getComponent(ai)) * Math.sign(best.dot);
  const layer = drag.cubie.userData.pos[ai];
  drag = null;
  if (state.def.mirror && layer === 0) { setStatus('On the mirror cube, turn the outer faces.'); return; }
  doMove({ axis, layer, turns: sign });
});
function polyDrag(dx, dy) {
  const P = state.poly, d = drag; drag = null;
  const len = Math.hypot(dx, dy);
  let best = null;
  P.G.moves.forEach((m, i) => {
    if (m.kind === 'tip') return;
    if (!layerPieces(P, { m: i }).includes(d.piece)) return;
    const t = m.axis.clone().cross(d.point); // motion of the touched point for a +angle turn
    if (t.lengthSq() < 1e-4) return;
    const p0 = d.point.clone().project(camera), p1 = d.point.clone().addScaledVector(t.normalize(), 0.4).project(camera);
    const sx = (p1.x - p0.x) * canvas.clientWidth / 2, sy = -(p1.y - p0.y) * canvas.clientHeight / 2;
    const sl = Math.hypot(sx, sy);
    if (sl < 3) return;
    const cos = (dx * sx + dy * sy) / (len * sl);
    if (!best || Math.abs(cos) > Math.abs(best.cos)) best = { i, cos };
  });
  if (!best || Math.abs(best.cos) < 0.5) return;
  // a +angle turn is anticlockwise seen from outside = turns -1 in our notation
  doMove({ poly: true, m: best.i, turns: best.cos > 0 ? -1 : 1 });
}
function endDrag(e) { if (drag && e.pointerId === drag.id) drag = null; controls.enabled = true; }
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// keyboard (desktop) ------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
  const f = e.key.toUpperCase();
  if ('URFDLB'.includes(f) && f.length === 1) { doMove(moveFromNotation((padDepth > 1 ? padDepth : '') + f + (e.shiftKey ? "'" : ''))); e.preventDefault(); }
  if (e.key === ' ') { scramble(); e.preventDefault(); }
  if (e.key === 'Backspace') { undo(); e.preventDefault(); }
});

// puzzle picker -----------------------------------------------------------------
const picker = document.getElementById('picker');
picker.innerHTML = Object.entries(PUZZLES).map(([id, p]) => `<button data-p="${id}">${p.name}</button>`).join('');
function selectPuzzle(id) {
  if (!PUZZLES[id]) id = '3x3';
  queue.length = 0; if (animating) finishAnimation();
  picker.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === id));
  buildPuzzle(id); buildPad(); reset(); showBest();
  document.getElementById('puzzle-name').textContent = PUZZLES[id].name;
  document.getElementById('tutorial-link').href = { '2x2': '../rubiks-cube-2x2.html', '3x3': '../rubiks-cube-3x3.html', '4x4': '../rubiks-cube-4x4.html', '5x5': '../rubiks-cube.html', 'mirror': '../rubiks-cube-mirror.html', 'pyraminx': '../rubiks-cube-pyraminx.html', 'megaminx': '../rubiks-cube-megaminx.html' }[id];
  if (history.replaceState) history.replaceState(null, '', '#' + id);
  store('cubelab-puzzle', id);
  if (['2x2', '3x3'].includes(PUZZLES[id].solver) && !worker) setTimeout(() => ask(PUZZLES[id].solver === '2x2' ? 'warm2' : 'warm'), 1500);
  pyraModel = null;
}
picker.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) selectPuzzle(b.dataset.p); });
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (PUZZLES[id] && (!state || state.id !== id)) selectPuzzle(id); });

ui.btnScramble.onclick = scramble; ui.btnUndo.onclick = undo; ui.btnReset.onclick = reset; ui.btnSolve.onclick = solve;
ui.btnStep.onclick = () => { if (!animating && !queue.length) { playing = false; stepSolution(); } };
ui.btnPlay.onclick = () => { playing = !playing; updatePlayButton(); if (playing && !animating && !queue.length) stepSolution(); };
document.getElementById('btn-view').onclick = frameCamera;
document.getElementById('btn-pad').onclick = (e) => { document.body.classList.toggle('pad-open'); e.currentTarget.classList.toggle('on'); setTimeout(resize, 50); };

// ---------------------------------------------------------------- start
selectPuzzle(location.hash.slice(1) || load('cubelab-puzzle') || '3x3');
function loop(now) {
  resize(); tick(now); controls.update();
  if (arrowDirty && arrowMove) { arrowDirty = false; buildArrow(arrowMove); }
  if (timerOn) ui.timer.textContent = fmt(now - timerStart);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.cubeLab = { arrows: () => arrowGroup.children.length, isSolved, facelets, doMove, moveFromNotation, scramble, solve, state: () => state, busy: () => !!animating || queue.length > 0, solution: () => solutionMoves };
