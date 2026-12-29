import * as THREE from 'three';
import { loft } from '@/lib/room/decor/farmParts';
import { M4, Q, ball, cyl, lathe, rod, shape, slab, within } from '@/lib/room/decor/shopParts';
import { ANIMAL_PIECES } from '@/lib/room/decor/animalPieces';

// The animals of a town that no room has a piece of furniture for. Each looks towards +x, its middle over 0.
//   make(b, look) · hues: the colours of its materials
const part = (g, k, at) => { g.userData.part = { k, at }; return g; };
const eye = (b, r, x, y, z) => { for (const s of [-1, 1]) b.add('soot', part(ball(r, 8, 6), 'eye'), { p: [x, y, s * z] }); };
const foot = [[-0.015, -0.008], [0.075, -0.045], [0.08, -0.018], [0.09, 0], [0.08, 0.018], [0.075, 0.045], [-0.015, 0.008]];
const wings = (b, mat, pts, tip) => { for (const s of [-1, 1]) loft(b, mat, pts.map(([x, y, z, a, c]) => [x, y, s * z, a, c]), { sides: 11, by: tip }); };

// a drake with his green head, a duck in brown
const duck = (b, look) => {
  const he = look === 'm', head = he ? 'green' : 'main';
  loft(b, 'main', [[-0.25, 0.235, 0, 0.008, 0.02], [-0.2, 0.215, 0, 0.034, 0.045], [-0.1, 0.18, 0, 0.076, 0.076], [0.03, 0.165, 0, 0.09, 0.086], [0.13, 0.185, 0, 0.074, 0.066], [0.18, 0.21, 0, 0.012, 0.012]], { sides: 20, by: ['breast', (x) => x - 0.09] });
  loft(b, head, [[0.11, 0.205, 0, 0.05, 0.045], [0.155, 0.26, 0, 0.034, 0.031], [0.165, 0.305, 0, 0.032, 0.03], [0.185, 0.335, 0, 0.038, 0.034], [0.215, 0.33, 0, 0.03, 0.028], [0.238, 0.322, 0, 0.004, 0.004]], { sides: 16, by: he ? ['collar', (x, y) => 0.012 - Math.abs(y - 0.262)] : null });
  loft(b, 'bill', [[0.222, 0.325, 0, 0.016, 0.016], [0.255, 0.316, 0, 0.009, 0.018], [0.29, 0.311, 0, 0.006, 0.02], [0.302, 0.31, 0, 0.002, 0.008]], { sides: 11 }); eye(b, 0.0055, 0.21, 0.345, 0.0275);
  wings(b, he ? 'grey' : 'main', [[0.11, 0.205, 0.062, 0.01, 0.008], [0.05, 0.205, 0.08, 0.044, 0.015], [-0.08, 0.205, 0.074, 0.046, 0.015], [-0.18, 0.23, 0.038, 0.018, 0.009], [-0.225, 0.245, 0.02, 0.003, 0.003]], ['blue', (x, y) => Math.min(0.022 - Math.abs(x + 0.1), 0.012 - Math.abs(y - 0.19))]);
  for (const s of [-1, 1]) { rod(b, 'legs', [0.01, 0.1, s * 0.036], [0.012, 0.012, s * 0.04], 0.0065, 0.0055, 7); b.add('legs', slab(shape(foot), 0.004, 0.0015), { p: [0.008, 0.005, s * 0.04], r: [-Q, 0, 0], s: 0.7 }); }
};
const duckling = (b, tint) => {
  loft(b, tint, [[-0.085, 0.075, 0, 0.006, 0.01], [-0.05, 0.066, 0, 0.032, 0.03], [0, 0.062, 0, 0.038, 0.035], [0.04, 0.075, 0, 0.026, 0.024], [0.058, 0.09, 0, 0.004, 0.004]], { sides: 14 }); loft(b, tint, [[0.03, 0.08, 0, 0.022, 0.02], [0.045, 0.108, 0, 0.019, 0.018], [0.06, 0.128, 0, 0.022, 0.02], [0.082, 0.126, 0, 0.004, 0.004]], { sides: 12 });
  loft(b, 'bill', [[0.074, 0.125, 0, 0.007, 0.008], [0.1, 0.119, 0, 0.004, 0.009], [0.107, 0.118, 0, 0.001, 0.003]], { sides: 8 }); eye(b, 0.0034, 0.066, 0.135, 0.017); for (const s of [-1, 1]) rod(b, 'legs', [0, 0.035, s * 0.014], [0.004, 0.004, s * 0.015], 0.003, 0.003, 5);
};
const goose = (b) => {
  loft(b, 'main', [[-0.36, 0.42, 0, 0.012, 0.03], [-0.29, 0.39, 0, 0.055, 0.07], [-0.14, 0.33, 0, 0.12, 0.112], [0.03, 0.31, 0, 0.135, 0.125], [0.15, 0.35, 0, 0.105, 0.09], [0.21, 0.39, 0, 0.015, 0.015]], { sides: 20 });
  loft(b, 'main', [[0.12, 0.38, 0, 0.085, 0.072], [0.21, 0.47, 0, 0.052, 0.046], [0.235, 0.6, 0, 0.034, 0.033], [0.225, 0.72, 0, 0.032, 0.031], [0.255, 0.79, 0, 0.042, 0.036], [0.3, 0.79, 0, 0.03, 0.027], [0.32, 0.785, 0, 0.004, 0.004]], { sides: 16 });
  loft(b, 'bill', [[0.3, 0.785, 0, 0.022, 0.02], [0.33, 0.779, 0, 0.016, 0.018], [0.365, 0.773, 0, 0.008, 0.014], [0.378, 0.771, 0, 0.002, 0.004]], { sides: 12 }); eye(b, 0.0064, 0.27, 0.799, 0.0335);
  wings(b, 'main', [[0.14, 0.38, 0.09, 0.015, 0.012], [0.06, 0.37, 0.118, 0.07, 0.022], [-0.12, 0.37, 0.112, 0.072, 0.022], [-0.27, 0.42, 0.06, 0.024, 0.012], [-0.34, 0.435, 0.035, 0.004, 0.004]], ['grey', (x) => -0.13 - x]);
  for (const s of [-1, 1]) { rod(b, 'legs', [0.03, 0.2, s * 0.06], [0.035, 0.02, s * 0.066], 0.011, 0.0095, 8); b.add('legs', slab(shape(foot), 0.005, 0.002), { p: [0.03, 0.0075, s * 0.066], r: [-Q, 0, 0] }); }
};
// the horse of the rooms, smaller, with a donkey's ears, pale nose and the dark cross on its back
const donkey = (b) => {
  const k = 1.75 / 2.46; ANIMAL_PIECES.horse.make(b, 1.75, 1); within(b, M4().makeScale(k, k, k).multiply(M4().makeTranslation(-0.15, 0, 0)), () => {
    for (const s of [-1, 1]) within(b, M4().makeRotationX(s * 0.3).setPosition(0.86, 1.95, s * 0.055), () => { const f = (q, d) => lathe([[0.0005, 0], [0.028 * q, 0.03], [0.052 * q, 0.15], [0.04 * q, 0.27], [0.0005, 0.34 * d]], 12); b.add('main', part(f(1, 1), 'ear'), { s: [1, 1, 0.4] }); b.add('mane', part(f(0.62, 0.86), 'ear'), { p: [0.014, 0.01, 0], s: [1, 1, 0.4] }); });
    loft(b, 'pale', [[1.17, 1.61, 0, 0.092, 0.066], [1.265, 1.52, 0, 0.0865, 0.0675], [1.335, 1.457, 0, 0.067, 0.056], [1.364, 1.427, 0, 0.012, 0.012]], { sides: 16 });
    b.add('mane', new THREE.BoxGeometry(1.1, 0.012, 0.05), { p: [-0.12, 1.445, 0], r: [0, 0, 0.0] });
  });
};
// a painted hive on legs, under a little roof · two: its colour
const hive = (b) => {
  for (const x of [-0.2, 0.2]) for (const z of [-0.18, 0.18]) b.add('wood', cyl(0.02, 0.025, 0.24, 7), { p: [x, 0.12, z] }); b.add('wood', new THREE.BoxGeometry(0.54, 0.035, 0.5), { p: [0, 0.255, 0] });
  for (const [y, h, w] of [[0.4, 0.25, 0.46], [0.615, 0.17, 0.445], [0.785, 0.16, 0.43]]) { b.add('main', new THREE.BoxGeometry(w, h, w * 0.92), { p: [0, y, 0] }); b.add('wood', new THREE.BoxGeometry(w + 0.012, 0.014, w * 0.92 + 0.012), { p: [0, y - h / 2, 0] }); }
  b.add('roof', slab(shape([[-0.29, 0], [0.29, 0], [0, 0.15]]), 0.5, 0.004), { p: [0, 0.865, -0.25] }); b.add('soot', new THREE.BoxGeometry(0.012, 0.022, 0.24), { p: [0.231, 0.3, 0] }); b.add('wood', new THREE.BoxGeometry(0.1, 0.014, 0.34), { p: [0.27, 0.275, 0] });
  for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(i % 2 ? 'honey' : 'soot', ball(0.0095, 6, 4), { p: [0.26 + Math.cos(a) * 0.05 + (i % 3) * 0.05, 0.31 + (i % 4) * 0.09, Math.sin(a) * 0.15], s: [1.5, 1, 1] }); }
};
const BIRD = { bill: '#d99a2e', legs: '#d9812e', soot: '#1f1b19' };
export const MORE_BEASTS = {
  duck: { looks: { '': { main: '#8d6b48', breast: '#a07b54', blue: '#3b5fa3' }, m: { main: '#c9c4b8', breast: '#6b3f2a', green: '#1f6b46', collar: '#f1eee4', grey: '#9c9a92', blue: '#3b5fa3', bill: '#d9c13a' }, young: { main: '#e9c64a' } }, hues: BIRD, make: (b, look) => (look === 'young' ? duckling(b, 'main') : duck(b, look)) },
  goose: { looks: { '': { main: '#f1eee6', grey: '#d8d4ca' }, young: { main: '#c9bd62' } }, hues: { ...BIRD, bill: '#e08a2c' }, make: (b, look) => (look === 'young' ? within(b, M4().makeScale(1.35, 1.35, 1.35), () => duckling(b, 'main')) : goose(b)) },
  donkey: { looks: { '': {} }, hues: { main: '#8f8880', mane: '#3b3531', pale: '#d9d3c8', hoof: '#3a302a' }, make: donkey },
  bees: { looks: { '': { main: '#e9e2cf' }, two: { main: '#a9c4c9' }, three: { main: '#e6c878' } }, hues: { wood: '#8a6a44', roof: '#8d9499', honey: '#e0a21c', soot: '#1f1b19' }, make: hive },
  unicorn: { looks: { '': {} }, hues: { main: '#f5f1f4' }, make: (b) => ANIMAL_PIECES.unicorn.make(b, 2.46, 1) },
};
