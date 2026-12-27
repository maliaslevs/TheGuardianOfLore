import { bodyColor } from '@/lib/planetTextures';
import { canHaveRing } from '@/lib/bodyRules';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Builder, place, platingTexture, seeded } from './builder';
import { createFurniture, hitsOf } from './furniture';
import { isNight } from './outside';
import { drawButton, drawScreen, drawSign, makeScreen } from './screens';
import { bodyCanvas, canvasTexture } from './space';
import { windowGlass } from '@/lib/grain/glass';

// The spaceship, built from code: a ribbed corridor of consoles and windows
// leading to a cockpit. Metres; the front window is towards −z.

const RIBS = [5, 1.75, -1.5, -4.75, -8];
const BAYS = [3.375, 0.125, -3.125, -6.375];
const FRONT = -11.1, BACK = 7.7;
// the wall's outline on the right-hand side, from the floor up
const A = [2.95, 0], B = [3.05, 0.7], C = [2.7, 0.84], D = [3.5, 1.2], E = [3.66, 1.28], F = [3.44, 2.95], G = [2.5, 3.62], H = [0, 3.88];
const LIT = 0, DULL = 1;

// name of station → where its screen is. Order: nearest the door first.
export const SCREENS = [
  { id: 'lore', bay: 0, side: -1 }, { id: 'timeline', bay: 0, side: 1 },
  { id: 'documents', bay: 1, side: -1 }, { id: 'boards', bay: 1, side: 1 },
  { id: 'languages', bay: 2, side: -1 }, { id: 'economy', bay: 2, side: 1 },
  { id: 'taxonomy', bay: 3, side: -1 }, { id: 'images', bay: 3, side: 1 },
];

const basic = () => new THREE.MeshBasicMaterial();

// landed: daylight comes in through the windows
export function createShip({ landed = false } = {}) {
  const group = new THREE.Group();
  const plate = platingTexture(7, 5), plate2 = platingTexture(23, 4);
  const mats = {
    hull: new THREE.MeshStandardMaterial({ map: plate, bumpMap: plate, bumpScale: 0.6, roughness: 0.34, metalness: 0.12 }),
    smooth: new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, userData: { stuff: 'plaster' } }),
    trim: new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.75, userData: { stuff: 'brushed' } }),
    seats: new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 }),
    grate: new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.8 }),
    light: basic(), glow: basic(), accent: basic(),
    leaf: new THREE.MeshStandardMaterial({ color: '#3f8f4f', roughness: 0.6, side: THREE.DoubleSide }),
    glass: windowGlass({ opacity: 0.025, mirror: 0.22 }),
    holo: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  };
  const b = new Builder(), kit = createFurniture(group, b);
  const buttons = [];   // { m: Matrix4, lit, colour }
  const rnd = seeded(11);

  // a slab along the corridor between two outline points, on one side
  const slab = (mat, p, q, z, len, side, { thick = 0.08, inset = 0, bevel = 0.02 } = {}) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = dy / l, ny = -dx / l;
    const cx = (p[0] + q[0]) / 2 + nx * (thick / 2 - inset), cy = (p[1] + q[1]) / 2 + ny * (thick / 2 - inset);
    b.box(mat, l, thick, len, { p: [side * cx, cy, z], r: [0, 0, side > 0 ? Math.atan2(dy, dx) : Math.PI - Math.atan2(dy, dx)] }, bevel);
  };
  // rows of small keys and lamps on a sloping top; frame: x across, y up the slope, z out
  const keys = (frame, w, h, seed, gap = 0) => { // gap: half the width left bare in the middle
    const r = seeded(seed), nx = Math.floor(w / 0.085), ny = Math.floor(h / 0.085);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const block = Math.floor(i / 5) * 7 + Math.floor(j / 3);
      const mood = (block * 37 + seed * 13) % 10;
      if (i % 5 === 4 || r() < 0.08 || mood === 9 || Math.abs(-w / 2 + (i + 0.5) * (w / nx)) < gap) continue;
      const lit = r() < (mood < 4 ? 0.75 : 0.25);
      const m = frame.clone().multiply(place({ p: [-w / 2 + (i + 0.5) * (w / nx), -h / 2 + (j + 0.5) * (h / ny), 0.012], s: [0.06, 0.05, 0.026] }));
      buttons.push({ m, lit: lit ? LIT : DULL, colour: lit ? (mood % 3 === 0 ? 'accent' : mood % 3 === 1 ? 'screens' : 'lights') : r() < 0.7 ? 'hull' : 'seats' });
    }
  };

  // ── ribs ──
  const opening = (o) => [[2.6 + o, -0.1], [2.6 + o, 1.02 + o * 0.4], [3.06 + o, 1.5], [3.02 + o, 2.72 + o * 0.4], [2.2 + o * 0.6, 3.46 + o]];
  const arch = (o, depth, bevel) => {
    const s = new THREE.Shape(), out = 4.7, top = 4.9, pts = opening(o);
    s.moveTo(out, -0.1); s.lineTo(out, top); s.lineTo(-out, top); s.lineTo(-out, -0.1);
    pts.forEach(([x, y]) => s.lineTo(-x, y)); [...pts].reverse().forEach(([x, y]) => s.lineTo(x, y)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2); return g;
  };
  const hullArch = arch(0.05, 0.36, 0.05), darkArch = arch(0.13, 0.66, 0.02);
  for (const z of RIBS) {
    b.add('smooth', hullArch, { p: [0, 0, z] }); b.add('trim', darkArch, { p: [0, 0, z] });
    const pts = opening(-0.012);
    for (const side of [1, -1]) for (const [i, w] of [[1, 0.07], [2, 0.1], [3, 0.07]]) {
      const [p, q] = [pts[i], pts[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.72, a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      b.box('light', l, 0.025, w, { p: [side * (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z], r: [0, 0, side > 0 ? a : Math.PI - a] }, 0.01);
    }
    b.box('light', 1.5, 0.03, 0.1, { p: [0, 3.43, z] }, 0.01);
    for (const side of [1, -1]) { // plates and bolts on the rib's feet
      b.box('hull', 0.1, 0.62, 0.3, { p: [side * 2.62, 0.45, z] }, 0.03);
      b.box('trim', 0.04, 0.36, 0.12, { p: [side * 2.55, 0.45, z] }, 0.01);
    }
  }

  // ── bays ──
  const bayFrames = [];
  [...BAYS, -9.6].forEach((z, i) => {
    const len = i === 4 ? 2.75 : 2.7;
    for (const side of [1, -1]) {
      slab('trim', A, B, z, len, side); // toe, with a glowing foot line and boxes
      b.box('light', 0.03, 0.035, len * 0.92, { p: [side * 2.93, 0.06, z] }, 0.01);
      for (let k = 0; k < 4; k++) b.box(k % 2 ? 'trim' : 'hull', 0.1, 0.4, 0.5, { p: [side * 2.95, 0.38, z - len / 2 + 0.38 + k * 0.65] }, 0.03);
      slab('smooth', B, C, z, len, side);
      slab('smooth', C, D, z, len, side, { bevel: 0.03 });
      slab('trim', D, E, z, len, side, { inset: 0.02 });
      // window: frame, bars, glass
      const up = (t) => [E[0] + (F[0] - E[0]) * t, E[1] + (F[1] - E[1]) * t];
      slab('trim', up(0), up(0.09), z, len, side, { inset: 0.07, thick: 0.2 }); slab('trim', up(0.92), up(1), z, len, side, { inset: 0.07, thick: 0.2 });
      for (const e of [1, -1]) slab('smooth', up(0), up(1), z + e * (len / 2 - 0.12), 0.26, side, { inset: 0.06, thick: 0.2 });
      const gl = new THREE.PlaneGeometry(len, Math.hypot(F[0] - E[0], F[1] - E[1]));
      b.add('glass', gl, { p: [side * (E[0] + F[0]) / 2, (E[1] + F[1]) / 2, z], r: [0, -side * Math.PI / 2, 0] });
      // ceiling
      slab('hull', F, G, z, len, side); slab('hull', G, H, z, len, side);
      const g2 = [G[0] - 0.85, G[1] + 0.09], g3 = [G[0] - 1.35, G[1] + 0.14];
      slab('trim', g2, g3, z, len * 0.86, side, { inset: 0.05, thick: 0.06 }); slab('light', [g2[0] - 0.12, g2[1] + 0.01], [g3[0] + 0.12, g3[1]], z, len * 0.8, side, { inset: 0.065, thick: 0.03, bevel: 0.01 });
      for (let k = 0; k < 3; k++) slab('smooth', [G[0] - 0.12, G[1] - 0.02], [G[0] - 0.68, G[1] + 0.05], z - 0.85 + k * 0.85, 0.62, side, { inset: 0.05, thick: 0.06, bevel: 0.025 });
      b.add('trim', new THREE.CylinderGeometry(0.045, 0.045, len + 0.4, 10), { p: [side * 2.56, 3.42, z], r: [Math.PI / 2, 0, 0] });
      b.add('smooth', new THREE.CylinderGeometry(0.03, 0.03, len + 0.4, 10), { p: [side * 2.68, 3.32, z], r: [Math.PI / 2, 0, 0] });
      // the sloping top's own frame, for keys and lamps
      const u = new THREE.Vector3(side * (D[0] - C[0]), D[1] - C[1], 0).normalize(), n = new THREE.Vector3(-side * u.y, Math.abs(u.x), 0), x = new THREE.Vector3().crossVectors(u, n);
      const frame = new THREE.Matrix4().makeBasis(x, u, n).setPosition(side * (C[0] + D[0]) / 2, (C[1] + D[1]) / 2, z);
      bayFrames.push({ frame, i, side });
      b.box('trim', len * 0.9, 0.66, 0.03, frame.clone().multiply(place({ p: [0, 0, 0] })), 0.012);
      keys(frame.clone().multiply(place({ p: [-0.6, 0, 0.012] })), 1.05, 0.52, i * 10 + side + 3);
      keys(frame.clone().multiply(place({ p: [0.82, 0, 0.012] })), 0.62, 0.52, i * 10 + side + 57);
      b.box('smooth', 0.5, 0.5, 0.03, frame.clone().multiply(place({ p: [0.22, 0, 0.012] })), 0.012);
    }
    b.box('trim', 0.5, 0.12, len + 0.3, { p: [0, 3.82, z] }, 0.03); // spine
    b.add('trim', new THREE.CylinderGeometry(0.11, 0.11, len + 0.5, 14), { p: [0, 3.7, z], r: [Math.PI / 2, 0, 0] });
    for (const k of [-0.8, 0, 0.8]) b.add('smooth', new THREE.TorusGeometry(0.125, 0.03, 8, 18), { p: [0, 3.7, z + k] });
  });

  // ── walls at each end ──
  const outline = (s) => { s.moveTo(-4.6, -0.2); s.lineTo(4.6, -0.2); s.lineTo(4.6, 4.8); s.lineTo(-4.6, 4.8); s.closePath(); return s; };
  const hole = (pts) => { const p = new THREE.Path(); [...pts.map(([x, y]) => [x, y]), ...[...pts].reverse().map(([x, y]) => [-x, y])].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const view = [[2.35, 0.86], [3.02, 1.35], [3.02, 2.65], [2.1, 3.4]];
  const endWall = (pts, depth, bevel = 0.06) => { const s = outline(new THREE.Shape()); s.holes.push(hole(pts)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }); };
  b.add('smooth', endWall(view, 0.3), { p: [0, 0, FRONT - 0.1] });
  b.add('trim', endWall(view.map(([x, y]) => [x - 0.09, y + (y > 2 ? -0.09 : 0.09)]), 0.1, 0.02), { p: [0, 0, FRONT - 0.2] });
  b.add('glass', new THREE.PlaneGeometry(6.2, 2.8), { p: [0, 2.1, FRONT - 0.1] });
  view.forEach((p, i) => { // light line round the great window
    const q = view[i + 1]; if (!q) return;
    for (const side of [1, -1]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]); b.box('light', l * 0.86, 0.03, 0.03, { p: [side * ((p[0] + q[0]) / 2 + 0.17 * Math.sin(a)), (p[1] + q[1]) / 2 - 0.17 * Math.cos(a), FRONT + 0.28], r: [0, 0, side > 0 ? a : Math.PI - a] }, 0.01); }
  });
  b.box('light', 2.6, 0.03, 0.03, { p: [0, 3.57, FRONT + 0.28] }, 0.01);
  const doorway = [[0.95, 0.02], [1.18, 0.4], [1.18, 2.35], [0.8, 2.75]];
  b.add('hull', endWall(doorway, 0.25), { p: [0, 0, BACK] });
  b.box('trim', 1.17, 2.75, 0.08, { p: [-0.592, 1.38, BACK + 0.2] }, 0.03); b.box('trim', 1.17, 2.75, 0.08, { p: [0.592, 1.38, BACK + 0.2] }, 0.03);
  for (const s of [1, -1]) { b.box('smooth', 0.72, 0.9, 0.05, { p: [s * 0.62, 1.95, BACK + 0.14] }, 0.03); b.box('smooth', 0.72, 0.8, 0.05, { p: [s * 0.62, 0.75, BACK + 0.14] }, 0.03); b.box('light', 0.03, 2.3, 0.03, { p: [s * 1.36, 1.35, BACK - 0.08] }, 0.01); }
  b.box('accent', 0.2, 0.05, 0.03, { p: [0, 1.36, BACK + 0.14] }, 0.01); b.box('light', 1.3, 0.04, 0.03, { p: [0, 2.98, BACK - 0.08] }, 0.01);

  // ── airlock: the space between the last rib and the door, with a round hatch ──
  const LOCK = { z: (5.2 + BACK) / 2, w: BACK - 5.1, y: 1.42, r: 0.86 };
  const lockWall = (withHole) => {
    const s = new THREE.Shape(); s.moveTo(-LOCK.w / 2, -0.1); s.lineTo(LOCK.w / 2, -0.1); s.lineTo(LOCK.w / 2, 4.1); s.lineTo(-LOCK.w / 2, 4.1); s.closePath();
    if (withHole) { const h = new THREE.Path(); h.absarc(0, LOCK.y, LOCK.r, 0, Math.PI * 2, true); s.holes.push(h); }
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 48 });
  };
  const inward = -Math.PI / 2; // the hatch side is +x, looking towards −x
  b.base = place({ p: [2.74, 0, LOCK.z], r: [0, inward, 0] });
  b.add('hull', lockWall(true), {});
  b.add('trim', new THREE.TorusGeometry(LOCK.r + 0.1, 0.085, 14, 64), { p: [0, LOCK.y, 0.12] }); b.add('smooth', new THREE.TorusGeometry(LOCK.r + 0.01, 0.05, 12, 64), { p: [0, LOCK.y, 0.16] });
  b.add('light', new THREE.TorusGeometry(LOCK.r + 0.22, 0.014, 8, 64), { p: [0, LOCK.y, 0.14] });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; b.add('smooth', new THREE.CylinderGeometry(0.028, 0.028, 0.05, 10), { p: [Math.cos(a) * (LOCK.r + 0.1), LOCK.y + Math.sin(a) * (LOCK.r + 0.1), 0.21], r: [Math.PI / 2, 0, 0] }); }
  b.box('trim', 0.2, 0.34, 0.06, { p: [-LOCK.w / 2 + 0.22, 0.6, 0.14] }, 0.02); b.box('accent', 0.1, 0.1, 0.05, { p: [-LOCK.w / 2 + 0.22, 0.66, 0.17] }, 0.02); // the button beside it
  b.add('trim', new THREE.CylinderGeometry(LOCK.r + 0.02, LOCK.r + 0.02, 0.5, 48, 1, true).scale(-1, 1, 1), { p: [0, LOCK.y, -0.5], r: [Math.PI / 2, 0, 0] });
  b.base = place({ p: [-2.74, 0, LOCK.z], r: [0, -inward, 0] }); // lockers opposite
  b.add('hull', lockWall(false), {});
  const lb = new Builder(); lb.base = b.base; for (let i = -1; i <= 1; i++) { lb.box('smooth', 0.62, 2.1, 0.3, { p: [i * 0.68, 1.2, 0.24] }, 0.05); lb.box('trim', 0.4, 0.5, 0.03, { p: [i * 0.68, 1.75, 0.4] }, 0.02); lb.box('light', 0.03, 0.5, 0.02, { p: [i * 0.68 + 0.22, 0.95, 0.4] }, 0.006); }
  const lockers = lb.build(mats, { smooth: 1.2 }); lockers.userData.spare = true; group.add(lockers); // (a door to another room can stand here instead: see annex.js)
  b.base = new THREE.Matrix4();
  b.box('hull', 5.8, 0.12, LOCK.w, { p: [0, 3.72, LOCK.z] }, 0.03); b.box('light', 1.8, 0.03, 0.5, { p: [0, 3.65, LOCK.z] }, 0.01);

  // ── centre walkway ──
  const grid = new THREE.BoxGeometry(1, 1, 1);
  for (let z = -8.4; z < 5.9; z += 0.11) b.add('grate', grid, { p: [0, 0.012, z], s: [1.7, 0.02, 0.022] });
  for (let x = -0.85; x <= 0.86; x += 0.17) b.add('grate', grid, { p: [x, 0.012, -1.25], s: [0.022, 0.022, 14.4] });
  for (const x of [-0.92, 0.92]) { b.box('trim', 0.12, 0.05, 14.5, { p: [x, 0.015, -1.25] }, 0.015); b.box('light', 0.035, 0.012, 14.2, { p: [x * 1.09, 0.012, -1.25] }, 0.004); }
  for (let z = -8; z < 5.6; z += 0.8) for (const x of [-0.42, 0.42]) b.box('light', 0.035, 0.01, 0.5, { p: [x, 0.004, z] }, 0.003);

  // ── cockpit: a desk in three parts, two seats ──
  const desk = (x, z, turn, w, seed, pad = false) => {
    b.base = place({ p: [x, 0, z], r: [0, turn, 0] });
    b.box('trim', w * 0.86, 0.62, 0.5, { p: [0, 0.33, -0.12] }, 0.04); b.box('smooth', w, 0.12, 0.86, { p: [0, 0.71, 0], r: [0.24, 0, 0] }, 0.05);
    b.box('trim', w * 0.92, 0.03, 0.66, { p: [0, 0.772, 0.012], r: [0.24, 0, 0] }, 0.01); b.box('light', w * 0.9, 0.025, 0.025, { p: [0, 0.58, 0.44] }, 0.008);
    b.base = new THREE.Matrix4();
    const f = place({ p: [x, 0, z], r: [0, turn, 0] }).multiply(place({ p: [0, 0.788, 0.012], r: [0.24 - Math.PI / 2, 0, 0] }));
    keys(f, w * 0.88, 0.58, seed, pad ? 0.27 : 0);
    if (pad) b.box('smooth', 0.46, 0.5, 0.03, f.clone().multiply(place({ p: [0, 0, 0.004] })), 0.012);
    return f;
  };
  desk(0, -10.1, 0, 1.5, 201); const registryDesk = desk(-1.72, -9.85, 0.42, 1.9, 305, true); desk(1.72, -9.85, -0.42, 1.9, 409);
  b.box('smooth', 0.34, 0.5, 1.5, { p: [0, 0.3, -9.1] }, 0.08); b.box('light', 0.08, 0.02, 1.2, { p: [0, 0.555, -9.1] }, 0.008); // throttle column
  for (const s of [-1, 1]) { b.add('trim', new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), { p: [s * 0.1, 0.64, -8.75], r: [0.4, 0, 0] }); b.add('accent', new THREE.SphereGeometry(0.035, 12, 10), { p: [s * 0.1, 0.74, -8.71] }); }
  for (const s of [-1, 1]) {
    kit.start(s < 0 ? 'pilot1' : 'pilot2', 'Pilot seat', { face: Math.PI + s * 0.1 }); b.base = place({ p: [s * 1.18, 0, -8.55], r: [0, s * 0.1, 0] });
    b.add('trim', new THREE.CylinderGeometry(0.26, 0.32, 0.06, 24), { p: [0, 0.04, 0] }); b.add('trim', new THREE.CylinderGeometry(0.06, 0.09, 0.4, 14), { p: [0, 0.24, 0] });
    b.box('smooth', 0.6, 0.12, 0.62, { p: [0, 0.46, 0] }, 0.05); b.box('seats', 0.5, 0.12, 0.54, { p: [0, 0.54, -0.02] }, 0.055);
    b.box('smooth', 0.6, 0.86, 0.12, { p: [0, 0.98, 0.33], r: [0.16, 0, 0] }, 0.055); b.box('seats', 0.48, 0.74, 0.1, { p: [0, 0.97, 0.26], r: [0.16, 0, 0] }, 0.05);
    b.box('smooth', 0.36, 0.22, 0.12, { p: [0, 1.5, 0.42], r: [0.16, 0, 0] }, 0.05); b.box('seats', 0.28, 0.16, 0.08, { p: [0, 1.5, 0.36], r: [0.16, 0, 0] }, 0.035);
    b.box('trim', 0.3, 0.05, 0.03, { p: [0, 1.1, 0.415], r: [0.16, 0, 0] }, 0.01); b.box('light', 0.22, 0.02, 0.02, { p: [0, 1.0, 0.4], r: [0.16, 0, 0] }, 0.006);
    for (const a of [-1, 1]) { b.box('smooth', 0.09, 0.07, 0.46, { p: [a * 0.34, 0.76, 0.02] }, 0.03); b.box('trim', 0.05, 0.26, 0.08, { p: [a * 0.34, 0.6, 0.16] }, 0.02); }
    b.base = new THREE.Matrix4(); kit.end();
  }

  // ── hologram table ──
  const TABLE = new THREE.Vector3(0, 0, -3.1); kit.start('table', 'Hologram table'); kit.block(TABLE.x, TABLE.z, 1.25);
  b.base = place({ p: TABLE.toArray() });
  const cyl = (mat, r1, r2, h, y, n = 48) => b.add(mat, new THREE.CylinderGeometry(r1, r2, h, n), { p: [0, y, 0] });
  cyl('trim', 0.5, 0.72, 0.1, 0.06, 8); cyl('smooth', 0.34, 0.46, 0.5, 0.35, 8); cyl('smooth', 0.86, 0.6, 0.18, 0.68); cyl('trim', 0.8, 0.86, 0.05, 0.79);
  b.add('light', new THREE.TorusGeometry(0.83, 0.017, 10, 72), { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0] }); b.add('light', new THREE.TorusGeometry(0.47, 0.012, 8, 48), { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0] });
  cyl('glow', 0.12, 0.12, 0.01, 0.82);
  // librarian's stand, and a plant for company
  const ORB = new THREE.Vector3(-1.95, 0, -7.25); kit.start('orb', "Librarian's light"); kit.block(ORB.x, ORB.z, 0.6);
  b.base = place({ p: ORB.toArray() });
  cyl('trim', 0.3, 0.36, 0.08, 0.04, 24); cyl('smooth', 0.12, 0.2, 0.86, 0.5, 24); cyl('smooth', 0.26, 0.13, 0.1, 0.97, 24); b.add('light', new THREE.TorusGeometry(0.225, 0.012, 8, 40), { p: [0, 1.02, 0], r: [Math.PI / 2, 0, 0] });
  kit.start('plant', 'Plant in a lit pot'); b.base = place({ p: [1.95, 0, -7.25] });
  cyl('smooth', 0.26, 0.19, 0.42, 0.22, 24); cyl('trim', 0.235, 0.235, 0.02, 0.43, 24); b.add('light', new THREE.TorusGeometry(0.245, 0.008, 8, 40), { p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0] });
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.11, 0.24, 0, 0.62); leafShape.quadraticCurveTo(-0.11, 0.24, 0, 0);
  for (let i = 0; i < 22; i++) {
    const g = new THREE.ShapeGeometry(leafShape, 8), p = g.attributes.position, bend = 0.5 + rnd() * 1.3;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, y * y * bend); p.setY(k, y * (1 - y * bend * 0.35)); }
    g.computeVertexNormals(); b.add('leaf', g, { p: [0, 0.42, 0], r: [0.1 + rnd() * 0.5, i * 2.4, 0], s: 0.75 + rnd() * 0.6 });
  }
  b.base = new THREE.Matrix4(); kit.end();

  const built = b.build(mats, { hull: 1.6, smooth: 1.2 }, kit);
  group.add(built);

  // the hatch itself rolls aside behind the wall
  const lockSide = new THREE.Group(); lockSide.position.set(2.74, 0, LOCK.z); lockSide.rotation.y = inward; group.add(lockSide);
  const db = new Builder(), disc = new THREE.Shape(); disc.absarc(0, 0, LOCK.r + 0.06, 0, Math.PI * 2, false);
  const port = new THREE.Path(); port.absarc(0, 0, 0.3, 0, Math.PI * 2, true); disc.holes.push(port);
  db.add('smooth', new THREE.ExtrudeGeometry(disc, { depth: 0.08, bevelEnabled: false, curveSegments: 48 }), {});
  db.add('trim', new THREE.TorusGeometry(0.33, 0.045, 12, 48), { p: [0, 0, 0.09] }); db.add('glass', new THREE.CircleGeometry(0.3, 40), { p: [0, 0, 0.05] });
  db.add('accent', new THREE.TorusGeometry(0.52, 0.026, 10, 56), { p: [0, 0, 0.2] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; db.box('trim', 0.2, 0.035, 0.035, { p: [Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.17], r: [0, 0, a] }, 0.01); db.box('trim', 0.2, 0.12, 0.05, { p: [Math.cos(a + 0.52) * 0.71, Math.sin(a + 0.52) * 0.71, 0.09], r: [0, 0, a + 0.52] }, 0.02); }
  const hatch = db.build(mats, { smooth: 1.2 }); hatch.position.set(0, LOCK.y, -0.1); lockSide.add(hatch);
  let hatchAt = 0, hatchTo = 0;
  const sign = makeScreen(1.5, 0.24), signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.24), new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true })); signFace.position.set(0, 2.76, 0.15); lockSide.add(signFace);

  // keys and lamps
  const keyGeo = new THREE.BoxGeometry(1, 1, 1);
  const keySets = [LIT, DULL].map((kind) => {
    const list = buttons.filter((k) => k.lit === kind);
    const mesh = new THREE.InstancedMesh(keyGeo, kind === LIT ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.45 }), list.length);
    list.forEach((k, i) => mesh.setMatrixAt(i, k.m));
    mesh.userData.list = list; group.add(mesh); return mesh;
  });

  // ── floor: polished plating that mirrors the room ──
  const floorGeo = new THREE.PlaneGeometry(7.2, BACK - FRONT + 0.4);
  const mirror = new Reflector(floorGeo, {
    textureWidth: 1024, textureHeight: 1024, clipBias: 0.002,
    shader: {
      name: 'PolishedFloor',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, plate: { value: plate2 }, tint: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, level: { value: 1 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 w; void main(){ vUv=textureMatrix*vec4(position,1.); w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D plate; uniform vec3 tint; uniform vec3 glow; uniform float level; varying vec4 vUv; varying vec3 w;
        void main(){ vec3 pl=texture2D(plate,w.xz/2.2).rgb; vec2 uv=vUv.xy/vUv.w; uv+=(pl.r-.8)*.012;
          vec3 r=vec3(0.); for(int i=-2;i<=2;i++) for(int j=-1;j<=1;j++) r+=texture2D(tDiffuse,uv+vec2(float(j)*.0016,float(i)*.0042)).rgb; r/=15.;
          vec3 v=normalize(cameraPosition-w); float f=.16+.62*pow(1.-max(v.y,0.),2.4);
          float pool=.62+.38*pow(abs(cos((w.z-1.75)*3.14159/3.25)),2.); float wall=smoothstep(3.3,1.6,abs(w.x));
          vec3 base=tint*pl*(.2+.36*pool*level)*(.55+.45*wall)+glow*.05*level*smoothstep(.9,.0,abs(abs(w.x)-1.));
          gl_FragColor=vec4(mix(base,r,f),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, (BACK + FRONT) / 2);
  const plainMat = new THREE.MeshStandardMaterial({ map: plate2.clone(), roughness: 0.5, metalness: 0.2 }); plainMat.map.repeat.set(3.3, 8); plainMat.map.needsUpdate = true;
  const plainFloor = new THREE.Mesh(floorGeo, plainMat); plainFloor.rotation.copy(mirror.rotation); plainFloor.position.copy(mirror.position); plainFloor.visible = false;
  let polished = true; const floors = () => { mirror.visible = polished && !plainFloor.userData.base; plainFloor.visible = !mirror.visible; }; // (a painted floor shows its paint instead of mirroring)
  plainFloor.userData.tag = 'floor'; plainFloor.userData.onPaint = floors;
  group.add(mirror, plainFloor);

  // ── lamps ──
  const hemi = new THREE.HemisphereLight('#ffffff', '#5d6673', 0.9); group.add(hemi);
  const lamps = [6.3, 3.2, 0, -3.1, -6.4, -9.4].map((z) => { const l = new THREE.PointLight('#ffffff', 9, 9, 1.7); l.position.set(0, 2.9, z); group.add(l); return l; });

  // ── stations ──
  const stations = new Map();
  const screenGlow = new THREE.MeshBasicMaterial(), screenBack = mats.trim;
  const addScreen = (id, pos, turn, w, h, tilt = 0, stand = 1.55) => {
    const holder = new THREE.Group(); holder.position.copy(pos); holder.rotation.set(0, turn, 0); holder.rotation.order = 'YXZ'; holder.rotation.x = tilt;
    const s = makeScreen(w, h);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s.tex, transparent: true, depthWrite: false })); face.renderOrder = 3;
    const fb = new Builder();
    fb.box('back', w + 0.05, 0.035, 0.04, { p: [0, -h / 2 - 0.02, 0] }, 0.012); // no stand: it floats, so the console's button stays in view
    fb.box('edge', w * 0.98, 0.012, 0.014, { p: [0, h / 2 + 0.006, 0] }, 0.004);
    const frame = fb.build({ back: screenBack, edge: screenGlow });
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.12), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.station = id;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.07, h + 0.07), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); halo.position.z = -0.01; halo.renderOrder = 2;
    holder.add(halo, face, frame, hit); group.add(holder); holder.updateMatrixWorld(true);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(holder.quaternion); n.y = 0; n.normalize();
    const st = { up: 1, to: 1, y: pos.y, drop: h / 2 + 0.02 }; stations.set(id, { hit, halo, screen: s, holder, w, h, fold: st, stand: new THREE.Vector3(pos.x + n.x * stand, 0, pos.z + n.z * stand), look: pos.clone().setY(pos.y - 0.2) });
  };
  SCREENS.forEach(({ id, bay, side }) => addScreen(id, new THREE.Vector3(side * 2.98, 1.9, BAYS[bay] - 0.1), -side * (Math.PI / 2 - 0.5), 1.95, 1.12, -0.04));
  addScreen('registry', new THREE.Vector3(-1.86, 1.3, -10.12), 0.42, 1.2, 0.68, -0.14, 1.75);
  // a labelled button on each console opens and closes the screen above it
  const press = new Map(), capGeo = new THREE.BoxGeometry(0.34, 0.34, 0.03), faceGeo = new THREE.PlaneGeometry(0.33, 0.33);
  const addButton = (id, frame) => {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.39, 0.02), mats.trim), cap = new THREE.Group(), s = makeScreen(1, 1), hold = new THREE.Group();
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: s.tex })); face.position.z = 0.0165;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.1), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.toggle = id;
    cap.add(new THREE.Mesh(capGeo, mats.trim), face); cap.position.z = 0.03; hold.add(rim, cap, hit); hold.applyMatrix4(frame); group.add(hold);
    press.set(id, { hit, cap, s, hold, down: 0, hot: false });
  };
  SCREENS.forEach(({ id, bay, side }) => addButton(id, bayFrames.find((f) => f.i === bay && f.side === side).frame.clone().multiply(place({ p: [0.22, 0, 0.034] }))));
  addButton('registry', registryDesk.clone().multiply(place({ p: [0, 0, 0.026] })));
  const spot = (id, pos, r, h, stand, piece) => kit.on(piece, () => { const hit = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(pos.x, h / 2, pos.z); hit.userData.station = id; group.add(hit); const at = kit.place(id, { hit, stand, look: new THREE.Vector3(pos.x, 1.2, pos.z) }); stations.set(id, { ...at, at, places: [at] }); });
  spot('table', TABLE, 0.95, 1.05, new THREE.Vector3(0, 0, -1.05), 'table');
  spot('librarian', ORB, 0.38, 1.6, new THREE.Vector3(-0.95, 0, -5.9), 'orb');
  const doorHit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.7, 0.2), new THREE.MeshBasicMaterial({ visible: false })); doorHit.position.set(0, 1.4, BACK); doorHit.userData.station = 'door'; group.add(doorHit);
  stations.set('door', { hit: doorHit, stand: new THREE.Vector3(0, 0, 5.4), look: new THREE.Vector3(0, 1.5, BACK) });
  const hatchHit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.3, 2.2), new THREE.MeshBasicMaterial({ visible: false })); hatchHit.position.set(2.7, 1.5, LOCK.z); hatchHit.userData.station = 'hatch'; group.add(hatchHit);
  stations.set('hatch', { hit: hatchHit, stand: new THREE.Vector3(-0.5, 0, LOCK.z), look: new THREE.Vector3(2.74, 1.5, LOCK.z), out: { x: 4.6, z: LOCK.z } });

  // the librarian: a slow, layered light
  kit.start('orb'); const orb = new THREE.Group(); orb.position.set(ORB.x, 1.42, ORB.z);
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.2, 1)), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 2), mats.glow);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.006, 6, 64), mats.holo), ringB = ringA.clone(); ringB.scale.setScalar(0.86);
  orb.add(wire, core, ringA, ringB); orb.traverse((o) => { o.userData.loose = true; }); group.add(orb); kit.end();

  // ── the hologram: the chosen solar system ──
  const time = { value: 0 }, holoColour = new THREE.Color();
  const holoMat = (map, colour) => new THREE.ShaderMaterial({
    transparent: true, uniforms: { map: { value: map }, on: { value: map ? 1 : 0 }, own: { value: new THREE.Color(colour) }, holo: { value: holoColour }, t: time, hot: { value: 0 } },
    vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 v; varying float y; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); y=w.y; n=normalize(mat3(modelMatrix)*normal); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; uniform float on; uniform float hot; uniform vec3 own; uniform vec3 holo; uniform float t; varying vec2 u; varying vec3 n; varying vec3 v; varying float y;
      void main(){ vec3 c=mix(own,texture2D(map,u).rgb,on); float g=dot(c,vec3(.3,.6,.1)); float rim=pow(1.-max(dot(normalize(n),normalize(v)),0.),2.);
        c=mix(c,holo*g*1.6,.38)*1.15+holo*rim*(.9+hot*1.6)+holo*hot*.25; c*=.88+.12*sin(y*420.-t*5.); gl_FragColor=vec4(c,.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.16, 0.62, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { holo: { value: holoColour }, t: time },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform vec3 holo; uniform float t; void main(){ float s=.75+.25*sin(u.y*90.-t*4.); gl_FragColor=vec4(holo,(1.-u.y)*.17*s); }',
  })); beam.position.set(TABLE.x, 1.14, TABLE.z); beam.userData.loose = true; kit.on('table', () => group.add(beam));
  const system = new THREE.Group(); system.position.set(TABLE.x, 1.42, TABLE.z); system.rotation.x = 0.1; kit.on('table', () => group.add(system));
  const lineMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  let bodies = [], sysTurn = 0;
  const orbitLine = (r) => { const pts = []; for (let i = 0; i < 97; i++) pts.push(new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * r, 0, Math.sin((i / 96) * Math.PI * 2) * r)); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat); };
  const clearSystem = () => { system.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== lineMat) { o.material.uniforms?.map?.value?.dispose(); o.material.dispose(); } }); system.clear(); bodies = []; };

  const SIZE = { sun: 0.15, gas_giant: 0.088, habitable_planet: 0.068, dead_planet: 0.054, moon: 0.03, asteroid: 0.022, comet: 0.022, black_hole: 0.12, quasar: 0.12, pulsar: 0.09, nebula: 0.12 };
  const setSystem = (worlds, mapsOf, centre = null) => { // centre: a planet with its moons, instead of a sun with its planets
    clearSystem(); const mine = ++sysTurn;
    const type = (w) => w.planet_type || 'habitable_planet', ids = new Set(worlds.map((w) => w.id));
    const middle = worlds.find((w) => w.id === centre) || worlds.find((w) => type(w) === 'sun') || worlds.find((w) => ['black_hole', 'quasar', 'pulsar'].includes(type(w)));
    const children = (w) => worlds.filter((x) => x.parent_id === w.id && x.id !== middle?.id);
    const tops = worlds.filter((w) => w !== middle && (!w.parent_id || !ids.has(w.parent_id) || w.parent_id === middle?.id)).slice(0, 14);
    const put = (w, parent, r, size, i) => {
      const pivot = new THREE.Group(); pivot.rotation.y = i * 2.4; parent.add(pivot);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 32, 24), holoMat(null, bodyColor(w, '#7aa7d9'))); mesh.position.x = r; mesh.userData.world = w; pivot.add(mesh);
      const grab = new THREE.Mesh(new THREE.SphereGeometry(Math.max(size * 1.5, 0.05), 10, 8), new THREE.MeshBasicMaterial({ visible: false })); grab.userData.world = w; grab.userData.body = mesh; mesh.add(grab);
      if (w.has_ring && canHaveRing(type(w))) { const ring = new THREE.Mesh(new THREE.RingGeometry(size * 1.35, size * (1.35 + Math.min(1.4, (w.ring_radius || 2) * 0.5)), 48), new THREE.MeshBasicMaterial({ color: w.ring_color || '#C4B5A0', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = 1.2; mesh.add(ring); }
      bodies.push({ pivot, mesh, grab, speed: r ? 0.16 / Math.sqrt(r) : 0 });
      bodyCanvas(w, mapsOf(w.id)).then((c) => { if (mine !== sysTurn) return; mesh.material.uniforms.map.value = canvasTexture(c); mesh.material.uniforms.on.value = 1; }).catch(() => {});
      return mesh;
    };
    if (middle) put(middle, system, 0, middle.id === centre ? 0.2 : SIZE[type(middle)] || 0.12, 0);
    const step = 0.68 / Math.max(centre ? 3 : 1, tops.length), k = Math.min(1, (step * 1.05) / 0.14);
    tops.forEach((w, i) => {
      const r = 0.3 + step * (i + 0.6), size = (SIZE[type(w)] || 0.05) * Math.max(0.45, k); system.add(orbitLine(r));
      const m = put(w, system, r, size, i + 1);
      children(w).slice(0, 4).forEach((c, j) => put(c, m, size * 1.6 + 0.025 * (j + 1), Math.min(size * 0.35, 0.026), j + 1));
    });
    if (!worlds.length) { system.add(orbitLine(0.4), orbitLine(0.65), orbitLine(0.9)); }
  };

  if (landed) group.traverse((o) => { const m = o.isMesh && [].concat(o.material)[0]; if (m?.isMeshStandardMaterial) o.castShadow = o.receiveShadow = true; });
  let content = {}, look = null;
  const redraw = (id) => { const s = stations.get(id); if (s?.screen && look && content[id]) drawScreen(s.screen, content[id], look, id.length + id.charCodeAt(0)); };
  const fold = (s) => { const f = s.fold, k = f.up * f.up * (3 - 2 * f.up), tall = 0.02 + 0.98 * k; s.holder.scale.y = tall; s.holder.position.y = f.y - f.drop * (1 - tall); s.holder.visible = f.up > 0 && !s.off; };
  const redrawButton = (id) => { const p = press.get(id), t = content[id]?.title; if (p && look && t) drawButton(p.s, t, stations.get(id).fold.to === 1, p.hot, look); };

  return kit.finish({
    group, stations, dial: [1.95, -4.75], shadows: landed, blocks: kit.blocks,
    bounds: { x: 2.1, z0: -7.7, z1: BACK - 0.9 },
    targets: () => [...hitsOf([...stations].filter(([, s]) => !s.fold || s.fold.to), content), ...[...press].filter(([id]) => content[id]).map(([, p]) => p.hit), ...(content.table && !kit.all.get('table')?.off ? bodies.map((x) => x.grab) : [])],
    floor: plainFloor,
    setDesign(d) {
      look = d;
      const k = (Number(d.bright) || 1) * (isNight(d.time) ? 0.5 : 1), light = new THREE.Color(d.lights);
      mats.hull.color.set(d.hull); mats.smooth.color.set(d.hull); mats.trim.color.set(d.trim); mats.grate.color.set(d.trim); mats.seats.color.set(d.seats);
      mats.light.color.copy(light).lerp(new THREE.Color('#ffffff'), 0.25).multiplyScalar(1.9 * k); mats.glow.color.set(d.holo).multiplyScalar(2); mats.accent.color.set(d.accent).multiplyScalar(1.6); mats.holo.color.set(d.holo);
      screenGlow.color.set(d.screens).multiplyScalar(2); wire.material.color.set(d.holo); lineMat.color.set(d.holo); holoColour.set(d.holo);
      const soft = light.clone().lerp(new THREE.Color('#ffffff'), 0.7); lamps.forEach((l) => { l.color.copy(soft); l.intensity = 3.6 * k; });
      hemi.color.copy(soft); hemi.groundColor.set(d.floor).multiplyScalar(0.6); hemi.intensity = 0.42 * k;
      mirror.material.uniforms.tint.value.set(d.floor); mirror.material.uniforms.glow.value.copy(light); mirror.material.uniforms.level.value = k; plainMat.color.set(d.floor);
      const col = new THREE.Color();
      keySets.forEach((m, kind) => { m.userData.list.forEach((b2, i) => { col.set(d[b2.colour]); if (kind === LIT) col.multiplyScalar(1.15); m.setColorAt(i, col); }); if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      stations.forEach((s, id) => { s.halo?.material.color.set(d.screens); redraw(id); redrawButton(id); });
      drawSign(sign, 'Space Hatch', d);
    },
    openHatch() { hatchTo = 1; },
    // a closed screen sinks into its console and is gone, leaving the window clear
    setFolded(ids, now = false) { stations.forEach((s, id) => { if (!s.fold) return; const to = ids.includes(id) ? 0 : 1; if (to !== s.fold.to) { s.fold.to = to; const p = press.get(id); if (p && !now) p.down = 1; redrawButton(id); } if (now) s.fold.up = to; fold(s); }); },
    setContent(next) { content = next; stations.forEach((s, id) => { if (s.fold) { s.off = !next[id]; fold(s); if (press.has(id)) press.get(id).hold.visible = !s.off; } }); Object.keys(next).forEach((id) => { redraw(id); redrawButton(id); }); },
    setSystem,
    setPolish(on) { polished = on; floors(); },
    highlight(id, worldId, toggle) { press.forEach((p, k) => { if (p.hot !== (k === toggle)) { p.hot = k === toggle; redrawButton(k); } }); stations.forEach((s, k) => { if (s.halo) s.halo.material.opacity = k === id ? 0.95 : 0; }); bodies.forEach((x) => { x.mesh.material.uniforms.hot.value = x.mesh.userData.world.id === worldId ? 1 : 0; }); },
    update(dt, still) {
      time.value += still ? 0 : dt;
      stations.forEach((s) => { const f = s.fold; if (f && f.up !== f.to) { f.up = still ? f.to : f.up < f.to ? Math.min(f.to, f.up + dt * 1.6) : Math.max(f.to, f.up - dt * 1.6); fold(s); } });
      press.forEach((p) => { if (p.down > 0) { p.down = still ? 0 : Math.max(0, p.down - dt * 3.5); p.cap.position.z = 0.03 - Math.sin(p.down * Math.PI) * 0.02; } });
      if (still) return;
      if (hatchAt < hatchTo) { hatchAt = Math.min(1, hatchAt + dt * 1.25); const k = hatchAt * hatchAt * (3 - 2 * hatchAt) * 2.05; hatch.position.x = k; hatch.rotation.z = -k / LOCK.r; }
      const t = time.value;
      bodies.forEach((x) => { x.pivot.rotation.y += dt * x.speed; x.mesh.rotation.y += dt * 0.3; });
      wire.rotation.set(t * 0.2, t * 0.34, 0); ringA.rotation.set(1.2 + Math.sin(t * 0.5) * 0.3, t * 0.6, 0); ringB.rotation.set(0.4, -t * 0.8, 0.6); core.scale.setScalar(1 + Math.sin(t * 2.1) * 0.09); orb.position.y = 1.42 + Math.sin(t * 0.9) * 0.02;
    },
    dispose() {
      sysTurn++; clearSystem(); mirror.dispose(); [plate, plate2, plainMat.map].forEach((x) => x.dispose());
      group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    },
  });
}
