import * as THREE from 'three';
import { block, mesh } from '../mesh';
import { buildHand } from './hand';
import { buildHead } from '../face';
import { footShape, FOOT } from '../face/parts';
import { byDetail } from '@/lib/detailSetting';
import { baseOf, sideOf } from './skeleton';

// Built-in stand-in parts, used until a part file is chosen. Each is built in
// its joint's frame at its current size. Limbs and the trunk are turned
// (lathe) shapes whose outline bulges with muscle and fat:
//   profile rows: [t along the part, radius, + per unit of muscle, + per unit of fat]
// (radius 1 = half the part's width; muscle and fat count from their usual
// 0.35 and 0.25, so a default body has the plain outline).
const PROFILE = {
  upperArm: [[0, 1.1, 0.2, 0.2], [0.16, 1.14, 0.3, 0.22], [0.42, 0.95, 0.3, 0.25], [0.75, 0.82, 0.12, 0.15], [1, 0.76, 0, 0.06]],
  lowerArm: [[0, 0.9, 0.25, 0.15], [0.3, 0.95, 0.28, 0.15], [1, 0.6, 0, 0.05]],
  upperLeg: [[0, 1, 0.05, 0.3], [0.3, 0.97, 0.25, 0.28], [1, 0.68, 0.06, 0.1]],
  lowerLeg: [[0, 0.88, 0.05, 0.1], [0.3, 0.9, 0.2, 0.15], [0.8, 0.6, 0, 0.06], [1, 0.55, 0, 0.05]],
  neck: [[0, 1.42, 0.6, 0.3], [0.5, 1, 0.2, 0.2], [1, 0.92, 0.05, 0.12]],
  pelvis: [[0, 0.85, 0, 0.18], [0.5, 1, 0, 0.25], [1, 0.86, 0.05, 0.25]],
  stomach: [[0, 0.97, 0.05, 0.25], [0.5, 0.88, 0.05, 0.45], [1, 0.97, 0.12, 0.2]],
  chest: [[0, 0.81, 0.12, 0.18], [0.5, 0.97, 0.22, 0.18], [0.76, 1, 0.22, 0.12], [0.87, 0.94, 0.2, 0.08], [1, 0.44, 0.16, 0.05]],
};
// Extra depth from muscle (pecs, calves) and fat (belly), per unit.
const DEPTH = { chest: [0.25, 0.15], stomach: [0.05, 0.6], pelvis: [0, 0.3], upperLeg: [0.1, 0.15], lowerLeg: [0.2, 0.05] };
// Where muscles and bones show: [t, how long, the way round (0 the front, PI the back), how wide, how far out, + per unit of muscle].
// The trunk has each on both sides.
const { PI } = Math;
const SHOWS = {
  chest: [[0.62, 0.2, 0.62, 0.5, 0.06, 0.26], [0.6, 0.24, 0, 0.15, -0.025, -0.06], [0.66, 0.2, 2.5, 0.45, 0.05, 0.1], [0.5, 0.6, PI, 0.2, -0.05, -0.08], [0.4, 0.25, 1.9, 0.4, 0.02, 0.16], [0.88, 0.12, 1.57, 0.55, 0.14, 0.06]],
  neck: [[0, 0.4, 0, 0.75, -0.3, 0], [0, 0.4, PI, 0.75, -0.36, 0]],
  stomach: [[0.5, 0.6, 0, 0.13, -0.018, -0.07], [0.28, 0.12, 0.3, 0.24, 0.005, 0.08], [0.72, 0.12, 0.3, 0.24, 0.005, 0.08], [0.5, 0.7, PI, 0.22, -0.05, -0.06]],
  pelvis: [[0.2, 0.35, 2.6, 0.5, 0.1, 0.08]],
  upperArm: [[0.5, 0.22, 0, 0.7, 0.07, 0.3], [0.4, 0.25, PI, 0.8, 0.06, 0.22]], lowerArm: [[0.24, 0.2, 0.5, 1, 0.07, 0.15], [0.02, 0.06, PI, 0.5, 0.05, 0]],
  upperLeg: [[0.4, 0.28, 0, 0.8, 0.07, 0.16], [0.45, 0.28, PI, 0.7, 0.05, 0.12]], lowerLeg: [[0.28, 0.17, PI, 0.8, 0.2, 0.3], [0.5, 0.4, 0, 0.35, 0.03, 0], [0.03, 0.07, 0, 0.55, 0.1, 0]],
};
const around = (a, b) => { const d = Math.abs(a - b) % (PI * 2); return Math.min(d, PI * 2 - d); }, bell = (v) => Math.exp(-v * v);
function shaped(g, base, len, m) {
  const list = SHOWS[base]; if (!list) return g; const p = g.attributes.position, trunk = ['chest', 'stomach', 'pelvis'].includes(base), rows = g.parameters.points.length;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = p.getY(i) / len; let a = Math.atan2(x, z), k = 1; if (trunk) a = Math.abs(a); for (const [at, long, turn, wide, out, more] of list) k += (out + more * m) * bell((t - at) / long) * bell(around(a, turn) / wide); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const n = g.attributes.normal, last = p.count - rows; // (where its two ends meet)
  for (let i = 0; i < rows; i++) { const v = new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, last + i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(last + i, v.x, v.y, v.z); }
  return g;
}
const SAMPLES = 28;

function radiusAt(rows, t, m, f) {
  let i = 0;
  while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
  const [t0, r0, m0, f0] = rows[i], [t1, r1, m1, f1] = rows[i + 1];
  const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
  const s = k * k * (3 - 2 * k);
  const lerp = (a, b) => a + (b - a) * s;
  return Math.max(0.3, lerp(r0, r1) + m * lerp(m0, m1) + f * lerp(f0, f1));
}

// A turned limb or trunk part with rounded ends, running up (+1) or down (−1).
function turned(base, dims, color, dir, skin) {
  const rows = PROFILE[base];
  const m = dims.muscle - 0.35, f = dims.fat - 0.25;
  const half = dims.width / 2;
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    pts.push(new THREE.Vector2(radiusAt(rows, t, m, f) * half, t * dims.len));
  }
  const g = new THREE.Group();
  const body = mesh(shaped(new THREE.LatheGeometry(pts, byDetail(24, 48, 72), Math.PI), base, dims.len, m), color, { skin, asIs: true });
  const [dm, df] = DEPTH[base] || [0, 0];
  const zScale = (dims.depth / dims.width) * (1 + dm * Math.max(0, m) + df * Math.max(0, f));
  body.scale.set(1, dir, zScale);
  g.add(body);
  // rounded ends, which also fill the joints between parts
  [0, 1].forEach((t) => {
    if (base === 'neck' && !t) return; // (it stands in the chest)
    const r = radiusAt(rows, t, m, f) * half;
    const cap = mesh(new THREE.SphereGeometry(r, skin ? 40 : 20, skin ? 24 : 12), color, { skin });
    cap.scale.set(1, Math.min(1, (dims.len * 0.5) / r) * (base === 'chest' && t ? 0.2 : 0.75), zScale);
    if (base === 'upperArm' && !t) cap.scale.y = 0.95; // the shoulder
    cap.position.y = dir * t * dims.len;
    g.add(cap);
  });
  return g;
}

function foot(dims, color, skin, side) {
  const g = new THREE.Group();
  if (skin) { const m = mesh(footShape(), color, { skin, asIs: true }); m.scale.set((side === 'R' ? 1 : -1) * (dims.width / FOOT.w), dims.depth / FOOT.h, dims.len / FOOT.l); g.add(m); return g; }
  const { len, width, depth } = dims; // depth is the foot's height
  const sole = mesh(block(width, depth * 0.8, len * 0.75, 0.4), color);
  sole.position.set(0, -depth * 0.6, len * 0.37);
  const toe = mesh(new THREE.SphereGeometry(width / 2, 16, 10), color);
  toe.scale.set(1, (depth * 0.8) / width, 0.6);
  toe.position.set(0, -depth * 0.6, len * 0.78);
  const heel = mesh(new THREE.SphereGeometry(width / 2, 16, 10), color);
  heel.scale.set(1, (depth * 0.9) / width, 0.7);
  heel.position.set(0, -depth * 0.55, len * 0.05);
  g.add(sole, toe, heel);
  return g;
}

function head(dims, color) {
  const g = new THREE.Group();
  const skull = mesh(new THREE.SphereGeometry(0.5, 28, 20), color);
  skull.scale.set(dims.width, dims.len, dims.depth);
  skull.position.y = dims.len / 2;
  g.add(skull);
  return g;
}

export function procPart(boneId, dims, color, o) {
  const base = baseOf(boneId);
  if (base === 'hand') return buildHand(sideOf(boneId), dims, color, o);
  if (base === 'foot') return foot(dims, color, o?.skin, sideOf(boneId));
  if (base === 'head') return o?.person && !o.plain ? buildHead(o.person, dims, color) : head(dims, color);
  const down = ['upperArm', 'lowerArm', 'upperLeg', 'lowerLeg'].includes(base);
  return turned(base, dims, color, down ? -1 : 1, o?.skin);
}
