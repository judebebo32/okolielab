// Polyhedral twisty puzzles for Cube Lab: Pyraminx (tetrahedron, 120° vertex turns) and
// Megaminx (dodecahedron, 72° face turns). Every piece rotates about the origin, so a piece's
// whole state is one quaternion; layers are chosen by where each piece's centroid currently is.
import * as THREE from 'three';

const PHI = (1 + Math.sqrt(5)) / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// face colours
const PYRA_COLORS = [0xffd500, 0xb71234, 0x009b48, 0x0046ad]; // yellow (bottom), red, green, blue
const MEGA_COLORS = [0xffffff, 0x0046ad, 0xb71234, 0x009b48, 0x7b2fbe, 0xffd500, 0x9aa3ad, 0x7fd6ff, 0xff8a00, 0xff7fb0, 0x9bd03b, 0xfff3a6];

// ------------------------------------------------------------------ geometry
function pyraminxGeometry() {
  const R = 2.3, rb = R * Math.sqrt(8) / 3, yb = -R / 3;
  const base = (deg) => V(rb * Math.sin(deg * Math.PI / 180), yb, rb * Math.cos(deg * Math.PI / 180));
  const verts = [V(0, R, 0), base(-60), base(60), base(180)]; // U, L (front-left), R (front-right), B (back)
  const axes = verts.map(v => v.clone().normalize());
  const facelets = [], faces = [];
  for (let f = 0; f < 4; f++) {
    let vids = [0, 1, 2, 3].filter(i => i !== f);
    const n = verts[f].clone().negate().normalize();
    const e = verts[vids[1]].clone().sub(verts[vids[0]]).cross(verts[vids[2]].clone().sub(verts[vids[0]]));
    if (e.dot(n) < 0) vids = [vids[0], vids[2], vids[1]]; // counter-clockwise seen from outside
    const tri = vids.map(i => verts[i]);
    faces.push({ normal: n, color: PYRA_COLORS[f], name: f });
    const P = (a, b) => tri[0].clone().multiplyScalar((3 - a - b) / 3).add(tri[1].clone().multiplyScalar(a / 3)).add(tri[2].clone().multiplyScalar(b / 3));
    const ek = (i, j) => 'e' + [vids[i], vids[j]].sort().join('');
    const upKey = { '0,0': 't' + vids[0], '2,0': 't' + vids[1], '0,2': 't' + vids[2], '1,0': ek(0, 1), '0,1': ek(0, 2), '1,1': ek(1, 2) };
    const dnKey = { '0,0': 'c' + vids[0], '1,0': 'c' + vids[1], '0,1': 'c' + vids[2] };
    for (let a = 0; a < 3; a++) for (let b = 0; a + b < 3; b++) {
      facelets.push({ pts: [P(a, b), P(a + 1, b), P(a, b + 1)], face: f, key: upKey[a + ',' + b] });
      if (a + b < 2) facelets.push({ pts: [P(a + 1, b), P(a + 1, b + 1), P(a, b + 1)], face: f, key: dnKey[a + ',' + b] });
    }
  }
  const names = ['U', 'L', 'R', 'B'];
  const moves = [];
  axes.forEach((a, i) => {
    moves.push({ name: names[i], axis: a, cut: R / 9, order: 3, kind: 'layer' });
    moves.push({ name: names[i].toLowerCase(), axis: a, cut: R * 5 / 9, order: 3, kind: 'tip' });
  });
  return { R, verts, faces, facelets, moves, depth: 0.55, inset: 0.84,
    arrow: { layer: { offset: R * 0.33, radius: R * 0.98 }, tip: { offset: R * 0.78, radius: R * 0.42 } } };
}

function megaminxGeometry() {
  const R = 2.35;
  const raw = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) raw.push(V(x, y, z));
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
    raw.push(V(0, s1 / PHI, s2 * PHI)); raw.push(V(s1 / PHI, s2 * PHI, 0)); raw.push(V(s1 * PHI, 0, s2 / PHI));
  }
  const nrm = [];
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { nrm.push(V(0, s1 * PHI, s2)); nrm.push(V(s1 * PHI, s2, 0)); nrm.push(V(s2, 0, s1 * PHI)); }
  nrm.forEach(n => n.normalize());
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, PHI, 1).normalize(), V(0, 1, 0));
  const ref = nrm.map(n => n.clone().applyQuaternion(q)).find(n => n.y > 0.2 && n.y < 0.9);
  const q2 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.atan2(ref.x, ref.z)).multiply(q);
  const normals = nrm.map(n => n.clone().applyQuaternion(q2));
  const verts = raw.map(v => v.applyQuaternion(q2).normalize().multiplyScalar(R));
  const ang = (n) => (Math.atan2(n.x, n.z) + 2 * Math.PI + 1e-6) % (2 * Math.PI);
  const top = normals.find(n => n.y > 0.9), bottom = normals.find(n => n.y < -0.9);
  const upper = normals.filter(n => n.y > 0.2 && n.y < 0.9).sort((a, b) => ang(a) - ang(b));
  const lower = normals.filter(n => n.y < -0.2 && n.y > -0.9).sort((a, b) => ang(a) - ang(b));
  const N = [top, ...upper, ...lower, bottom];
  const names = ['U', 'F', 'R', 'BR', 'BL', 'L', 'DR', 'DBR', 'DB', 'DBL', 'DL', 'D'];
  const faces = N.map((n, i) => ({ normal: n.clone(), color: MEGA_COLORS[i], name: names[i] }));
  const facelets = [];
  const s = 0.3;
  const vkey = (v) => v.toArray().map(x => x.toFixed(3)).join(',');
  faces.forEach((F, fi) => {
    const fv = verts.filter(v => v.clone().normalize().dot(F.normal) > 0.75);
    const c = fv.reduce((a, v) => a.add(v), V(0, 0, 0)).multiplyScalar(1 / 5);
    const u = fv[0].clone().sub(c).normalize(), w = F.normal.clone().cross(u);
    fv.sort((a, b) => Math.atan2(a.clone().sub(c).dot(w), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(w), b.clone().sub(c).dot(u)));
    const P = (i) => fv[(i + 5) % 5];
    const A = (i) => P(i).clone().lerp(P(i + 1), s);
    const B = (i) => P(i).clone().lerp(P(i - 1), s);
    const X = (i) => A(i).clone().add(B(i)).sub(P(i));
    for (let i = 0; i < 5; i++) {
      facelets.push({ pts: [P(i), A(i), X(i), B(i)], face: fi, key: 'v' + vkey(P(i)) });
      const mid = P(i).clone().add(P(i + 1)).multiplyScalar(0.5);
      facelets.push({ pts: [A(i), B(i + 1), X(i + 1), X(i)], face: fi, key: 'e' + vkey(mid) });
    }
    facelets.push({ pts: [0, 1, 2, 3, 4].map(X), face: fi, key: 'f' + fi });
  });
  const moves = faces.map((F, i) => ({ name: names[i], axis: F.normal.clone(), cut: null, order: 5, kind: 'face' }));
  return { R, verts, faces, facelets, moves, depth: 0.5, inset: 0.84, dodeca: true, coreQuat: q2.clone() };
}

// ------------------------------------------------------------------ meshes
const blackMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
function polyGeometry(pts) {
  const pos = [];
  for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function prismGeometry(top, depthScale) {
  const bot = top.map(p => p.clone().multiplyScalar(depthScale));
  const pos = [];
  const tri = (a, b, c) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let i = 1; i < top.length - 1; i++) { tri(top[0], top[i], top[i + 1]); tri(bot[0], bot[i + 1], bot[i]); }
  for (let i = 0; i < top.length; i++) { const j = (i + 1) % top.length; tri(top[i], bot[i], bot[j]); tri(top[i], bot[j], top[j]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function buildPoly(kind, root) {
  const G = kind === 'pyraminx' ? pyraminxGeometry() : megaminxGeometry();
  const pieceMap = new Map();
  const stickers = [];
  const slotCentroids = [], slotNormals = [];
  G.facelets.forEach((f, idx) => {
    const n = G.faces[f.face].normal;
    const c = f.pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / f.pts.length);
    f.centroid = c; f.index = idx;
    slotCentroids.push(c.clone()); slotNormals.push(n.clone());
    if (!pieceMap.has(f.key)) pieceMap.set(f.key, { key: f.key, facelets: [] });
    pieceMap.get(f.key).facelets.push(f);
  });
  const pieces = [];
  for (const p of pieceMap.values()) {
    const g = new THREE.Group();
    const centroid = V(0, 0, 0);
    for (const f of p.facelets) {
      const n = G.faces[f.face].normal;
      const body = new THREE.Mesh(prismGeometry(f.pts, 1 - G.depth), blackMat);
      body.userData.piece = g;
      g.add(body);
      const c = f.centroid;
      const inner = f.pts.map(q => q.clone().sub(c).multiplyScalar(G.inset).add(c).addScaledVector(n, 0.012));
      const mat = new THREE.MeshStandardMaterial({ color: G.faces[f.face].color, roughness: 0.4, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
      const st = new THREE.Mesh(polyGeometry(inner), mat);
      st.userData = { piece: g, slot: f.index, color: f.face, normal: n.clone(), centroid: c.clone() };
      g.add(st);
      stickers.push(st);
      centroid.add(c);
    }
    centroid.multiplyScalar(1 / p.facelets.length);
    g.userData = { home: centroid, key: p.key, slots: p.facelets.map(f => f.index) };
    root.add(g);
    pieces.push(g);
  }
  // Megaminx layer cut: midway between pieces touching a face and the rest
  if (G.dodeca) {
    const a = G.moves[0].axis;
    const on = pieces.filter(p => p.userData.slots.some(s => G.facelets[s].face === 0)).map(p => p.userData.home.dot(a));
    const off = pieces.filter(p => !p.userData.slots.some(s => G.facelets[s].face === 0)).map(p => p.userData.home.dot(a));
    const cut = (Math.min(...on) + Math.max(...off)) / 2;
    G.moves.forEach(m => { m.cut = cut; });
    G.arrow = { face: { offset: Math.min(...on) * 0.98, radius: G.R * 0.72 } };
  }
  return { G, pieces, stickers, slotCentroids, slotNormals };
}

export function polyCore(P) {
  // dark core so gaps never show through while a layer turns
  if (P.G.dodeca) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(P.G.R * 0.7), blackMat);
    m.quaternion.copy(P.G.coreQuat);
    return m;
  }
  const v = P.G.verts.map(x => x.clone().multiplyScalar(0.72));
  const pos = [];
  [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]].forEach(t => t.forEach(i => pos.push(...v[i].toArray())));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, blackMat);
}

// ------------------------------------------------------------------ moves
const tmpV = new THREE.Vector3();
export function currentCentroid(piece, out = tmpV) { return out.copy(piece.userData.home).applyQuaternion(piece.quaternion); }
export function layerPieces(P, mv) {
  const m = P.G.moves[mv.m];
  return P.pieces.filter(p => currentCentroid(p).dot(m.axis) > m.cut);
}
export function moveQuat(P, mv, frac = 1) {
  const m = P.G.moves[mv.m];
  // clockwise as seen looking at the face / vertex = negative right-hand angle about the outward axis
  return new THREE.Quaternion().setFromAxisAngle(m.axis, -mv.turns * (2 * Math.PI / m.order) * frac);
}
export function polyNotation(P, mv) {
  const name = P.G.moves[mv.m].name;
  if (mv.turns === 1) return name;
  if (mv.turns === -1) return name + "'";
  return name + (Math.abs(mv.turns) === 2 ? (mv.turns > 0 ? '2' : "2'") : '');
}
export function polyParse(P, tok) {
  const m = tok.match(/^([A-Za-z]+)(2'|2|')?$/);
  if (!m) return null;
  const idx = P.G.moves.findIndex(x => x.name === m[1]);
  if (idx < 0) return null;
  const turns = m[2] === "'" ? -1 : m[2] === '2' ? 2 : m[2] === "2'" ? -2 : 1;
  return { poly: true, m: idx, turns };
}

// facelet colours by slot (which colour sits in each home sticker position)
export function polyColorsAt(P) {
  const out = new Array(P.slotCentroids.length);
  const c = new THREE.Vector3();
  for (const st of P.stickers) {
    c.copy(st.userData.centroid).applyQuaternion(st.userData.piece.quaternion);
    let best = 0, bd = Infinity;
    for (let i = 0; i < P.slotCentroids.length; i++) { const d = P.slotCentroids[i].distanceToSquared(c); if (d < bd) { bd = d; best = i; } }
    out[best] = st.userData.color;
  }
  return out;
}
export function polySolved(P) {
  const col = polyColorsAt(P);
  const byFace = {};
  P.G.facelets.forEach((f, i) => { (byFace[f.face] = byFace[f.face] || new Set()).add(col[i]); });
  return Object.values(byFace).every(s => s.size === 1);
}
// permutation of sticker slots caused by a move: sticker in slot i goes to perm[i]
export function polyMovePerm(P, mv) {
  const m = P.G.moves[mv.m];
  const q = moveQuat(P, mv);
  const homeLayer = new Set(P.pieces.filter(p => p.userData.home.dot(m.axis) > m.cut).flatMap(p => p.userData.slots));
  return P.slotCentroids.map((c, i) => {
    if (!homeLayer.has(i)) return i;
    const d = c.clone().applyQuaternion(q);
    let best = 0, bd = Infinity;
    P.slotCentroids.forEach((s, j) => { const e = s.distanceToSquared(d); if (e < bd) { bd = e; best = j; } });
    return best;
  });
}

// Piece model for the worker's exact solver (Pyraminx: edges + axial centres; tips are handled separately).
export function polyPieceModel(P, prefixes, moveIdxs) {
  const classes = prefixes.map(pre => ({
    slots: P.pieces.filter(p => p.userData.key[0] === pre).map(p => {
      const a = p.userData.home.clone().normalize();
      const u = new THREE.Vector3(0, 1, 0).cross(a); if (u.lengthSq() < 1e-6) u.set(1, 0, 0).cross(a); u.normalize();
      const w = a.clone().cross(u);
      return p.userData.slots.slice().sort((i, j) => {
        const ci = P.slotCentroids[i], cj = P.slotCentroids[j];
        return Math.atan2(ci.dot(w), ci.dot(u)) - Math.atan2(cj.dot(w), cj.dot(u));
      });
    }),
  }));
  const moves = [];
  moveIdxs.forEach(m => [1, -1].forEach(t => moves.push({ name: polyNotation(P, { m, turns: t }), perm: polyMovePerm(P, { m, turns: t }) })));
  const home = P.G.facelets.map(f => f.face);
  return { classes, moves, home };
}
export function applyPerm(colors, perm) { const out = new Array(colors.length); for (let i = 0; i < colors.length; i++) out[perm[i]] = colors[i]; return out; }
