import * as THREE from 'three';

// The hands you see as you use things: one smooth skin over bones, so the fingers bend at their joints.
// A right hand is made palm down, its fingers pointing away (−z), its thumb to the left (−x) and its wrist at 0;
// the left one is the same hand in a mirror. Lengths are in metres, for someone of the usual height.

const { PI, sin, cos, hypot, max, min, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (n, a, b) => min(b, max(a, n)), lerp = (a, b, t) => a + (b - a) * t;

// ── the bones ── where each finger starts, which way it points (to the side), how long and how thick its three parts are
export const FINGERS = [
  { at: [-0.0305, 0.003, -0.091], out: 0.09, len: [0.043, 0.026, 0.0195], r: [0.0098, 0.0088, 0.008, 0.0066] },
  { at: [-0.0095, 0.0055, -0.096], out: 0.015, len: [0.047, 0.03, 0.0205], r: [0.01, 0.009, 0.0081, 0.0068] },
  { at: [0.0115, 0.0035, -0.0915], out: -0.065, len: [0.043, 0.028, 0.0205], r: [0.0096, 0.0086, 0.0077, 0.0064] },
  { at: [0.0305, -0.0005, -0.082], out: -0.16, len: [0.034, 0.02, 0.0175], r: [0.0084, 0.0074, 0.0067, 0.0056] },
];
export const THUMB = { at: [-0.0205, -0.009, -0.02], len: [0.044, 0.0335, 0.0255], r: [0.0145, 0.0112, 0.0104, 0.0078], to: V(-0.66, -0.16, -0.73).normalize(), bends: V(0.62, -0.62, -0.35).normalize() };
const chain = () => { // → [{ from, to, q (which way it is turned), r0, r1, up }] five fingers of three parts
  const out = [];
  FINGERS.forEach((f) => { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), f.out), d = V(0, 0, -1).applyQuaternion(q); let p = V(...f.at); f.len.forEach((l, i) => { const to = p.clone().addScaledVector(d, l); out.push({ from: p, to, q, r0: f.r[i], r1: f.r[i + 1], len: l }); p = to; }); });
  const z = THUMB.to.clone().negate(), y = THUMB.bends.clone().addScaledVector(THUMB.to, -THUMB.bends.dot(THUMB.to)).normalize().negate(), x = y.clone().cross(z).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); let p = V(...THUMB.at);
  THUMB.len.forEach((l, i) => { const to = p.clone().addScaledVector(THUMB.to, l); out.push({ from: p, to, q, r0: THUMB.r[i], r1: THUMB.r[i + 1], len: l }); p = to; }); return out;
};

// ── the skin ── how far a point is from the surface of a hand made of rounded rods and lumps that run into each other
const melt = (a, b, k) => { const h = max(k - Math.abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const rodAway = (x, y, z, a, b, r0, r1, flat = 1) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(x - a.x - dx * t, (y - a.y - dy * t) * flat, z - a.z - dz * t) - r0 - (r1 - r0) * t; };
const lump = (x, y, z, c, r) => { const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2], k = hypot(px, py, pz), g = hypot(px / r[0], py / r[1], pz / r[2]); return k < 1e-6 ? -min(...r) : (k * (k - 1)) / g; };
function skinOf(parts) {
  const wrist = V(0.001, 0, 0.004), end = V(0.002, -0.002, 0.13), roots = FINGERS.map((f) => V(...f.at)), heel = [V(-0.019, 0, -0.012), V(-0.007, 0.002, -0.012), V(0.006, 0.0015, -0.011), V(0.018, -0.002, -0.009)];
  const palm = (x, y, z) => {
    let d = 9; for (let i = 0; i < 4; i++) d = melt(d, rodAway(x, y, z, heel[i], roots[i], 0.0145, 0.0118 - i * 0.0004, 1.06), 0.014);
    d = melt(d, lump(x, y, z, [-0.0205, -0.0105, -0.034], [0.0165, 0.0135, 0.031]), 0.014); // the ball of the thumb
    d = melt(d, lump(x, y, z, [0.0225, -0.0095, -0.035], [0.0135, 0.012, 0.034]), 0.012);
    d = melt(d, lump(x, y, z, [0, -0.0075, -0.083], [0.037, 0.009, 0.012]), 0.01); // the pads below the fingers
    d = melt(d, rodAway(x / 1.32, y, z, V(wrist.x / 1.32, 0, wrist.z), V(end.x / 1.32, end.y, end.z), 0.0195, 0.0245), 0.02);
    for (let i = 0; i < 4; i++) d = melt(d, lump(x, y, z, [roots[i].x, roots[i].y + 0.0052, roots[i].z + 0.001], [0.0083, 0.0072, 0.0095]), 0.008); return d; // knuckles
  };
  const finger = (x, y, z, f) => { let d = 9; for (let i = 0; i < 3; i++) { const b = parts[f * 3 + i]; d = melt(d, rodAway(x, y, z, b.from, b.to, b.r0 * (i ? 1.035 : 1), b.r1 * (i < 2 ? 1.035 : 1)), 0.003); if (f === 4 && i === 2) d = melt(d, lump(x, y, z, [b.from.x * 0.45 + b.to.x * 0.55, b.from.y * 0.45 + b.to.y * 0.55, b.from.z * 0.45 + b.to.z * 0.55], [0.0106, 0.0088, 0.0112]), 0.006); } return d; };
  return (x, y, z) => { let d = palm(x, y, z); for (let f = 0; f < 5; f++) d = melt(d, finger(x, y, z, f), f === 4 ? 0.013 : 0.0065); return d; };
}
// a net laid over it: one point in every small cube that the surface passes through
export function meshOf(away, lo, hi, s) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), pos = [], at = new Int32Array(nx * ny * nz).fill(-1), idx = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = away(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const E = 0.0004, grad = (x, y, z) => { const g = [away(x + E, y, z) - away(x - E, y, z), away(x, y + E, z) - away(x, y - E, z), away(x, y, z + E) - away(x, y, z - E)], l = hypot(...g) || 1; return g.map((v) => v / l); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const v = (a, b, e) => D[id(i + a, j + b, k + e)];
    const edge = (a, b) => { const p = v(...a), q = v(...b); if (p < 0 === q < 0) return; const t = p / (p - q); x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; c++; };
    for (const [a, b] of EDGES) edge(a, b); if (!c) continue; let X = lo[0] + (i + x / c) * s, Y = lo[1] + (j + y / c) * s, Z = lo[2] + (k + z / c) * s;
    for (let q = 0; q < 2; q++) { const d = away(X, Y, Z), g = grad(X, Y, Z); X -= g[0] * d; Y -= g[1] * d; Z -= g[2] * d; } at[id(i, j, k)] = pos.length / 3; pos.push(X, Y, Z);
  }
  const quad = (a, b, c, d, flip) => { const q = [a, b, c, d].map((c2) => at[id(...c2)]); if (q.some((x) => x < 0)) return; if (flip) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; if (a !== D[id(i + 1, j, k)] < 0) quad([i, j - 1, k - 1], [i, j, k - 1], [i, j, k], [i, j - 1, k], !a); if (a !== D[id(i, j + 1, k)] < 0) quad([i - 1, j, k - 1], [i - 1, j, k], [i, j, k], [i, j, k - 1], !a); if (a !== D[id(i, j, k + 1)] < 0) quad([i - 1, j - 1, k], [i, j - 1, k], [i, j, k], [i - 1, j, k], !a); }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) nor.set(grad(pos[i], pos[i + 1], pos[i + 2]), i); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i >> 1) & 1, i >> 2]), EDGES = CORNERS.flatMap((a) => [0, 1, 2].filter((k) => !a[k]).map((k) => { const b = [...a]; b[k] = 1; return [a, b]; }));

let shape = null; // made once, the first time hands are needed: { geo, parts }
export function handShape() {
  if (shape) return shape; const parts = chain(), geo = meshOf(skinOf(parts), [-0.108, -0.045, -0.212], [0.056, 0.032, 0.1], 0.0034), p = geo.attributes.position, N = p.count, si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), col = new Float32Array(N * 3), nor = geo.attributes.normal;
  // which bones move which bit of skin: the nearest ones, a little of each by a joint (0 the wrist, 1 the arm, then five fingers of three)
  for (let i = 0; i < N; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = parts.map((b) => rodAway(x, y, z, b.from, b.to, b.r0, b.r1)); let best = 0; for (let j = 1; j < 15; j++) if (d[j] < d[best]) best = j;
    const f = Math.floor(best / 3), root = parts[f * 3], along = (b) => ((x - b.from.x) * (b.to.x - b.from.x) + (y - b.from.y) * (b.to.y - b.from.y) + (z - b.from.z) * (b.to.z - b.from.z)) / b.len, thumb = f === 4, w = [], s0 = along(root), into = thumb ? clamp((s0 + 0.002) / 0.026, 0, 1) * clamp(1.5 - max(0, d[best]) / 0.008, 0, 1) : clamp((s0 + 0.007) / 0.014, 0, 1) * clamp(1 - max(0, d[best]) / 0.01, 0, 1);
    let left = 1; const arm = clamp((z + 0.004) / 0.02, 0, 1); w.push([0, (1 - into) * (1 - arm)], [1, (1 - into) * arm]); left = into;
    for (let k = 2; k > 0; k--) { const b = parts[f * 3 + k], t = clamp((along(b) + b.r0 * 0.75) / (b.r0 * 1.5), 0, 1), e = t * t * (3 - 2 * t); w.push([2 + f * 3 + k, left * e]); left *= 1 - e; } w.push([2 + f * 3, left]);
    w.sort((a, b) => b[1] - a[1]); const sum = w.slice(0, 4).reduce((a, b) => a + b[1], 0) || 1; for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k][0]; sw[i * 4 + k] = w[k][1] / sum; }
    // fingertips, knuckles and palms are a little pinker
    const under = clamp(-nor.getY(i), 0, 1), tip = max(...[0, 1, 2, 3, 4].map((q) => clamp(1 - hypot(x - parts[q * 3 + 2].to.x, y - parts[q * 3 + 2].to.y, z - parts[q * 3 + 2].to.z) / 0.016, 0, 1))), joint = max(...parts.filter((_, q) => q < 12).map((b) => clamp(1 - hypot(x - b.from.x, y - b.from.y, z - b.from.z) / 0.014, 0, 1))) * clamp(nor.getY(i), 0, 1), k = clamp(under * 0.55 + tip * 0.7 + joint * 0.75, 0, 1);
    col[i * 3] = 1 + k * 0.05; col[i * 3 + 1] = 1 - k * 0.13; col[i * 3 + 2] = 1 - k * 0.12;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); shape = { geo, parts }; return shape;
}

// ── how the fingers are held ── for each finger, how far its three joints bend, and how far it is spread; the thumb last
const F = (a, b, c, s = 0) => [a, b, c, s], all = (f, t) => [f, f, f, f, t];
export const POSES = {
  open: [F(0.16, 0.2, 0.12), F(0.2, 0.24, 0.14), F(0.24, 0.28, 0.16), F(0.28, 0.32, 0.18), F(0.05, 0.12, 0.1)],
  flat: all(F(-0.04, 0.05, 0.03), F(-0.12, 0.04, 0)), spread: [F(0, 0.05, 0.04, 0.14), F(0, 0.05, 0.04, 0.03), F(0, 0.05, 0.04, -0.08), F(0, 0.05, 0.04, -0.2), F(-0.3, 0, 0)],
  rest: [F(0.3, 0.34, 0.2), F(0.32, 0.38, 0.22), F(0.34, 0.4, 0.24), F(0.36, 0.42, 0.24), F(0.12, 0.2, 0.15)],
  cup: [F(0.35, 0.42, 0.26, -0.05), F(0.36, 0.44, 0.28), F(0.4, 0.46, 0.28), F(0.46, 0.5, 0.3, 0.05), F(0.18, 0.2, 0.12)],
  point: [F(-0.02, 0.06, 0.04), F(1.32, 1.5, 0.8), F(1.38, 1.52, 0.8), F(1.4, 1.5, 0.8), F(0.42, 0.62, 0.5)],
  pinch: [F(0.78, 0.72, 0.38), F(0.82, 0.8, 0.42), F(0.62, 0.72, 0.4), F(0.52, 0.66, 0.36), F(0.44, 0.36, 0.3)],
  fist: [F(1.42, 1.62, 0.95), F(1.44, 1.64, 0.95), F(1.46, 1.64, 0.95), F(1.46, 1.6, 0.95), F(0.62, 0.72, 0.72)],
  strum: [F(0.55, 0.7, 0.4), F(0.6, 0.76, 0.42), F(0.62, 0.76, 0.42), F(0.56, 0.7, 0.4), F(0.1, 0.24, 0.2)],
  keys: [F(0.42, 0.52, 0.34), F(0.44, 0.56, 0.36), F(0.44, 0.54, 0.34), F(0.36, 0.46, 0.3), F(0.02, 0.1, 0.12)],
};
// round something that thick (its half width, in metres)
const GRIPS = [[0.004, F(1.4, 1.66, 1.0), F(0.6, 0.7, 0.66)], [0.012, F(1.22, 1.5, 0.85), F(0.52, 0.56, 0.5)], [0.022, F(1.0, 1.22, 0.72), F(0.42, 0.42, 0.36)], [0.036, F(0.78, 0.9, 0.55), F(0.28, 0.32, 0.26)], [0.055, F(0.52, 0.64, 0.42), F(0.12, 0.24, 0.2)], [0.1, F(0.26, 0.36, 0.26), F(-0.04, 0.12, 0.1)]];
export const grip = (r) => { let i = 0; while (i < GRIPS.length - 2 && r > GRIPS[i + 1][0]) i++; const [a, f, t] = GRIPS[i], [b, g, u] = GRIPS[i + 1], k = clamp((r - a) / (b - a), 0, 1), mix = (p, q) => p.map((x, j) => lerp(x, q[j], k)); return all(mix(f, g), mix(t, u)); };
const poseOf = (p) => (Array.isArray(p) ? p : POSES[p] || POSES.open);
// where the middle of something that thick is held, from the wrist
export const palmAt = (r) => V(0, -0.0145 - r, -0.079 + min(r, 0.05) * 0.12);

// where something small is held between finger and thumb, from the wrist: worked out from how the fingers bend
let pinched = null;
export const pinchAt = () => {
  if (pinched) return pinched; const parts = chain(), P = POSES.pinch, end = (f) => { let q = parts[f * 3].q.clone(); const p = parts[f * 3].from.clone(); for (let j = 0; j < 3; j++) { q = q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-P[f][j], 0, 0))); p.addScaledVector(V(0, 0, -1).applyQuaternion(q), parts[f * 3 + j].len); } return p; }; pinched = end(0).add(end(4)).multiplyScalar(0.5); return pinched;
};

// ── how they look ── chosen by the person, kept on their account
export const HANDS = { skin: '#c68d6a', glove: 'none', hue: '#5a3d28', sleeve: '#4a5568', nails: 'round', nail: '', bare: false, legs: '#3d4657', boots: '#3a2618', sound: true };
export const SKINS = ['#f3d3bd', '#e6b795', '#c68d6a', '#a06a48', '#75482f', '#4a2d20', '#7fa36a', '#6a9fb5', '#8f86c4', '#9aa0a8'];
export const GLOVES = [['none', 'Bare hands'], ['leather', 'Leather gloves'], ['steel', 'Gauntlets'], ['suit', 'Space suit']];
const nailShape = () => { const g = new THREE.SphereGeometry(1, 18, 12, 0, PI * 2, 0, PI / 2); g.scale(0.0056, 0.0022, 0.0076); return g; }, clawShape = () => { const g = new THREE.ConeGeometry(0.0048, 0.021, 12, 5); g.rotateX(-PI / 2); g.translate(0, 0, -0.0085); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - (p.getZ(i) * 34) ** 2 * 0.006); g.computeVertexNormals(); return g; };

const smooth = (t) => t * t * (3 - 2 * t), Q = (x = 0, y = 0, z = 0, order = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
export const turned = Q;
// Two hands that belong to a camera. Where one is wanted is told in the camera's own space, as for a right hand on the right and a left hand on the left.
export function createHands(camera) {
  const root = new THREE.Group(), own = [], keep = (x) => { own.push(x); return x; }; root.name = 'hands'; root.visible = false; camera.add(root);
  const skin = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 })), nail = keep(new THREE.MeshStandardMaterial({ roughness: 0.28 })), cloth = keep(new THREE.MeshStandardMaterial({ roughness: 0.95 })), trim = keep(new THREE.MeshStandardMaterial({ roughness: 0.8 }));
  let size = 1, look = { ...HANDS }; const nails = keep(nailShape()), claws = keep(clawShape());
  const sleeve = keep(new THREE.LatheGeometry([[0.031, 0.034], [0.0335, 0.031], [0.0365, 0.034], [0.0385, 0.05], [0.041, 0.09], [0.046, 0.2], [0.055, 0.36], [0.06, 0.75]].map(([r, y]) => new THREE.Vector2(r, y)), 36)); sleeve.rotateX(PI / 2); sleeve.scale(1.14, 0.94, 1); const band = keep(new THREE.TorusGeometry(0.0375, 0.0036, 10, 40)); band.scale(1.14, 0.94, 1.6); band.translate(0, 0, 0.05);
  const one = (side) => {
    const { geo, parts } = handShape(), g = new THREE.Group(), flip = new THREE.Group(), bones = [new THREE.Bone(), new THREE.Bone()], mesh = new THREE.SkinnedMesh(geo, skin); flip.scale.x = side === 'L' ? -1 : 1; flip.add(g); root.add(flip); bones[0].add(bones[1]);
    const rest = parts.map((b, i) => { const B = new THREE.Bone(), up = i % 3 ? parts[i - 1] : null; if (up) { B.position.set(0, 0, -up.len); bones[2 + i - 1].add(B); } else { B.position.copy(b.from); B.quaternion.copy(b.q); bones[0].add(B); } bones.push(B); return up ? new THREE.Quaternion() : b.q.clone(); });
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; g.add(mesh);
    const tips = [0, 1, 2, 3, 4].map((f) => { const b = parts[f * 3 + 2], m = new THREE.Mesh(nails, nail), k = (b.r1 / 0.0067) * (f === 4 ? 1.12 : 1); m.position.set(0, b.r1 * 0.7, -b.len * 0.74); m.rotation.x = -0.1; m.scale.setScalar(k); bones[2 + f * 3 + 2].add(m); m.frustumCulled = false; return m; });
    const S = new THREE.Mesh(sleeve, cloth), T = new THREE.Mesh(band, trim); S.frustumCulled = T.frustumCulled = false; bones[1].add(S, T);
    const now = { p: V(0.2, -0.6, -0.2), q: Q(), pose: poseOf('open').map((x) => [...x]) }, s = { side, g, bones, rest, tips, S, T, now, from: null, goal: null, t: 1, ms: 1, shown: false, done: null, held: new THREE.Group() }; g.add(s.held); return s;
  };
  let pair = null; const make = () => { if (!pair) { pair = { R: one('R'), L: one('L') }; dress(look); } return pair; };
  const dress = (d) => {
    look = { ...HANDS, ...d }; const G = look.glove; skin.color.set(G === 'none' ? look.skin : G === 'steel' ? '#aab1b8' : G === 'suit' ? '#e8ecef' : look.hue); skin.roughness = G === 'steel' ? 0.32 : G === 'suit' ? 0.6 : G === 'leather' ? 0.72 : 0.56; skin.metalness = G === 'steel' ? 0.85 : 0; skin.vertexColors = G === 'none'; skin.needsUpdate = true;
    const base = new THREE.Color(look.skin); nail.color.set(look.nail || (look.nails === 'claws' ? '#2c2622' : `#${base.clone().lerp(new THREE.Color('#ffd9cf'), 0.42).getHexString()}`)); cloth.color.set(G === 'suit' ? '#dfe5ea' : look.sleeve); trim.color.set(cloth.color).multiplyScalar(0.62);
    if (pair) for (const h of Object.values(pair)) { h.tips.forEach((m) => { m.visible = G === 'none'; m.geometry = look.nails === 'claws' ? claws : nails; }); h.S.visible = h.T.visible = !look.bare || G === 'suit'; }
  };
  const settle = (h) => { h.now.pose.forEach((f, i) => f.forEach((v, j) => { if (j === 3) return; const B = h.bones[2 + i * 3 + j], r = h.rest[i * 3 + j]; B.quaternion.copy(r).multiply(Q(-v, j ? 0 : -(f[3] || 0), 0)); })); };
  const ELBOW = V(0.24, -0.46, 0.1), tmp = V(), inv = new THREE.Quaternion();
  const api = {
    root, dress, size: (k) => { size = k; }, scale: () => size, look: () => look, held: (side) => make()[side].held,
    // move one there: goal → { p, q, pose? } in the camera's space, or a function that says so at every moment · resolves when it has arrived
    to(side, goal, pose = 'open', ms = 420) { const h = make()[side]; if (!h.shown) { h.shown = true; h.now.p.set(0.2, -0.52, -0.16); h.now.q.copy(Q(-0.5, 0.2, 0)); } root.visible = true; h.done?.(false); h.from = { p: h.now.p.clone(), q: h.now.q.clone(), pose: h.now.pose.map((x) => [...x]) }; h.goal = typeof goal === 'function' ? goal : () => goal; h.pose = poseOf(pose); h.t = 0; h.ms = max(1, ms); h.away = false; return new Promise((done) => { h.done = done; }); },
    pose(side, pose, ms = 220) { const h = make()[side]; h.pose0 = h.now.pose.map((x) => [...x]); h.pose = poseOf(pose); h.pt = 0; h.pms = ms; },
    away(side, ms = 420) { if (!pair || !pair[side].shown) return Promise.resolve(true); const h = pair[side], end = { p: V(0.22, -0.56, -0.14), q: Q(-0.6, 0.2, 0) }; const p = api.to(side, end, 'open', ms); h.away = true; return p; },
    at: (side) => make()[side].now, shown: (side) => !!pair?.[side].shown,
    update(dt, still) {
      if (!pair || !root.visible) return; let any = false; const t = performance.now() / 1000;
      for (const h of Object.values(pair)) {
        h.g.parent.visible = h.shown; if (!h.shown) continue; any = true; const g = h.goal(t); h.t = still ? 1 : min(1, h.t + (dt * 1000) / h.ms); const k = smooth(h.t), want = g.pose ? poseOf(g.pose) : h.pose;
        h.now.p.lerpVectors(h.from.p, g.p, k); if (k < 1) h.now.p.y += sin(k * PI) * 0.012; h.now.q.copy(h.from.q).slerp(g.q, k); const past = h.pose0 && h.t >= 1 ? h.pose0 : h.from.pose; let kp = k; if (h.pose0) { h.pt = min(1, h.pt + (dt * 1000) / h.pms); kp = h.t < 1 ? k : smooth(h.pt); if (h.pt >= 1) h.pose0 = null; } h.now.pose = want.map((f, i) => f.map((v, j) => lerp(past[i][j] || 0, v || 0, kp)));
        h.g.position.copy(h.now.p); h.g.quaternion.copy(h.now.q); h.g.scale.setScalar(size); settle(h);
        tmp.copy(ELBOW).sub(h.now.p).normalize().applyQuaternion(inv.copy(h.now.q).invert()); const lean = Math.acos(clamp(tmp.z, -1, 1)), cap = min(1, 1.15 / (lean || 1)); h.bones[1].quaternion.slerpQuaternions(new THREE.Quaternion(), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), tmp), cap); // the arm comes from the elbow, as far as a wrist can bend
        if (h.t >= 1) { if (h.done) { const f = h.done; h.done = null; f(true); } if (h.away) h.shown = false; }
      }
      if (!any) root.visible = false;
    },
    hide() { if (!pair) return; for (const h of Object.values(pair)) { h.done?.(false); h.done = null; h.shown = false; h.held.clear(); } root.visible = false; },
    dispose() { api.hide(); camera.remove(root); if (pair) for (const h of Object.values(pair)) h.bones[0].parent.skeleton.dispose(); own.forEach((o) => o.dispose()); },
  };
  return api;
}
