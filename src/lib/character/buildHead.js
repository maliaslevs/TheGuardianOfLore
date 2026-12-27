import * as THREE from 'three';
import { creased, isPlain } from '@/lib/room/finer';
import { mesh, place, sphere, cone, capsule, box } from './mesh';

const cap = (r, theta, color) => mesh(new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, theta), color);
// a lock of wild hair: a lump, drawn out into points all round
const tuft = (r) => { if (isPlain()) return new THREE.IcosahedronGeometry(r, 0); const g = new THREE.IcosahedronGeometry(r, 4), p = g.attributes.position, ends = new THREE.IcosahedronGeometry(1, 0).attributes.position, v = new THREE.Vector3(), e = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 0; for (let j = 0; j < ends.count; j++) k = Math.max(k, v.dot(e.fromBufferAttribute(ends, j).normalize())); v.multiplyScalar(r * (0.8 + 0.42 * Math.max(0, (k - 0.8) / 0.2) ** 1.6)); p.setXYZ(i, v.x, v.y, v.z); } return creased(g, 1); };
const SIDES = [-1, 1];

// Face, ears, hair, facial hair and horns, all relative to a head of radius R.
// face: false leaves out the eyes, nose and mouth (a head from a part file has its own).
export function buildHeadDetails(g, a, R, { face = true } = {}) {
  if (face) {
    SIDES.forEach((s) => {
      g.add(place(sphere(R * 0.15, '#f8fafc'), s * R * 0.33, R * 0.08, R * 0.8));
      g.add(place(sphere(R * 0.09, a.eyes), s * R * 0.33, R * 0.08, R * 0.92));
    });
    g.add(place(cone(R * 0.1, R * 0.28, a.skin, {}, 8), 0, -R * 0.1, R * 0.98, Math.PI / 2));
    g.add(place(box(R * 0.32, R * 0.05, R * 0.05, '#5b2a2a'), 0, -R * 0.45, R * 0.86));
  }
  buildEars(g, a, R);
  if (!['helmet', 'horned_helm'].includes(a.headgear)) buildHair(g, a, R);
  buildFacialHair(g, a, R);
  buildHorns(g, a, R);
}

function buildEars(g, a, R) {
  SIDES.forEach((s) => {
    if (a.ears === 'round') { const e = sphere(R * 0.2, a.skin); e.scale.set(0.45, 1, 0.75); g.add(place(e, s * R * 0.9, 0, 0)); }
    if (a.ears === 'pointed') g.add(place(cone(R * 0.14, R * 0.55, a.skin), s * R * 1.12, R * 0.12, -R * 0.05, -0.2, 0, -s * 1.1));
    if (a.ears === 'long') g.add(place(cone(R * 0.15, R * 1.0, a.skin), s * R * 1.35, R * 0.22, -R * 0.15, -0.35, 0, -s * 1.2));
    if (a.ears === 'beast') g.add(place(cone(R * 0.25, R * 0.5, a.hairColor, { flat: true }, 4), s * R * 0.55, R * 0.95, -R * 0.05, 0, 0, -s * 0.35));
  });
}

function buildHair(g, a, R) {
  const c = a.hairColor;
  if (a.hair === 'bald') return;
  if (a.hair === 'mohawk') { g.add(place(box(R * 0.2, R * 0.55, R * 1.9, c), 0, R * 0.95, -R * 0.1)); return; }
  const top = cap(R * 1.07, Math.PI * 0.42, c); top.rotation.x = -0.35; g.add(top);
  if (a.hair === 'long') { const l = capsule(R * 0.85, R * 1.2, c); l.scale.z = 0.4; g.add(place(l, 0, -R * 0.55, -R * 0.62)); }
  if (a.hair === 'ponytail') { g.add(place(capsule(R * 0.17, R * 1.3, c), 0, -R * 0.45, -R * 1.15, -0.35)); g.add(place(sphere(R * 0.2, c), 0, R * 0.3, -R * 0.95)); }
  if (a.hair === 'bun') g.add(place(sphere(R * 0.42, c), 0, R * 0.8, -R * 0.7));
  if (a.hair === 'braids') SIDES.forEach((s) => g.add(place(capsule(R * 0.13, R * 1.6, c), s * R * 0.78, -R * 0.9, R * 0.15)));
  if (a.hair === 'wild') [[0, 1, 0], [0.6, 0.7, -0.3], [-0.6, 0.7, -0.3], [0, 0.6, -0.8], [0.8, 0.2, -0.4], [-0.8, 0.2, -0.4], [0, 0.1, -1]]
    .forEach(([x, y, z]) => g.add(place(mesh(tuft(R * 0.38), c, { flat: isPlain() }), x * R, y * R, z * R)));
}

function buildFacialHair(g, a, R) {
  const f = a.facialHair, c = a.hairColor;
  if (['moustache', 'beard', 'long_beard'].includes(f)) g.add(place(capsule(R * 0.06, R * 0.4, c), 0, -R * 0.3, R * 0.92, 0, 0, Math.PI / 2));
  if (f === 'goatee') g.add(place(cone(R * 0.18, R * 0.45, c), 0, -R * 0.95, R * 0.62, Math.PI));
  if (f === 'beard' || f === 'long_beard') { const b = sphere(R * 0.78, c); b.scale.set(1, 0.85, 0.75); g.add(place(b, 0, -R * 0.5, R * 0.32)); }
  if (f === 'long_beard') g.add(place(cone(R * 0.55, R * 1.5, c), 0, -R * 1.45, R * 0.5, Math.PI));
}

function buildHorns(g, a, R) {
  const c = a.hornColor;
  SIDES.forEach((s) => {
    if (a.horns === 'nubs') g.add(place(cone(R * 0.12, R * 0.28, c), s * R * 0.4, R * 0.92, R * 0.2, 0, 0, -s * 0.2));
    if (a.horns === 'spikes') g.add(place(cone(R * 0.12, R * 0.8, c), s * R * 0.45, R * 1.05, -R * 0.15, -0.7, 0, -s * 0.3));
    if (a.horns === 'ram') g.add(place(mesh(new THREE.TorusGeometry(R * 0.32, R * 0.11, 10, 24, Math.PI * 1.6), c), s * R * 0.88, R * 0.4, -R * 0.05, 0, Math.PI / 2, 0));
    if (a.horns === 'demon') {
      const pts = [[0.4, 0.8, 0.15], [0.75, 1.15, -0.1], [0.95, 1.55, -0.35], [0.85, 1.9, -0.25]].map(([x, y, z]) => new THREE.Vector3(s * x * R, y * R, z * R));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, R * 0.08, 8), c));
    }
  });
  if (a.horns === 'unicorn') g.add(place(cone(R * 0.1, R * 1.0, c), 0, R * 1.1, R * 0.55, 0.55));
}