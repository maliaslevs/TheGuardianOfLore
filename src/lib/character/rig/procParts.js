import * as THREE from 'three';
import { block, mesh, sphere } from '../mesh';
import { baseOf } from './skeleton';

// Built-in stand-in parts, used until a part file is chosen. Each is built in
// its joint's frame at its current size. Limbs and the trunk are turned
// (lathe) shapes whose outline bulges with muscle and fat:
//   profile rows: [t along the part, radius, + per unit of muscle, + per unit of fat]
// (radius 1 = half the part's width; muscle and fat count from their usual
// 0.35 and 0.25, so a default body has the plain outline).
const PROFILE = {
  upperArm: [[0, 1, 0.05, 0.2], [0.35, 0.95, 0.35, 0.25], [0.75, 0.82, 0.12, 0.15], [1, 0.72, 0, 0.06]],
  lowerArm: [[0, 0.9, 0.25, 0.15], [0.3, 0.95, 0.28, 0.15], [1, 0.6, 0, 0.05]],
  upperLeg: [[0, 1, 0.05, 0.3], [0.3, 0.97, 0.25, 0.28], [1, 0.68, 0.06, 0.1]],
  lowerLeg: [[0, 0.78, 0.05, 0.1], [0.3, 0.9, 0.3, 0.15], [0.8, 0.6, 0, 0.06], [1, 0.55, 0, 0.05]],
  neck: [[0, 1, 0.15, 0.2], [1, 0.85, 0.05, 0.12]],
  pelvis: [[0, 0.85, 0, 0.18], [0.5, 1, 0, 0.25], [1, 0.88, 0.05, 0.25]],
  stomach: [[0, 0.88, 0.05, 0.25], [0.45, 0.82, 0.05, 0.45], [1, 0.9, 0.12, 0.2]],
  chest: [[0, 0.92, 0.12, 0.18], [0.55, 1, 0.25, 0.18], [0.85, 0.98, 0.22, 0.12], [1, 0.62, 0.12, 0.05]],
};
// Extra depth from muscle (pecs, calves) and fat (belly), per unit.
const DEPTH = { chest: [0.25, 0.15], stomach: [0.05, 0.6], pelvis: [0, 0.3], upperLeg: [0.1, 0.15], lowerLeg: [0.2, 0.05] };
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
function turned(base, dims, color, dir) {
  const rows = PROFILE[base];
  const m = dims.muscle - 0.35, f = dims.fat - 0.25;
  const half = dims.width / 2;
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    pts.push(new THREE.Vector2(radiusAt(rows, t, m, f) * half, t * dims.len));
  }
  const g = new THREE.Group();
  const body = mesh(new THREE.LatheGeometry(pts, 24), color);
  const [dm, df] = DEPTH[base] || [0, 0];
  const zScale = (dims.depth / dims.width) * (1 + dm * Math.max(0, m) + df * Math.max(0, f));
  body.scale.set(1, dir, zScale);
  g.add(body);
  // rounded ends, which also fill the joints between parts
  [[0, rows[0]], [1, rows[rows.length - 1]]].forEach(([t]) => {
    const r = radiusAt(rows, t, m, f) * half;
    const cap = mesh(new THREE.SphereGeometry(r, 20, 12), color);
    cap.scale.set(1, Math.min(1, (dims.len * 0.5) / r) * 0.75, zScale);
    cap.position.y = dir * t * dims.len;
    g.add(cap);
  });
  return g;
}

function hand(dims, color) {
  const g = new THREE.Group();
  const { len, width, depth } = dims;
  const palm = mesh(block(width, len * 0.55, depth, 0.42), color);
  palm.position.y = -len * 0.3;
  const fingers = mesh(new THREE.CapsuleGeometry(depth * 0.45, len * 0.32, 4, 10), color);
  fingers.scale.set(width / (depth * 0.9), 1, 1);
  fingers.position.y = -len * 0.72;
  const thumb = mesh(new THREE.CapsuleGeometry(depth * 0.4, len * 0.25, 4, 8), color);
  thumb.position.set(0, -len * 0.42, depth * 0.6);
  thumb.rotation.x = 0.5;
  const wrist = sphere(Math.min(width, depth * 2) * 0.45, color);
  wrist.scale.set(1, 0.6, depth / width + 0.2);
  g.add(palm, fingers, thumb, wrist);
  return g;
}

function foot(dims, color) {
  const g = new THREE.Group();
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

export function procPart(boneId, dims, color) {
  const base = baseOf(boneId);
  if (base === 'hand') return hand(dims, color);
  if (base === 'foot') return foot(dims, color);
  if (base === 'head') return head(dims, color);
  const down = ['upperArm', 'lowerArm', 'upperLeg', 'lowerLeg'].includes(base);
  return turned(base, dims, color, down ? -1 : 1);
}
