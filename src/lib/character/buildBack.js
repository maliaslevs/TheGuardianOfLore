import * as THREE from 'three';
import { creased, isPlain } from '@/lib/room/finer';
import { batWing, fairyWings, featherWing } from './wings';
import { mesh, place, cyl, sphere, box, cone, capsule, METAL } from './mesh';
import { drape } from './drape';
import { capeCord } from './buildOutfit';

const BAT = [[0, 0], [0.25, 0.3], [0.6, 0.5], [0.85, 0.42], [0.78, 0.12], [0.62, -0.05], [0.5, 0.12], [0.38, -0.12], [0.26, 0.05], [0.12, -0.15]];
const FEATHER = [[0, 0], [0.3, 0.35], [0.7, 0.55], [0.92, 0.48], [0.85, 0.25], [0.7, 0.02], [0.5, -0.2], [0.3, -0.32], [0.12, -0.18]];

// Items on the back socket (local -z points away from the body).
export function buildBack(rig, a, d) {
  const { shoulderY, H, W } = d, g = rig.sockets.back;
  const s = new THREE.Group();
  s.scale.setScalar(H);
  switch (a.back) {
    case 'cape': {
      // from shoulder to shoulder round the back of the neck, and down to the ankles
      const { chest } = rig.partDims, y0 = rig.rest.chest[1] + chest.len * 0.97, len = y0 - 0.1 * shoulderY, x0 = chest.width * 0.5, z0 = chest.depth * 0.56;
      drape(rig, { rows: 28, cols: 49, round: false, from: 'chest', color: a.primary, trim: { color: a.secondary, hem: 0.036 }, at: (r, c) => { const t = Math.PI * (0.58 + c * 0.84), w = 1 + 0.75 * r, y = y0 - len * r - (r ? 0 : 0.03 * Math.abs(Math.sin(t))), x = Math.sin(t) * x0 * w, z = Math.cos(t) * z0 * (1 + 0.9 * r) - 0.012, a1 = Math.atan2(x, z); const own = Math.hypot(x, z); let k = 1; for (const f of rig.cloth || []) for (const e of [-0.25, 0, 0.25]) for (let q = 0; q < 7; q++) { const most = f(y - 0.03 - q * 0.035, a1 + e); if (most) k = Math.max(k, 1 + ((most + 0.018) / own - 1) * (1 - q / 7) ** 1.4); } const f = 1 + 0.085 * Math.min(1, r * 1.6) * (1.6 * Math.sqrt(Math.abs(Math.sin(c * Math.PI * 5.5)) + 0.02) - 1) + 0.075 * Math.min(1, r * 1.6, (k - 1) * 8); return [x * k * f, y, z * k * f]; } }); capeCord(rig, a); // (over what hangs from the belt)
      break;
    }
    case 'wings_bat':
    case 'wings_feather': {
      const bat = a.back === 'wings_bat', flat = () => [new THREE.ShapeGeometry(new THREE.Shape((bat ? BAT : FEATHER).map(([x, y]) => new THREE.Vector2(x, y))))];
      const parts = isPlain() ? flat() : (bat ? batWing() : featherWing()).map((p) => creased(p, bat ? 1 : 0.7));
      [-1, 1].forEach((side) => parts.forEach((geo) => {
        const w = mesh(geo, bat ? a.secondary : '#f5f5f4', { double: true });
        const k = 0.9 * H * (a.traits?.wings ?? 1); w.scale.set(side * k, k, parts[0].index ? 1 : k);
        g.add(place(w, side * 0.04, 0, -0.03, 0, side * 0.45, 0));
      }));
      break;
    }
    case 'wings_fairy': g.add(fairyWings(a.primary, a.secondary, H * (a.traits?.wings ?? 1))); break;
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

export function buildTail(sock, a, d) {
  const g = new THREE.Group(); g.scale.setScalar(a.traits?.tail ?? 1); sock.add(g);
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