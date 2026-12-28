import * as THREE from 'three';
import { mesh, place, cyl, sphere, box, cone, METAL } from './mesh';
import { GRIP } from './rig/pose';

const WOOD = '#6b4423';
const LEATHER = '#3b2a1f';

// Items held in a hand (see sockets in rig/buildRig.js, and heldThings.js, which puts them there). Local +y points forward
// out of the fist, on the thumb's side, and +z along the fingers; x goes from palm
// to palm, so `out` is the back of this hand.
export function buildHeld(id, a, d, side = 'R') {
  if (!id || id === 'none') return null;
  const g = new THREE.Group(), out = side === 'L' ? 1 : -1, thick = GRIP[id] ?? (id === 'orb' ? 0.09 : 0.03);
  g.scale.setScalar(d.H);
  g.position.x = -out * (0.0145 + thick) * d.H; // against the palm, where the fingers close round it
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
      g.add(place(cyl(0.016, 1.85, WOOD), 0, -0.02));
      g.add(place(cone(0.035, 0.18, a.metal, METAL, 6), 0, 0.99));
      break;
    case 'staff':
      g.add(place(cyl(0.022, 1.66, WOOD), 0, -0.12));
      g.add(place(sphere(0.075, a.primary, { glow: true }), 0, 0.78));
      g.add(place(mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 20), WOOD), 0, 0.72, 0, Math.PI / 2));
      break;
    case 'wand':
      g.add(place(cyl(0.01, 0.32, WOOD), 0, 0.12));
      g.add(place(sphere(0.022, a.primary, { glow: true }), 0, 0.29));
      break;
    case 'bow': {
      const bow = new THREE.Group();
      const arc = place(mesh(new THREE.TorusGeometry(0.45, 0.014, 6, 32, Math.PI * 0.8), WOOD), 0.45, 0, 0, 0, 0, Math.PI * 0.6);
      bow.add(arc, place(cyl(0.003, 0.856, '#e7e5e4'), 0.311));
      bow.rotation.y = Math.PI / 2; // (its string towards the arm)
      g.add(bow);
      break;
    }
    case 'shield_round':
    case 'shield_kite': {
      // strapped to the outside of the forearm, facing away from it
      const kite = id === 'shield_kite', s = new THREE.Group(), R = kite ? 0.23 : 0.28, long = kite ? 1.5 : 1;
      const face = mesh(new THREE.CylinderGeometry(R, R, 0.03, 40), a.primary), rim = mesh(new THREE.TorusGeometry(R, 0.018, 8, 48), a.metal, METAL), boss = place(sphere(0.06, a.metal, METAL), out * 0.02);
      face.rotation.z = Math.PI / 2; rim.rotation.y = Math.PI / 2;
      const flat = new THREE.Group(); flat.scale.z = long; rim.scale.x = 1; flat.add(face, rim); s.add(flat, boss); s.position.set(out * (0.0145 + thick + 0.062), 0, -0.13);
      if (kite) { flat.position.z = 0.05; s.userData = { hang: 'turn', about: 'x', long: new THREE.Vector3(0, 0, 1) }; }
      g.add(s);
      break;
    }
    case 'tome':
      g.add(place(box(0.05, 0.2, 0.27, '#7f1d1d'), out * 0.002, 0.02, -0.03));
      g.add(place(box(0.04, 0.185, 0.255, '#f5f0e1'), out * 0.002, 0.034, -0.03));
      break;
    case 'lantern': {
      const l = new THREE.Group();
      l.add(place(cyl(0.05, 0.12, '#fbbf24', { glow: true }), 0, -0.19));
      l.add(place(cone(0.07, 0.06, a.metal, METAL), 0, -0.1));
      l.add(place(cyl(0.06, 0.02, a.metal, METAL), 0, -0.26));
      l.add(place(mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 28), a.metal, METAL), 0, -0.045));
      l.userData.hang = 'up'; // (from its handle)
      g.add(l);
      break;
    }
    case 'torch':
      g.add(place(cyl(0.02, 0.45, WOOD), 0, 0.1));
      g.add(place(cone(0.05, 0.16, '#f97316', { glow: true }), 0, 0.4));
      break;
    case 'orb':
      g.add(place(sphere(0.09, a.primary, { glow: true })));
      g.add(place(mesh(new THREE.TorusGeometry(0.12, 0.008, 6, 28), a.metal, METAL), 0, 0, 0, 1.1));
      break;
    default: break;
  }
  return g;
}