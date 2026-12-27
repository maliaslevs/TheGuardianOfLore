import * as THREE from 'three';
import { creased, isPlain } from '@/lib/room/finer';
import { batWing, featherWing } from './wings';
import { mesh, place, cyl, sphere, box, cone, capsule, METAL } from './mesh';

const BAT = [[0, 0], [0.25, 0.3], [0.6, 0.5], [0.85, 0.42], [0.78, 0.12], [0.62, -0.05], [0.5, 0.12], [0.38, -0.12], [0.26, 0.05], [0.12, -0.15]];
const FEATHER = [[0, 0], [0.3, 0.35], [0.7, 0.55], [0.92, 0.48], [0.85, 0.25], [0.7, 0.02], [0.5, -0.2], [0.3, -0.32], [0.12, -0.18]];

// Items on the back socket (local -z points away from the body).
export function buildBack(g, a, d) {
  const { rt, shoulderY, H, W } = d;
  const s = new THREE.Group();
  s.scale.setScalar(H);
  switch (a.back) {
    case 'cape': {
      const len = shoulderY * 0.92;
      const m = mesh(new THREE.CylinderGeometry(rt * 1.12, rt * 1.9, len, 24, 1, true, Math.PI / 2, Math.PI), a.primary, { double: true });
      m.scale.z = 0.8;
      g.add(place(m, 0, -len / 2 + 0.06, rt * 0.65 - 0.02));
      break;
    }
    case 'wings_bat':
    case 'wings_feather': {
      const bat = a.back === 'wings_bat', flat = () => [new THREE.ShapeGeometry(new THREE.Shape((bat ? BAT : FEATHER).map(([x, y]) => new THREE.Vector2(x, y))))];
      const parts = isPlain() ? flat() : (bat ? batWing() : featherWing()).map((p) => creased(p, bat ? 1 : 0.7));
      [-1, 1].forEach((side) => parts.forEach((geo) => {
        const w = mesh(geo, bat ? a.secondary : '#f5f5f4', { double: true });
        w.scale.set(side * 0.9 * H, 0.9 * H, parts[0].index ? 1 : 0.9 * H);
        g.add(place(w, side * 0.04, 0, -0.03, 0, side * 0.45, 0));
      }));
      break;
    }
    case 'quiver': {
      const q = place(new THREE.Group(), 0, -0.05, -0.07, 0, 0, 0.45);
      q.add(cyl(0.06, 0.5, '#5b3a22'));
      [-0.025, 0, 0.025].forEach((x, i) => {
        q.add(place(cyl(0.005, 0.2, WOODLIGHT), x, 0.3 + i * 0.01));
        q.add(place(cone(0.015, 0.05, '#b91c1c', {}, 4), x, 0.41 + i * 0.01));
      });
      s.add(q);
      break;
    }
    case 'backpack':
      s.add(place(box(0.3 * W, 0.36, 0.16, '#6b4423'), 0, -0.1, -0.08));
      s.add(place(cyl(0.06, 0.34 * W, a.secondary), 0, 0.12, -0.08, 0, 0, Math.PI / 2));
      break;
    case 'sheathed_sword': {
      const sw = place(new THREE.Group(), 0, -0.05, -0.04, 0, 0, 0.6);
      sw.add(box(0.06, 0.75, 0.03, '#3b2a1f'));
      sw.add(place(box(0.16, 0.025, 0.035, a.metal, METAL), 0, 0.39));
      sw.add(place(cyl(0.018, 0.13, '#3b2a1f'), 0, 0.47));
      sw.add(place(sphere(0.025, a.metal, METAL), 0, 0.55));
      s.add(sw);
      break;
    }
    default: break;
  }
  g.add(s);
}

const WOODLIGHT = '#a47148';

export function buildTail(g, a, d) {
  const { H, W } = d;
  if (a.tail === 'demon') {
    const pts = [[0, 0, 0], [0, -0.25, -0.25], [0, -0.2, -0.55], [0, 0.05, -0.75]].map(([x, y, z]) => new THREE.Vector3(x, y * H, z * H));
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.022 * W, 8), a.skin));
    g.add(place(cone(0.05, 0.12, a.skin, { flat: true }, 4), 0, 0.1 * H, -0.78 * H, -0.6));
  }
  if (a.tail === 'lizard') {
    const h = 0.85 * H;
    g.add(place(cone(0.09 * W, h, a.skin), 0, -0.416 * h / 2, -0.909 * h / 2, -2.0));
  }
  if (a.tail === 'fox') {
    g.add(place(capsule(0.08 * W, 0.45 * H, a.hairColor), 0, -0.589 * 0.3 * H, -0.808 * 0.3 * H, -2.2));
    g.add(place(sphere(0.07 * W, '#f5f5f4'), 0, -0.589 * 0.58 * H, -0.808 * 0.58 * H));
  }
}