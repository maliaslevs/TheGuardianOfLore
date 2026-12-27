import * as THREE from 'three';
import { mesh, place, cyl, sphere, box, cone, METAL } from './mesh';

const WOOD = '#6b4423';
const LEATHER = '#3b2a1f';

// Items held in a hand socket. Local +y points forward out of the fist; "up" groups stand items upright.
export function buildHeld(sock, id, a, d) {
  if (!id || id === 'none') return;
  const g = new THREE.Group();
  g.scale.setScalar(d.H);
  const up = new THREE.Group();
  up.rotation.x = -Math.PI / 2;
  g.add(up);
  const blade = (k) => {
    g.add(cyl(0.018 * k, 0.14 * k, LEATHER));
    g.add(place(box(0.17 * k, 0.025 * k, 0.035 * k, a.metal, METAL), 0, 0.08 * k));
    g.add(place(box(0.05 * k, 0.62 * k, 0.012 * k, '#d4d4d8', METAL), 0, 0.4 * k));
    g.add(place(cone(0.025 * k, 0.06 * k, '#d4d4d8', METAL, 4), 0, 0.74 * k));
    g.add(place(sphere(0.025 * k, a.metal, METAL), 0, -0.08 * k));
  };
  switch (id) {
    case 'sword': blade(1); break;
    case 'greatsword': blade(1.55); break;
    case 'dagger': blade(0.5); break;
    case 'axe':
      g.add(place(cyl(0.02, 0.75, WOOD), 0, 0.22));
      g.add(place(box(0.025, 0.2, 0.18, a.metal, METAL), 0, 0.5, -0.1));
      break;
    case 'hammer':
      g.add(place(cyl(0.02, 0.7, WOOD), 0, 0.2));
      g.add(place(box(0.13, 0.13, 0.26, a.metal, METAL), 0, 0.52));
      break;
    case 'mace':
      g.add(place(cyl(0.02, 0.5, WOOD), 0, 0.12));
      g.add(place(mesh(new THREE.IcosahedronGeometry(0.08, 0), a.metal, { ...METAL, flat: true }), 0, 0.42));
      break;
    case 'spear':
      g.add(place(cyl(0.016, 1.7, WOOD), 0, 0.35));
      g.add(place(cone(0.035, 0.18, a.metal, METAL, 6), 0, 1.29));
      break;
    case 'staff':
      up.add(place(cyl(0.022, 1.6, WOOD), 0, 0.35));
      up.add(place(sphere(0.075, a.primary, { glow: true }), 0, 1.22));
      up.add(place(mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 20), WOOD), 0, 1.16, 0, Math.PI / 2));
      break;
    case 'wand':
      g.add(place(cyl(0.01, 0.32, WOOD), 0, 0.12));
      g.add(place(sphere(0.022, a.primary, { glow: true }), 0, 0.29));
      break;
    case 'bow': {
      const bow = new THREE.Group();
      const arc = place(mesh(new THREE.TorusGeometry(0.45, 0.014, 6, 32, Math.PI * 0.8), WOOD), 0.45, 0, 0, 0, 0, Math.PI * 0.6);
      bow.add(arc, place(cyl(0.003, 0.856, '#e7e5e4'), 0.311));
      bow.rotation.x = Math.PI / 2;
      g.add(bow);
      break;
    }
    case 'shield_round':
      g.add(place(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 28), a.primary), 0, 0.04));
      g.add(place(mesh(new THREE.TorusGeometry(0.28, 0.018, 6, 32), a.metal, METAL), 0, 0.04, 0, Math.PI / 2));
      g.add(place(sphere(0.06, a.metal, METAL), 0, 0.06));
      break;
    case 'shield_kite': {
      const s = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 28), a.primary);
      s.scale.z = 1.45;
      g.add(place(s, 0, 0.04, 0.08), place(sphere(0.05, a.metal, METAL), 0, 0.06, 0.04));
      break;
    }
    case 'tome':
      g.add(place(box(0.2, 0.06, 0.27, '#7f1d1d'), 0, 0.04));
      g.add(place(box(0.185, 0.05, 0.255, '#f5f0e1'), 0.012, 0.04));
      break;
    case 'lantern': {
      const l = new THREE.Group();
      l.add(place(cyl(0.05, 0.12, '#fbbf24', { glow: true })));
      l.add(place(cone(0.07, 0.06, a.metal, METAL), 0, 0.09));
      l.add(place(cyl(0.06, 0.02, a.metal, METAL), 0, -0.07));
      l.add(place(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16), a.metal, METAL), 0, 0.15));
      l.rotation.x = -Math.PI / 2;
      l.position.z = 0.17;
      g.add(l);
      break;
    }
    case 'torch':
      up.add(place(cyl(0.02, 0.45, WOOD), 0, 0.1));
      up.add(place(cone(0.05, 0.16, '#f97316', { glow: true }), 0, 0.4));
      break;
    case 'orb':
      up.add(place(sphere(0.09, a.primary, { glow: true }), 0, 0.13));
      up.add(place(mesh(new THREE.TorusGeometry(0.12, 0.008, 6, 28), a.metal, METAL), 0, 0.13, 0, 1.1));
      break;
    default: break;
  }
  sock.add(g);
}