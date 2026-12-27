import * as THREE from 'three';
import { bounced } from './softRoom';
import { Builder, seeded } from './builder';
import { createFurniture, createStations, hitsOf, placesOf } from './furniture';
import { createShelf } from './shelf';
import { bodyCanvas, canvasTexture } from './space';
import { drawPapers, drawPlate, drawSign, sheet, texture, weave, woodGrain } from './officeArt';
import { drawBanner, drawNotices, ashlar, drawShield, drawSkyClock, drawTome, flagstones, paintCrown, paintDome, paintFrieze, paintRug, repaint } from './towerArt';

// A planet's medieval tower, built from code: twelve walls in a ring under a
// dome, entered through an arch. Metres; the great windows are towards −z.
//   dome: pale stone, two rows of windows, a painted dome with gold stars
//   stars: lapis and gilding, tall traceried windows, a ceiling of stars
const SIDES = 12, STEP = (Math.PI * 2) / SIDES, WALL = 0.5, PORCH = 2.1;
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o });
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createTower({ look = 'dome', width = 8, depth = 8, free = false, tall = 0 } = {}) {
  const night = look === 'stars', R = Math.max(5, Math.min(free ? 9 : 6.4, ((width + depth) / 4) * 1.3)), F = 2 * R * Math.tan(STEP / 2), CR = R / Math.cos(STEP / 2); // F: width of a wall, CR: out to its corners
  const HW = night ? 5.5 : 5.75, RISE = night ? R * 0.46 : R * 0.56, group = new THREE.Group(), b = new Builder(), kit = createFurniture(group, b), rnd = seeded(night ? 53 : 29);
  const block = ashlar(night ? 8 : 5), flag = flagstones(3), grain = woodGrain(6), cloth = weave(4);
  block.repeat.set(1 / 2.4, 1 / 2.4); const blockTile = block.clone(); blockTile.repeat.set(1, 1); blockTile.needsUpdate = true;
  const mats = {
    wall: std({ map: block, bumpMap: block, bumpScale: 1.4, roughness: 0.92 }), stone: std({ map: blockTile, roughness: 0.9 }), carve: std({ roughness: night ? 0.42 : 0.72, metalness: night ? 0.12 : 0 }), shaft: std({ roughness: 0.3, metalness: 0.08 }), floor: std({ map: flag, bumpMap: flag, bumpScale: 0.8, roughness: night ? 0.45 : 0.62 }),
    wood: std({ map: grain, roughness: 0.48 }), top: std({ map: grain, roughness: 0.3 }), metal: std({ roughness: 0.3, metalness: 0.92 }), iron: std({ color: '#26231f', roughness: 0.55, metalness: 0.6 }), seat: std({ map: cloth, roughness: 0.6 }), fabric: std({ map: cloth, roughness: 0.95, side: THREE.DoubleSide }), pillow: std({ map: cloth, roughness: 0.95 }),
    glass: new THREE.MeshBasicMaterial({ color: '#e8f2ff', transparent: true, opacity: 0.05, depthWrite: false }), flame: new THREE.MeshBasicMaterial(), wax: std({ color: '#efe3c4', roughness: 0.6, emissive: '#5a3a12', emissiveIntensity: 0.5 }), marble: std({ color: '#b3a995', roughness: 0.55 }), page: std({ roughness: 0.92 }), leather: std({ roughness: 0.5 }), dark: std({ color: '#1a1512', roughness: 0.6 }), gold: std({ color: '#e0b34c', roughness: 0.28, metalness: 0.9 }),
  };
  const TILE = { floor: 2.6, stone: 2.4, wood: 1.3, top: 1.4, seat: 0.7, pillow: 0.6 };

  // ── places in the ring ── wall k faces the middle; its own x runs along it, z into the room
  const wallAt = (k, out = 0) => new THREE.Matrix4().makeRotationY(-k * STEP).setPosition(Math.sin(k * STEP) * (R + out), 0, -Math.cos(k * STEP) * (R + out));
  const on = (m, f) => { b.base.copy(m); f(); b.base.identity(); };
  const spot = (k, x, y, z) => V(x, y, z).applyMatrix4(wallAt(k));
  const ring = (k, r) => [Math.sin(k * STEP) * r, -Math.cos(k * STEP) * r];

  // ── arches ── pointed: two arcs of radius `r`, struck from either side
  const arch = (P, a, sill, spring, r, g = 0, x = 0) => { const q = r - g, h = a - g, t = Math.acos(Math.min(1, (r - a) / q)); P.moveTo(x - h, sill + g); P.lineTo(x + h, sill + g); P.lineTo(x + h, spring); P.absarc(x + a - r, spring, q, 0, t, false); P.absarc(x - a + r, spring, q, Math.PI - t, Math.PI, false); P.lineTo(x - h, sill + g); return P; };
  const peak = (a, r) => Math.sqrt(r * r - (r - a) ** 2);
  const slab = (s, d, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 });
  const band = (mat, a, sill, spring, r, wide, deep, z, x = 0, bevel = 0) => { const s = arch(new THREE.Shape(), a, sill, spring, r, -wide, x); s.holes.push(arch(new THREE.Path(), a, sill, spring, r, 0, x)); b.add(mat, slab(s, deep, bevel), { p: [0, 0, z] }); };
  // a window with stone tracery: slender lights under a circle
  const tracery = (mat, a, sill, spring, r, lights, z) => {
    const t = 0.035, h = peak(a, r); for (let i = 1; i < lights; i++) { const x = -a + (2 * a * i) / lights; b.box(mat, t * 1.7, spring - sill + 0.05, 0.09, { p: [x, (spring + sill) / 2, z] }, 0.012); }
    const w = a / lights; for (let i = 0; i < lights; i++) { const x = -a + w * (2 * i + 1); band(mat, w - t, spring - 0.02, spring, w * 1.7, t, 0.07, z - 0.035, x); }
    const cy = spring + h * 0.56, cr = Math.min(a * 0.3, h * 0.26); b.add(mat, new THREE.TorusGeometry(cr, t * 0.8, 8, 36), { p: [0, cy, z] }); for (let i = 0; i < 4; i++) { const q = (i / 4) * Math.PI * 2 + Math.PI / 4; b.add(mat, new THREE.TorusGeometry(cr * 0.42, t * 0.5, 6, 20), { p: [Math.cos(q) * cr * 0.52, cy + Math.sin(q) * cr * 0.52, z] }); }
  };
  const lattice = (a, sill, spring, r, z) => { const s = new THREE.ShapeGeometry(arch(new THREE.Shape(), a, sill, spring, r), 14); b.add('lead', s, { p: [0, 0, z] }); };
  mats.banner = std({ map: mats.fabric.map, roughness: 1 }); mats.iron = std({ color: '#3b3836', roughness: 0.55, metalness: 0.6 });
  mats.lead = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(38,34,30,.85)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 32); x.lineTo(32, 0); x.lineTo(64, 32); x.lineTo(32, 64); x.closePath(); x.stroke(); const t = texture(c, true); t.repeat.set(5.5, 4); return t; })(), transparent: true, depthWrite: false, side: THREE.DoubleSide });

  // ── the twelve walls ──
  const FRONT = [-2, -1, 0, 1, 2], CASES = [-4, -3, 3], half = Math.min(0.78, F / 2 - 0.42), high = Math.min(0.62, F / 2 - 0.55), tallA = Math.min(1.02, F / 2 - 0.34);
  // an arch's top (with its moulding) stays clear below the cornice and its blocks
  const fit = ([a, sill, spring, r], wide = 0.12) => { const over = spring + Math.sqrt(Math.max(0, r * r - (r - a) ** 2)) + wide - (HW - 0.4); return over > 0 ? [a, sill, spring - over, r] : [a, sill, spring, r]; };
  const GATE = tall > 0 ? (night ? 0.35 : 0.75) : 0; // in a taller tower the walls grow just under where the arch begins (roomKinds' `cut`)
  const holesOf = (k) => holesRaw(k).map((h) => fit(h));
  const holesRaw = (k) => {
    if (k === 6) return [[1.28, -0.02, 2.75 + GATE, 1.36]];
    if (night) return Math.abs(k) <= 1 ? [[tallA, 0.92, 3.35, tallA * 1.9]] : Math.abs(k) === 2 ? [[tallA * 0.8, 0.92, 3.16, tallA * 1.6]] : [];
    const list = []; if (FRONT.includes(k)) list.push([half, 0.62, 1.95, half * 1.7]); if (Math.abs(k) <= 4) list.push([high, 3.6, 4.35, high * 1.9]); return list;
  };
  for (let k = -5; k <= 6; k++) {
    const holes = holesOf(k), s = new THREE.Shape(), e = F / 2 + 0.16; s.moveTo(-e, -0.1); s.lineTo(e, -0.1); s.lineTo(e, HW + 0.2); s.lineTo(-e, HW + 0.2); s.closePath(); holes.forEach((h) => s.holes.push(arch(new THREE.Path(), ...h)));
    on(wallAt(k), () => {
      b.add('wall', slab(s, WALL), { p: [0, 0, -WALL] });
      holes.forEach(([a, sill, spring, r], i) => {
        if (k === 6) { band('carve', a, sill, spring, r, 0.2, 0.14, -0.04, 0, 0.03); band(night ? 'metal' : 'stone', a, sill, spring, r, 0.05, 0.05, 0.1); return; }
        band('carve', a, sill, spring, r, 0.1, 0.09, -0.02, 0, 0.02); if (night) band('metal', a, sill, spring, r, 0.025, 0.03, 0.08); b.add('glass', new THREE.ShapeGeometry(arch(new THREE.Shape(), a, sill, spring, r), 14), { p: [0, 0, -0.3] });
        if (night) tracery('carve', a, sill, spring, r, Math.abs(k) <= 1 ? 3 : 2, -0.26); else if (i || !FRONT.includes(k)) { tracery('carve', a, sill, spring, r, 2, -0.26); lattice(a, sill, spring, r, -0.28); }
        b.box('carve', a * 2 + 0.3, 0.125, 0.3, { p: [0, sill - 0.0275, 0.02] }, 0.02); // its top is above the opening and the mouldings, or they flicker through it
      });
      if (k !== 6) b.box('carve', F, 0.26, 0.07, { p: [0, 0.13, 0.03] }, 0.02);
      if (!night && k !== 6) { b.box('carve', F, 0.13, 0.12, { p: [0, 3.34, 0.05] }, 0.03); b.box('carve', F, 0.05, 0.17, { p: [0, 3.43, 0.07] }, 0.015); }
      if (!night && Math.abs(k) === 5) band('carve', ...fit([high, 3.6, 4.35, high * 1.9]), 0.08, 0.06, 0); // blind arch
      if (night && [-4, -3, 3, 4, 5, -5].includes(k)) { if (CASES.includes(k)) { if (tall >= 1.2) band('carve', 0.62, 3.72, 3.8, 0.7, 0.08, 0.1, 0, 0, 0.03); return; } /* over the bookcase, where there is room below the frieze */ const a = Math.min(1.15, F / 2 - 0.3), r = a * 1.25, [, s0, sp] = fit([a, 3.3, 4.15, r]); band('carve', a, s0, sp, r, 0.1, 0.12, 0, 0, 0.03); band('metal', a - 0.12, s0 + 0.12, sp, r - 0.12, 0.03, 0.05, 0.02); }
    });
  }
  // columns at the corners: a capital, a shaft and a base
  const column = (x, z, r, h, y = 0, mat = 'shaft') => {
    b.add('carve', lathe([[r * 1.75, 0], [r * 1.75, 0.13], [r * 1.5, 0.17], [r * 1.55, 0.23], [r * 1.12, 0.3], [r * 1.08, 0.34]], 24), { p: [x, y, z] }); b.add(mat, cyl(r * 0.94, r, h - 0.8, 24), { p: [x, y + 0.34 + (h - 0.8) / 2, z] });
    b.add(night ? 'metal' : 'carve', lathe([[r * 0.95, 0], [r * 1.12, 0.02], [r * 1.0, 0.06], [r * 1.05, 0.14], [r * 1.5, 0.34], [r * 1.8, 0.4], [r * 1.8, 0.46]], 24), { p: [x, y + h - 0.46, z] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(night ? 'metal' : 'carve', new THREE.SphereGeometry(r * 0.34, 8, 6), { p: [x + Math.cos(a) * r * 1.3, y + h - 0.22, z + Math.sin(a) * r * 1.3], s: [0.8, 1.7, 0.8] }); } // leaves
    if (night) for (const q of [0.36, h * 0.24, h - 0.5]) b.add('metal', new THREE.TorusGeometry(r * 1.05, r * 0.14, 8, 28), { p: [x, y + q, z], r: [Math.PI / 2, 0, 0] });
  };
  for (let i = -6; i < 6; i++) {
    const k = i + 0.5, gate = Math.abs(k) > 5; if (gate) { column(...ring(k, CR - 0.26), 0.2, HW - 0.55); continue; }
    if (night) { column(...ring(k, CR - 0.2), 0.12, HW - 0.55); for (const s of [-1, 1]) if (!CASES.includes(k + s / 2)) column(...ring(k + s * 0.075, CR - 0.1), 0.07, HW - 0.55); } else column(...ring(k, CR - 0.09), 0.12, HW - 0.55);
  }
  // curtains gathered between the front windows
  const drape = (k, h, r) => { const g = new THREE.CylinderGeometry(1, 1, h, 72, 26, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), tie = 1 - 0.52 * Math.exp(-(((t - 0.27) / 0.11) ** 2)), q = r * tie * (0.88 + 0.17 * Math.cos(a * 9 + t * 1.2)) * (0.84 + t * 0.24); p.setX(i, Math.cos(a) * q); p.setZ(i, Math.sin(a) * q); } g.computeVertexNormals(); const [x, z] = ring(k, CR - 0.36); b.add('fabric', g, { p: [x, h / 2 + 0.03, z] }); b.add('metal', new THREE.TorusGeometry(r * 0.46, 0.022, 8, 28), { p: [x, h * 0.27 + 0.03, z], r: [Math.PI / 2, 0, 0] }); b.add('metal', cyl(r * 1.15, r * 1.1, 0.06, 28), { p: [x, h + 0.05, z] }); };
  if (!night) [-2.41, -1.5, -0.5, 0.5, 1.5, 2.41].forEach((k, i) => kit.make(`curtain${i + 1}`, 'Curtain', { face: -k * STEP }, () => drape(k, HW - 0.7, 0.25)));

  // ── floor, cornice and dome ──
  b.add('floor', cyl(CR + 0.3, CR + 0.3, 0.1, SIDES), { p: [0, -0.05, 0], r: [0, STEP / 2, 0] });
  const D = R * 1.0, up = (r) => HW + RISE * Math.sqrt(Math.max(0, 1 - (r / D) ** 2));
  b.add('carve', lathe([[R + 0.75, HW - 0.1], [R - 0.02, HW - 0.1], [R - 0.12, HW - 0.04], [R - 0.12, HW + 0.05], [R - 0.2, HW + 0.1], [R - 0.2, HW + 0.18], [R + 0.75, HW + 0.18]], 96), {});
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; b.box('carve', 0.11, 0.1, 0.12, { p: [Math.sin(a) * (R - 0.1), HW - 0.17, -Math.cos(a) * (R - 0.1)], r: [0, -a, 0] }, 0.012); } // small blocks under the cornice
  if (night) b.add('metal', new THREE.TorusGeometry(R - 0.2, 0.03, 8, 120), { p: [0, HW + 0.19, 0], r: [Math.PI / 2, 0, 0] });
  const paint = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, tex: texture(c, true) }; };
  const sky = paint(4096, 1024), crown = paint(1024, 1024), frieze = paint(1024, 256), carpet = paint(2048, 2048);
  const shell = new THREE.SphereGeometry(1, 96, 28, 0, Math.PI * 2, 0, Math.PI / 2), dome = new THREE.Mesh(shell, std({ map: sky.tex, emissiveMap: sky.tex, emissive: '#fff', emissiveIntensity: night ? 0.75 : 0.14, roughness: 0.85, side: THREE.BackSide })); dome.scale.set(D, RISE, D); dome.position.y = HW + 0.12; dome.receiveShadow = true; group.add(dome);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#555' })); roof.scale.set(R + 0.8, RISE + 0.4, R + 0.8); roof.position.y = HW + 0.18; roof.castShadow = true; group.add(roof); // keeps the sun out
  const crest = night ? 0.62 : 1.45, cy = up(crest) + 0.1; const boss = new THREE.Mesh(new THREE.CircleGeometry(crest, 64), std({ map: crown.tex, emissiveMap: crown.tex, emissive: '#fff', emissiveIntensity: 0.16, roughness: 0.6 })); boss.rotation.x = Math.PI / 2; boss.position.y = cy - 0.03; group.add(boss);
  b.add('carve', new THREE.TorusGeometry(crest, 0.11, 12, 80), { p: [0, cy - 0.02, 0], r: [Math.PI / 2, 0, 0] }); b.add('metal', new THREE.TorusGeometry(crest - 0.13, 0.03, 8, 80), { p: [0, cy - 0.06, 0], r: [Math.PI / 2, 0, 0] }); b.add('metal', new THREE.SphereGeometry(crest * 0.13, 28, 14), { p: [0, cy - 0.05, 0], s: [1, 0.7, 1] });
  for (let i = 0; i < SIDES * (night ? 1 : 2); i++) { // ribs, up to the crown
    const k = night ? i + 0.5 : i / 2 + 0.25, pts = []; for (let j = 0; j <= 18; j++) { const r = D - 0.02 - (j / 18) ** 1.4 * (D - crest - 0.02), [x, z] = ring(k, r - 0.03); pts.push(V(x, up(r) + 0.1, z)); }
    const line = new THREE.CatmullRomCurve3(pts); b.add('carve', new THREE.TubeGeometry(line, 26, night ? 0.13 : 0.065, 8), {}); if (night) for (const e of [-0.03, 0.03]) b.add('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => { const a = Math.atan2(p.x, -p.z) + e * 1.1, r = Math.hypot(p.x, p.z) - 0.09; return V(Math.sin(a) * r, p.y - 0.09, -Math.cos(a) * r); })), 26, 0.018, 6), {});
  }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 0.42, 96, 1, true), std({ map: frieze.tex, roughness: 0.5, metalness: night ? 0.3 : 0.1, side: THREE.BackSide })); frieze.tex.repeat.set(18, 1); belt.position.y = HW - 0.42; group.add(belt);

  // ── the porch, seen through the arch ──
  const PZ = R + WALL, DZ = PZ + PORCH; b.box('floor', 3.2, 0.1, PORCH + 0.8, { p: [0, -0.05, PZ + PORCH / 2 - 0.2] }, 0); for (const s of [-1, 1]) b.box('stone', 0.4, 4.4 + GATE, PORCH + 0.2, { p: [s * 1.55, 2.2 + GATE / 2, PZ + PORCH / 2] }, 0); b.box('stone', 3.5, 0.3, PORCH + 0.4, { p: [0, 4.3 + GATE, PZ + PORCH / 2] }, 0); b.box('stone', 3.5, 4.4 + GATE, 0.3, { p: [0, 2.2 + GATE / 2, DZ + 0.15] }, 0);
  { const s = arch(new THREE.Shape(), 0.62, 0, 1.75, 0.95); b.add('wood', slab(s, 0.08), { p: [0, 0, DZ - 0.07], r: [0, 0, 0] }); on(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, DZ - 0.07), () => { band('carve', 0.62, 0, 1.75, 0.95, 0.13, 0.12, 0, 0, 0.02); for (const y of [0.45, 1.6]) { b.box('iron', 1.05, 0.06, 0.02, { p: [-0.05, y, 0.03] }, 0.006); b.add('iron', new THREE.TorusGeometry(0.07, 0.014, 6, 18), { p: [0.46, y, 0.035] }); } for (let i = 1; i < 5; i++) b.box('dark', 0.012, 2, 0.012, { p: [-0.62 + i * 0.248, 1, 0.005] }, 0); b.add('iron', new THREE.TorusGeometry(0.075, 0.013, 8, 24), { p: [0.4, 1.08, 0.05] }); }); }

  // ── bookcases ──
  const DOCS = 3, docRows = [], books = [], q0 = new THREE.Quaternion(), shelfTop = night ? 4.55 : 3.05;
  const bookcase = (k) => on(wallAt(k), () => {
    const w = F - 0.42, d = 0.36, rows = Math.round((shelfTop - 0.75) / 0.42), gap = (shelfTop - 0.62) / rows, bays = 2, bw = w / bays;
    b.box('wood', w, shelfTop, 0.03, { p: [0, shelfTop / 2, 0.05] }, 0); b.box('wood', w + 0.08, 0.5, d + 0.1, { p: [0, 0.25, 0.05 + d / 2] }, 0.015); b.box('wood', w + 0.14, 0.05, d + 0.16, { p: [0, 0.52, 0.07 + d / 2] }, 0.014);
    for (let i = 0; i < 4; i++) { b.box('top', w / 4 - 0.1, 0.32, 0.02, { p: [-w / 2 + (w / 4) * (i + 0.5), 0.26, 0.1 + d] }, 0.01); }
    for (let i = 0; i <= bays; i++) { const x = -w / 2 + bw * i; b.box('wood', 0.07, shelfTop - 0.5, d, { p: [x, 0.5 + (shelfTop - 0.5) / 2, 0.05 + d / 2] }, 0.01); b.add('wood', cyl(0.036, 0.036, shelfTop - 0.75, 12), { p: [x, 0.58 + (shelfTop - 0.75) / 2, 0.06 + d] }); b.add(night ? 'metal' : 'top', new THREE.SphereGeometry(0.05, 14, 10), { p: [x, shelfTop - 0.12, 0.07 + d] }); }
    b.box('wood', w + 0.12, 0.13, d + 0.08, { p: [0, shelfTop, 0.05 + d / 2] }, 0.02); b.box('wood', w + 0.24, 0.07, d + 0.18, { p: [0, shelfTop + 0.1, 0.05 + d / 2] }, 0.025); if (night) b.box('metal', w + 0.26, 0.018, 0.02, { p: [0, shelfTop + 0.1, 0.145 + d] }, 0.004);
    else { const s = new THREE.Shape(); s.moveTo(-0.8, 0); s.quadraticCurveTo(-0.3, 0.06, 0, 0.34); s.quadraticCurveTo(0.3, 0.06, 0.8, 0); s.closePath(); b.add('wood', slab(s, 0.05, 0.012), { p: [0, shelfTop + 0.13, d - 0.02] }); b.add('gold', new THREE.SphereGeometry(0.045, 14, 10), { p: [0, shelfTop + 0.24, d + 0.05] }); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < bays; i++) {
      const y = 0.545 + gap * j, x0 = -w / 2 + bw * i + 0.045, x1 = x0 + bw - 0.09; if (j) { b.box('wood', bw - 0.05, 0.028, d - 0.02, { p: [(x0 + x1) / 2, y - 0.014, 0.05 + d / 2] }, 0.004); if (night) b.box('metal', bw - 0.06, 0.012, 0.012, { p: [(x0 + x1) / 2, y - 0.012, 0.045 + d] }, 0); }
      if (k === DOCS) { docRows.push({ m: b.base.clone().multiply(new THREE.Matrix4().makeTranslation(x0, y, 0.385)), w: x1 - x0, h: gap - 0.06, d: 0.25, bay: i }); continue; } // kept for the documents
      let at = x0; const tall = gap - 0.06; let hue = Math.floor(rnd() * 6), left = 4 + rnd() * 9;
      while (at < x1 - 0.04) {
        if (left-- < 0) { hue = Math.floor(rnd() * 6); left = 5 + rnd() * 12; if (rnd() < 0.25) { const n = 2 + Math.floor(rnd() * 3), lw = 0.24; if (at + lw + 0.03 < x1) { for (let q = 0; q < n; q++) books.push({ m: b.base.clone().multiply(new THREE.Matrix4().compose(V(at + lw / 2, y + 0.022 + q * 0.045, 0.22), q0, V(lw - q * 0.02, 0.042, 0.2))), k, c: Math.floor(rnd() * 6), v: 0.6 + rnd() * 0.6 }); at += lw + 0.02; continue; } } }
        const t = 0.024 + rnd() * 0.03, h = Math.min(tall, 0.24 + rnd() * 0.11); const lean = left < 1 && rnd() < 0.4 ? 0.12 : 0; books.push({ m: b.base.clone().multiply(new THREE.Matrix4().compose(V(at + t / 2 + lean * h * 0.5, y + h / 2, 0.24 + rnd() * 0.03), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -lean)), V(t, h, 0.22))), k, c: rnd() < 0.8 ? hue : Math.floor(rnd() * 6), v: 0.6 + rnd() * 0.6, band: h }); at += t + 0.002 + lean * h;
      }
    }
  });
  const CASE = { [DOCS]: 'documents', [-3]: 'lore', [-4]: 'lore2' }; CASES.forEach((k) => kit.make(CASE[k], k === DOCS ? 'Documents bookcase' : k === -3 ? 'Lore bookcase' : 'Second lore bookcase', { face: -k * STEP, back: true }, () => bookcase(k)));
  const shelf = createShelf({ rows: docRows, style: 'tower' }); kit.on('documents', () => group.add(shelf.group)); kit.all.get('documents').shelf = shelf;
  const signs = [[DOCS, 'documents', 'Documents'], [-3, 'lore', 'Lore Library'], [-4, 'lore', 'Lore Library']].map(([k, id, word]) => kit.on(CASE[k], () => { const s = sheet(0.74, 0.19, 740), m = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.19), std({ map: s.tex, roughness: 0.45 })); m.position.copy(spot(k, 0, shelfTop, 0.475)); m.rotation.y = -k * STEP; group.add(m); on(wallAt(k), () => b.box('metal', 0.78, 0.23, 0.03, { p: [0, shelfTop, 0.455] }, 0.008)); return { ...s, id, word }; }));
  const box1 = new THREE.BoxGeometry(1, 1, 1), bindings = std({ roughness: 0.55 }), loreBooks = [-3, -4].map((k) => {
    const mine = books.filter((x) => x.k === k), mesh = new THREE.InstancedMesh(box1, bindings, mine.length), upright = mine.filter((x) => x.band), ties = new THREE.InstancedMesh(box1, mats.metal, upright.length * 2); // gilt bands on the spines
    mine.forEach((x, i) => { mesh.setMatrixAt(i, x.m); x.at = [mesh, i]; }); mesh.castShadow = mesh.receiveShadow = true;
    upright.forEach((x, i) => [-0.3, 0.32].forEach((y, j) => ties.setMatrixAt(i * 2 + j, x.m.clone().multiply(new THREE.Matrix4().compose(V(0, y, 0.5), q0, V(1.02, 0.03, 0.03)))))); kit.on(CASE[k], () => group.add(mesh, ties)); return mesh;
  });

  // ── seats under the windows ──
  const nails = (x0, x1, y, z) => { for (let x = x0; x <= x1; x += 0.07) b.add('metal', new THREE.SphereGeometry(0.011, 6, 5), { p: [x, y, z] }); };
  const cushion = (x, y, z, s, t, lean = -0.3) => b.box('pillow', s, s * 0.92, 0.15, { p: [x, y, z], r: [lean, t, t * 0.5] }, 0.07);
  if (night) { // one long velvet sofa, curving round
    const A0 = Math.PI / 2 - STEP * 1.55, A1 = Math.PI / 2 + STEP * 2.45, sector = (r0, r1, h, y, mat, bevel, a0 = A0, a1 = A1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1 - bevel, a0, a1, false); s.absarc(0, 0, r0 + bevel, a1, a0, true); s.closePath(); b.add(mat, new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 60 }), { p: [0, y + bevel, 0], r: [-Math.PI / 2, 0, 0] }); };
    const S = R - 0.42, parts = 4, edge = (i) => A0 + ((A1 - A0) * i) / parts; for (let i = 0; i < parts; i++) kit.make(`sofa${i + 1}`, 'Length of the curved sofa', { face: -(1.05 - i) * STEP }, () => {
      const g = [edge(i), edge(i + 1)]; sector(S - 1.05, S, 0.3, 0.06, 'seat', 0.03, ...g); sector(S - 1.07, S - 0.2, 0.17, 0.34, 'seat', 0.06, g[0] + 0.012, g[1] - 0.012); sector(S - 0.26, S + 0.02, 0.52, 0.4, 'seat', 0.1, g[0] + (i ? 0.004 : 0), g[1] - (i < parts - 1 ? 0.004 : 0)); sector(S - 1.062, S - 1.045, 0.025, 0.09, 'metal', 0.002, ...g); sector(S - 1.062, S - 1.045, 0.025, 0.31, 'metal', 0.002, ...g);
      for (const a of [i === 0 ? A0 : null, i === parts - 1 ? A1 : null]) { if (a === null) continue; const r = S - 0.52; b.box('seat', 0.2, 0.56, 1.0, { p: [Math.cos(a) * r, 0.36, -Math.sin(a) * r], r: [0, a + Math.PI / 2, 0] }, 0.08); b.add('seat', cyl(0.13, 0.13, 1.0, 20), { p: [Math.cos(a) * r, 0.64, -Math.sin(a) * r], r: [Math.PI / 2, 0, -(a + Math.PI / 2)] }); }
      [-2.1, -1.75, -1.2, 0.05, 0.4, 1.2].forEach((k, j) => { if (Math.floor(1.55 - k) === i) on(wallAt(k), () => cushion(0, 0.72, 0.83, 0.44 + (j % 3) * 0.05, (j % 2 ? 1 : -1) * 0.18)); });
    });
  } else for (const k of FRONT) kit.make(`settee${k + 3}`, 'Window settee', { face: -k * STEP, back: true }, () => on(wallAt(k), () => { // a buttoned settee in each bay
    const w = Math.min(1.75, F - 0.85), z = 0.78; b.box('seat', w, 0.26, 0.72, { p: [0, 0.27, z] }, 0.05); for (const s of [-1, 1]) b.box('seat', w / 2 - 0.13, 0.14, 0.62, { p: [s * (w / 4 - 0.03), 0.44, z + 0.04] }, 0.055); b.box('seat', w, 0.46, 0.17, { p: [0, 0.63, z - 0.33], r: [-0.1, 0, 0] }, 0.07); b.add('seat', cyl(0.095, 0.095, w, 20), { p: [0, 0.84, z - 0.38], r: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) { b.box('seat', 0.15, 0.36, 0.72, { p: [s * (w / 2 - 0.05), 0.48, z] }, 0.06); b.add('seat', cyl(0.095, 0.095, 0.74, 20), { p: [s * (w / 2 - 0.03), 0.65, z], r: [Math.PI / 2, 0, 0] }); for (const f of [-1, 1]) b.add('wood', lathe([[0.001, 0], [0.03, 0], [0.024, 0.05], [0.045, 0.1], [0.04, 0.15]], 12), { p: [s * (w / 2 - 0.12), 0, z + f * 0.28] }); }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) b.add('metal', new THREE.SphereGeometry(0.014, 8, 6), { p: [-w / 2 + 0.2 + ((w - 0.4) * (i + (j ? 0.5 : 0))) / 6.5, 0.58 + j * 0.13, z - 0.235 - j * 0.012] }); nails(-w / 2 + 0.05, w / 2 - 0.05, 0.17, z + 0.362); cushion((k % 2 ? -1 : 1) * (w / 2 - 0.35), 0.66, z - 0.12, 0.38, k % 2 ? 0.2 : -0.2);
  }));

  // ── the round table and its chairs ──
  const T = 0.79, TR = 0.98, TZ = -0.25, table = (x, z) => [x, T, TZ + z];
  kit.start('table', 'Round table'); kit.block(0, TZ, TR + 0.42); b.add('top', lathe([[0.001, T], [TR - 0.05, T], [TR, T - 0.02], [TR, T - 0.05], [TR - 0.04, T - 0.08], [TR - 0.12, T - 0.09], [0.001, T - 0.09]].reverse(), 72), { p: [0, 0, TZ] }); b.add('wood', lathe([[0.001, 0.08], [0.3, 0.08], [0.32, 0.13], [0.2, 0.2], [0.13, 0.28], [0.17, 0.4], [0.2, 0.5], [0.12, 0.6], [0.24, 0.7]], 32), { p: [0, 0, TZ] });
  for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2) + Math.PI / 4; b.box('wood', 0.5, 0.11, 0.12, { p: [Math.cos(a) * 0.38, 0.09, TZ + Math.sin(a) * 0.38], r: [0, -a, -0.08] }, 0.035); b.add('wood', new THREE.SphereGeometry(0.075, 14, 10), { p: [Math.cos(a) * 0.62, 0.065, TZ + Math.sin(a) * 0.62] }); }
  b.add('metal', new THREE.TorusGeometry(TR - 0.1, 0.006, 6, 80), { p: [0, T + 0.001, TZ], r: [Math.PI / 2, 0, 0] }); kit.end();
  const chair = (n, a, r) => kit.make(`chair${n}`, 'Carved chair', { face: a + Math.PI }, () => { const x = Math.sin(a) * r, z = TZ + Math.cos(a) * r; on(new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(x, 0, z), () => { // facing the table
    b.box('seat', 0.52, 0.1, 0.5, { p: [0, 0.48, 0] }, 0.045); b.box('wood', 0.56, 0.07, 0.54, { p: [0, 0.41, 0] }, 0.02); for (const s of [-1, 1]) { b.add('wood', lathe([[0.001, 0], [0.028, 0], [0.02, 0.06], [0.036, 0.13], [0.024, 0.3], [0.034, 0.4]], 14), { p: [s * 0.24, 0, 0.22] }); b.box('wood', 0.055, 1.24, 0.06, { p: [s * 0.27, 0.62, -0.25], r: [-0.05, 0, 0] }, 0.018); b.box('wood', 0.055, 0.05, 0.46, { p: [s * 0.28, 0.7, 0] }, 0.02); b.add('wood', cyl(0.022, 0.026, 0.24, 12), { p: [s * 0.28, 0.57, 0.18] }); b.add('metal', new THREE.SphereGeometry(0.036, 14, 10), { p: [s * 0.27, 1.27, -0.285] }); }
    const s = arch(new THREE.Shape(), 0.24, 0.58, 1.08, 0.36), f = arch(new THREE.Shape(), 0.24, 0.55, 1.08, 0.36, -0.05); b.add('wood', slab(f, 0.05, 0.01), { p: [0, 0.03, -0.32], r: [-0.05, 0, 0] }); b.add('seat', slab(s, 0.05, 0.025), { p: [0, 0.02, -0.285], r: [-0.05, 0, 0] }); nails(-0.2, 0.2, 0.41, 0.275);
  }); });
  chair(1, Math.PI * 0.78, TR + 0.5); chair(2, -Math.PI * 0.76, TR + 0.52); chair(3, Math.PI * 0.42, TR + 0.62);
  // the tome on its stand
  kit.start('tome', 'Great tome'); const BX = 0, BZ = 0.36, LEAN = 0.42; on(new THREE.Matrix4().makeRotationX(LEAN).setPosition(BX, T + 0.12, TZ + BZ), () => {
    b.box('wood', 0.78, 0.025, 0.5, { p: [0, -0.03, 0] }, 0.008); b.box('wood', 0.78, 0.05, 0.03, { p: [0, 0, 0.25] }, 0.01); b.box('leather', 0.76, 0.016, 0.5, { p: [0, -0.008, -0.005] }, 0.006); for (const s of [-1, 1]) { b.box('page', 0.34, 0.034, 0.44, { p: [s * 0.175, 0.014, -0.005] }, 0.008); for (const f of [-1, 1]) b.box('metal', 0.05, 0.02, 0.05, { p: [s * 0.36, -0.006, f * 0.225] }, 0.005); } });
  b.box('wood', 0.5, 0.16, 0.05, { p: [BX, T + 0.09, TZ + BZ - 0.16] }, 0.01); b.box('fabric', 0.026, 0.006, 0.3, { p: [0.06, T + 0.05, TZ + BZ + 0.36], r: [0.35, 0.05, 0] }, 0);
  const tome = sheet(0.68, 0.44, 1400), tomeFace = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.44, 24, 1), std({ map: tome.tex, color: '#d6d6d6', roughness: 0.95 })); { const p = tomeFace.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.034 + 0.02 * Math.sin(Math.min(1, Math.abs(p.getX(i)) / 0.3) * Math.PI * 0.9)); tomeFace.geometry.computeVertexNormals(); } tomeFace.rotation.x = LEAN - Math.PI / 2; tomeFace.position.set(BX, T + 0.12, TZ + BZ); tomeFace.receiveShadow = true; group.add(tomeFace); kit.end();
  // scrolls, ink and quill
  kit.start('scroll', 'Unrolled scroll', { face: -0.24 }); const SX = 0.6, SZ = 0.12, scroll = sheet(0.32, 0.42, 760), scrollFace = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), std({ map: scroll.tex, color: '#c9c9c9', roughness: 0.95 })); scrollFace.rotation.set(-Math.PI / 2, 0, -0.24); scrollFace.position.set(SX, T + 0.008, TZ + SZ); scrollFace.receiveShadow = true; group.add(scrollFace);
  on(new THREE.Matrix4().makeRotationY(-0.24).setPosition(SX, T, TZ + SZ), () => { b.box('page', 0.32, 0.004, 0.42, { p: [0, 0.004, 0] }, 0); for (const s of [-1, 1]) { b.add('page', cyl(0.022, 0.022, 0.33, 16), { p: [0, 0.022, s * 0.215], r: [0, 0, Math.PI / 2] }); for (const e of [-1, 1]) b.add('wood', cyl(0.012, 0.016, 0.05, 10), { p: [e * 0.185, 0.022, s * 0.215], r: [0, 0, Math.PI / 2] }); } });
  kit.start('rolls', 'Rolled scrolls'); [[0.42, -0.42, 0.5], [0.5, -0.36, 0.3], [0.45, -0.39, 0.42]].forEach(([x, z, t], i) => { b.add('page', cyl(0.028, 0.028, 0.34, 16), { p: [x, T + 0.028 + (i === 2 ? 0.045 : 0), TZ + z], r: [0, t, Math.PI / 2] }); b.add('leather', cyl(0.03, 0.03, 0.025, 16), { p: [x, T + 0.028 + (i === 2 ? 0.045 : 0), TZ + z], r: [0, t, Math.PI / 2] }); });
  kit.start('ink', 'Ink and quill'); b.add('dark', lathe([[0.001, 0], [0.04, 0], [0.045, 0.03], [0.022, 0.05], [0.026, 0.065]], 20), { p: table(0.36, -0.16) }); { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.05, 0.12, 0.015, 0.27); s.quadraticCurveTo(-0.03, 0.15, 0, 0); b.add('page', new THREE.ShapeGeometry(s), { p: table(0.365, -0.16).map((v, i) => (i === 1 ? v + 0.05 : v)), r: [0.1, 0.4, -0.35] }); b.add('page', new THREE.ShapeGeometry(s), { p: table(0.365, -0.16).map((v, i) => (i === 1 ? v + 0.05 : v)), r: [0.1, 0.4 + Math.PI, 0.35] }); }
  // crystal ball for the Librarian
  kit.start('orb', 'Crystal ball'); const OX = -0.56, OZ = 0.06; b.add('metal', lathe([[0.001, 0], [0.095, 0], [0.1, 0.02], [0.05, 0.05], [0.075, 0.085], [0.07, 0.09]], 32), { p: table(OX, OZ) }); for (let i = 0; i < 3; i++) { const a = i * 2.09; b.add('metal', new THREE.TorusGeometry(0.06, 0.008, 6, 14, 1.5), { p: [OX + Math.cos(a) * 0.06, T + 0.1, TZ + OZ + Math.sin(a) * 0.06], r: [0, -a, 0] }); }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 40, 28), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, tint: { value: new THREE.Color() } }, vertexShader: 'varying vec3 n, v, p; void main(){ p=position; vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }', fragmentShader: `varying vec3 n, v, p; uniform float t; uniform vec3 tint;
      void main(){ vec3 N=normalize(n), E=normalize(v); float f=pow(clamp(1.-dot(N,E),0.,1.),2.2); vec3 q=p*22.; float s=0.; for(int i=0;i<4;i++){ q=q.yzx*1.35+sin(q.zxy+t*.35+float(i)); s+=abs(sin(q.x)*cos(q.y)); } s*=.25; float h=pow(max(dot(reflect(-E,N),normalize(vec3(-.4,.8,.5))),0.),60.);
        gl_FragColor=vec4(tint*(.35+s*1.5)+vec3(.85,.92,1.)*(f*.75+h*1.6), .8+f*.2);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); orb.position.set(OX, T + 0.195, TZ + OZ); group.add(orb); kit.end();
  // candles
  const flames = [], candle = (x, y, z, h = 0.12) => { b.add('wax', cyl(0.014, 0.017, h, 12), { p: [x, y + h / 2, z] }); b.add('flame', new THREE.SphereGeometry(0.012, 10, 8), { p: [x, y + h + 0.026, z], s: [0.8, 2.1, 0.8] }); flames.push([x, y + h + 0.03, z]); };
  kit.make('candles', 'Three-armed candlestick', {}, () => { const [x, y, z] = table(-0.42, -0.38); b.add('metal', lathe([[0.001, 0], [0.075, 0], [0.08, 0.015], [0.02, 0.03], [0.026, 0.09], [0.016, 0.2], [0.03, 0.24]], 24), { p: [x, y, z] }); for (const s of [-1, 0, 1]) { b.add('metal', cyl(0.028, 0.012, 0.02, 14), { p: [x + s * 0.11, y + 0.25 + (s ? 0 : 0.05), z] }); if (s) b.add('metal', new THREE.TorusGeometry(0.055, 0.008, 6, 16, Math.PI), { p: [x + s * 0.055, y + 0.23, z], r: [Math.PI, 0, 0] }); candle(x + s * 0.11, y + 0.26 + (s ? 0 : 0.05), z); } });
  const sconce = (k) => kit.make(`sconce${k}`, 'Wall candles', { put: 'wall', face: -k * STEP }, () => { const m = new THREE.Matrix4().makeRotationY(-k * STEP).setPosition(...[ring(k, CR - (night ? 0.38 : 0.24))].map(([x, z]) => [x, 2.05, z])[0]), at = (x, y, z) => V(x, y, z).applyMatrix4(m).toArray(); on(m, () => { b.box('metal', 0.1, 0.24, 0.025, { p: [0, 0, 0] }, 0.012); b.add('metal', new THREE.TorusGeometry(0.09, 0.01, 6, 20, Math.PI), { p: [0, 0.0, 0.09], r: [Math.PI, Math.PI / 2, 0] }); }); for (const s of [-1, 0, 1]) { const [x, y, z] = at(s * 0.1, 0.05 + (s ? 0 : 0.05), 0.17); b.add('metal', cyl(0.03, 0.014, 0.022, 14), { p: [x, y - 0.01, z] }); candle(x, y, z, 0.13); } on(m, () => b.box('metal', 0.22, 0.014, 0.014, { p: [0, 0.03, 0.17] }, 0)); });
  [-4.5, -3.5, -2.5, 2.5, 3.5, 4.5].filter((k) => night || Math.abs(k) > 3).forEach(sconce);
  kit.make('candelabra', 'Iron candelabra', {}, () => { const [x, z] = ring(-4.55, R - 1.35); b.add('iron', lathe([[0.001, 0], [0.2, 0], [0.21, 0.03], [0.05, 0.07], [0.03, 0.2], [0.045, 0.3], [0.022, 0.4], [0.022, 1.25], [0.05, 1.3]], 20), { p: [x, 0, z] }); b.add('iron', new THREE.TorusGeometry(0.24, 0.014, 8, 36), { p: [x, 1.36, z], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI * 2, r = i < 6 ? 0.24 : 0, y = i < 6 ? 1.37 : 1.5; b.add('iron', cyl(0.032, 0.014, 0.025, 12), { p: [x + Math.cos(a) * r, y, z + Math.sin(a) * r] }); candle(x + Math.cos(a) * r, y + 0.01, z + Math.sin(a) * r, 0.1 + (i % 3) * 0.05); } b.add('iron', cyl(0.012, 0.012, 0.2, 8), { p: [x, 1.4, z] }); for (let i = 0; i < 3; i++) b.box('iron', 0.48, 0.012, 0.012, { p: [x, 1.36, z], r: [0, i * 1.05, 0] }, 0); });

  // statues in robes, one either side
  const statue = (k, s) => kit.make(`statue${s > 0 ? 1 : 2}`, 'Robed statue', { face: -k * STEP }, () => { const [x, z] = ring(k, R - 1.15); on(new THREE.Matrix4().makeRotationY(-k * STEP).setPosition(x, 0, z), () => {
    b.box('carve', 0.62, 0.12, 0.62, { p: [0, 0.06, 0] }, 0.02); b.box('carve', 0.48, 0.62, 0.48, { p: [0, 0.43, 0] }, 0.015); b.box('carve', 0.58, 0.08, 0.58, { p: [0, 0.77, 0] }, 0.025);
    const g = lathe([[0.001, 0], [0.24, 0], [0.225, 0.15], [0.19, 0.42], [0.165, 0.66], [0.15, 0.78], [0.19, 0.95], [0.2, 1.05], [0.14, 1.14], [0.06, 1.18], [0.055, 1.24], [0.001, 1.26]], 72), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), fold = 1 + (1 - Math.min(1, y / 1.02)) * (0.09 * Math.sin(a * 11 + y * 2.2 * s) + 0.05 * Math.sin(a * 5 - y * 4)); p.setXYZ(i, p.getX(i) * fold * 1.06, y, p.getZ(i) * fold * 0.82); } g.computeVertexNormals(); b.add('marble', g, { p: [0, 0.81, 0] });
    b.add('marble', new THREE.SphereGeometry(0.1, 28, 20), { p: [0, 2.13, 0.02], s: [0.84, 1.14, 0.95], r: [0.15, 0, 0] }); b.add('marble', new THREE.SphereGeometry(0.128, 28, 20, 0, Math.PI * 2, 0, 2.0), { p: [0, 2.13, -0.022], s: [0.95, 1.14, 1], r: [-0.55, 0, 0] }); // face within a hood
    for (const e of [-1, 1]) { b.add('marble', new THREE.CapsuleGeometry(0.055, 0.3, 6, 14), { p: [e * 0.185, 1.7, 0.03], r: [-0.25, 0, e * 0.12] }); b.add('marble', new THREE.CapsuleGeometry(0.045, 0.2, 6, 14), { p: [e * 0.1, 1.55, 0.15], r: [Math.PI / 2 - 0.4, 0, -e * 0.95] }); }
    if (s > 0) { b.box('marble', 0.24, 0.17, 0.03, { p: [0, 1.6, 0.235], r: [-0.6, 0, 0] }, 0.008); } else b.add('metal', new THREE.SphereGeometry(0.075, 24, 16), { p: [0, 1.63, 0.235] });
  }); });
  statue(-2.5, 1); statue(2.5, -1);

  // carpet
  kit.start('rug', 'Round carpet', { put: 'flat' }); const rugR = night ? R - 1.75 : Math.min(2.75, R * 0.5), rug = new THREE.Mesh(new THREE.CircleGeometry(rugR, 80), std({ map: carpet.tex, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.014, night ? 0.25 : TZ); rug.receiveShadow = true; group.add(rug); b.add('fabric', new THREE.TorusGeometry(rugR, 0.012, 6, 100), { p: [0, 0.008, rug.position.z], r: [Math.PI / 2, 0, 0] });

  // the planet, in an armillary sphere, and a telescope across from it
  const [GX, GZ] = ring(-1.45, R - 2.35); kit.start('globe', 'Globe in rings'); kit.block(GX, GZ, 0.7); b.add('wood', lathe([[0.001, 0], [0.27, 0], [0.28, 0.04], [0.1, 0.1], [0.05, 0.2], [0.09, 0.32], [0.045, 0.45], [0.05, 0.56], [0.09, 0.6]], 28), { p: [GX, 0, GZ] }); for (const [r, rx, ry] of [[0.47, Math.PI / 2, 0], [0.45, 0, 0.5], [0.43, 0.42, 2.0]]) b.add('metal', new THREE.TorusGeometry(r, 0.013, 8, 72), { p: [GX, 1.1, GZ], r: [rx, ry, 0] }); b.add('metal', cyl(0.01, 0.01, 1.0, 8), { p: [GX, 1.1, GZ], r: [0, 0, 0.4] });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.33, 48, 32), std({ color: '#6f94ad', roughness: 0.5 })); globe.position.set(GX, 1.1, GZ); globe.rotation.z = 0.4; globe.castShadow = true; group.add(globe); kit.end();
  const [QX, QZ] = ring(1.5, R - 2.3); kit.start('scope', 'Brass telescope', { face: -0.55 }); kit.block(QX, QZ, 0.5); on(new THREE.Matrix4().makeRotationY(-0.55).setPosition(QX, 0, QZ), () => { for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; b.add('wood', cyl(0.018, 0.024, 1.22, 10), { p: [Math.cos(a) * 0.2, 0.58, Math.sin(a) * 0.2], r: [Math.sin(a) * -0.33, 0, Math.cos(a) * 0.33] }); } b.add('metal', cyl(0.04, 0.05, 0.12, 16), { p: [0, 1.18, 0] }); const m = b.base.clone(); b.base.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.5).setPosition(0, 1.3, 0)); b.add('metal', cyl(0.058, 0.05, 0.62, 24), { p: [0, 0.2, 0] }); b.add('leather', cyl(0.045, 0.043, 0.4, 24), { p: [0, -0.28, 0] }); b.add('metal', cyl(0.028, 0.034, 0.16, 20), { p: [0, -0.55, 0] }); b.add('metal', cyl(0.07, 0.066, 0.05, 24), { p: [0, 0.52, 0] }); b.base.copy(m); }); kit.end();

  // ── hung on the walls ──
  const pic = (k, x, y, w, h, frame, px, z = 0.09) => { const s = sheet(w, h, px), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: s.tex, color: frame ? '#fff' : '#9a9a9a', roughness: 0.85, transparent: frame === 'none' })); m.position.copy(spot(k, x, y, z)); m.rotation.y = -k * STEP; m.receiveShadow = true; group.add(m); s.mesh = m; if (frame && frame !== 'none') on(wallAt(k), () => { for (const e of [-1, 1]) { b.box(frame, w + 0.16, 0.08, 0.07, { p: [x, y + e * (h / 2 + 0.035), z - 0.015] }, 0.018); b.box(frame, 0.08, h + 0.16, 0.07, { p: [x + e * (w / 2 + 0.035), y, z - 0.015] }, 0.018); } b.box(frame, w, h, 0.03, { p: [x, y, z - 0.03] }, 0); }); return s; };
  kit.start('board', 'Notice board', { put: 'wall', face: -4 * STEP }); const boardW = Math.min(1.9, F - 0.75), board = pic(4, 0, 1.72, boardW, boardW * 0.6, 'wood', 1100);
  on(wallAt(4), () => { const bh = boardW * 0.3; for (const e of [-1, 1]) { b.box('wood', boardW / 2 + 0.24, 0.045, 0.24, { p: [e * (boardW / 4 + 0.05), 1.72 + bh + 0.2, 0.12], r: [0, 0, -e * 0.16] }, 0.01); for (const v of [-1, 1]) { const x = e * (boardW / 2 + 0.035), y = 1.72 + v * (bh + 0.035); b.box('iron', 0.2, 0.09, 0.03, { p: [x - e * 0.06, y, 0.12] }, 0.008); b.box('iron', 0.09, 0.2, 0.03, { p: [x, y - v * 0.06, 0.12] }, 0.008); for (const [p, q] of [[0, 0], [-0.12, 0], [0, -0.12]]) b.add('iron', new THREE.SphereGeometry(0.017, 10, 8), { p: [x + e * p, y + v * q, 0.137] }); } } b.box('wood', 0.1, 0.1, 0.26, { p: [0, 1.72 + bh + 0.285, 0.12], r: [0, 0, Math.PI / 4] }, 0.01); });
  kit.start('bench', 'Bench with books', { face: -4 * STEP, back: true }); on(wallAt(4), () => { b.box('wood', boardW, 0.07, 0.42, { p: [0, 0.46, 0.34] }, 0.02); for (const s of [-1, 1]) b.box('wood', 0.09, 0.43, 0.36, { p: [s * (boardW / 2 - 0.2), 0.215, 0.34] }, 0.02); for (let i = 0; i < 3; i++) b.box(['leather', 'fabric', 'seat'][i], 0.32 - i * 0.03, 0.06, 0.24, { p: [-0.35, 0.53 + i * 0.06, 0.34], r: [0, i * 0.2 - 0.1, 0] }, 0.008); });
  kit.start('banner', 'Hanging banner', { put: 'wall', face: 5 * STEP }); const TX = 0.42, tapestry = pic(-5, TX, 1.95, 1.1, 1.62, null, 900, 0.07); on(wallAt(-5), () => { b.add('metal', cyl(0.02, 0.02, 1.34, 12), { p: [TX, 2.79, 0.09], r: [0, 0, Math.PI / 2] }); for (const s of [-1, 1]) { b.add('metal', new THREE.SphereGeometry(0.042, 14, 10), { p: [TX + s * 0.69, 2.79, 0.09] }); b.box('banner', 0.05, 1.66, 0.012, { p: [TX + s * 0.565, 1.95, 0.066] }, 0); } b.box('banner', 1.18, 0.06, 0.012, { p: [TX, 1.12, 0.066] }, 0); for (let i = 0; i < 20; i++) b.box('metal', 0.012, 0.11, 0.012, { p: [TX - 0.57 + i * 0.06, 1.04, 0.066] }, 0); });
  kit.start('shields', 'Three shields', { put: 'wall', face: 5 * STEP }); const WX = -0.78, shields = [[0, 2.35], [-0.2, 1.72], [0.2, 1.72]].map(([x, y]) => pic(-5, WX + x, y, 0.36, 0.45, 'none', 512, 0.1));
  kit.start('clock', 'Sky clock', { put: 'wall', face: -5 * STEP }); const clock = sheet(1.24, 1.24, 1024), dial = new THREE.Mesh(new THREE.CircleGeometry(0.62, 72), std({ map: clock.tex, roughness: 0.45, metalness: 0.2 })); dial.position.copy(spot(5, 0, 2.12, 0.12)); dial.rotation.y = -5 * STEP; group.add(dial);
  on(wallAt(5), () => { b.add('metal', new THREE.TorusGeometry(0.64, 0.045, 12, 80), { p: [0, 2.12, 0.1] }); b.add('carve', cyl(0.76, 0.8, 0.09, 64), { p: [0, 2.12, 0.05], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.add('metal', new THREE.SphereGeometry(0.022, 10, 8), { p: [Math.cos(a) * 0.72, 2.12 + Math.sin(a) * 0.72, 0.1] }); } });
  const hands = new THREE.Group(); hands.position.copy(spot(5, 0, 2.12, 0.14)); hands.rotation.y = -5 * STEP; group.add(hands); const hand = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, -0.07); s.lineTo(w, -0.07); s.lineTo(w * 0.5, h * 0.7); s.lineTo(w * 1.7, h * 0.76); s.lineTo(0, h); s.lineTo(-w * 1.7, h * 0.76); s.lineTo(-w * 0.5, h * 0.7); s.closePath(); const m = new THREE.Mesh(slab(s, 0.006), mats.gold); hands.add(m); return m; }, hour = hand(0.018, 0.33), minute = hand(0.012, 0.52);
  const tell = () => { const t = new Date(), mi = t.getMinutes() + t.getSeconds() / 60; hour.rotation.z = -((t.getHours() % 12) + mi / 60) * (Math.PI / 6); minute.rotation.z = -mi * (Math.PI / 30); }; tell();
  // treasure chest beneath the clock
  kit.start('chest', 'Treasure chest', { face: -5 * STEP, back: true }); on(wallAt(5), () => { const z = 0.42; b.box('wood', 1.05, 0.44, 0.5, { p: [0, 0.23, z] }, 0.015); for (const x of [-0.42, 0, 0.42]) b.box('metal', 0.06, 0.45, 0.52, { p: [x, 0.23, z] }, 0.008); const lid = new THREE.CylinderGeometry(0.25, 0.25, 1.05, 24, 1, false, 0, Math.PI); b.add('wood', lid, { p: [0, 0.6, z - 0.25], r: [-0.55, 0, Math.PI / 2] }); b.box('metal', 0.12, 0.14, 0.02, { p: [0, 0.34, z + 0.26] }, 0.006); b.box('gold', 0.96, 0.05, 0.42, { p: [0, 0.45, z] }, 0.01); for (let i = 0; i < 130; i++) { const x = (rnd() - 0.5) * 0.92, q = (rnd() - 0.5) * 0.4; b.add('gold', cyl(0.024, 0.024, 0.006, 12), { p: [x, 0.475 + rnd() * 0.09 * (1 - Math.abs(x)), z + q], r: [rnd() * 1.1, rnd() * 3, rnd() * 1.1] }); } });
  kit.start('plate', 'Name plate', { put: 'wall', face: -Math.PI / 2 }); const plate = (() => { const s = sheet(0.5, 0.26, 760), m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.26), std({ map: s.tex, roughness: 0.5 })); m.position.set(1.34, 1.55, PZ + 0.75); m.rotation.y = -Math.PI / 2; group.add(m); return s; })(); kit.end();

  // light falling in through the windows
  const beams = [], beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color() }, power: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 tint; uniform float power; void main(){ float e=smoothstep(0.,.35,u.x)*smoothstep(1.,.65,u.x); gl_FragColor=vec4(tint, e*pow(clamp(1.-u.y,0.,1.),1.6)*smoothstep(0.,.06,u.y)*power); }' });
  for (const k of night ? [-1, 0, 1] : [-1, 0, 1, 2, -2]) { const [a, sill, spring] = holesOf(k).at(-1); for (const y of [sill + 0.35, (sill + spring) / 2 + 0.2, spring + 0.25]) { const A = spot(k, -a, y, 0), B2 = spot(k, a, y, 0), d = V(-0.12, -0.42, 0.9).transformDirection(wallAt(k)).multiplyScalar(4.6) /* into the room from its own window */, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A.toArray(), ...B2.toArray(), ...B2.clone().add(d).toArray(), ...A.clone().add(d).toArray()], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, beamMat); m.renderOrder = 4; beams.push(m); group.add(m); } }

  // ── put it together ──
  const built = b.build(mats, TILE, kit); built.userData.meshes.forEach((o) => { if (!['glass', 'flame', 'lead'].includes(o.name)) { o.castShadow = o.name !== 'floor'; o.receiveShadow = true; } }); group.add(built);

  // ── lamps ──
  const lamp = (x, y, z, k, reach, cool = 0) => { const l = new THREE.PointLight('#fff', 1, reach, 1.7); l.position.set(x, y, z); l.userData = { k, cool }; group.add(l); return l; };
  const near = (k, r, y, p, reach) => { const [x, z] = ring(k, r); return lamp(x, y, z, p, reach); };
  const of = (id, f) => kit.on(id, f), lamps = [of('sconce-3.5', () => near(-3.5, R - 1.0, 2.4, 9, 6.5)), of('sconce3.5', () => near(3.5, R - 1.0, 2.4, 9, 6.5)), of('candelabra', () => near(-4.6, R - 1.2, 1.9, 6, 5)), of('sconce4.5', () => near(4.7, R - 1.0, 2.4, 7, 5.5)), of('candles', () => lamp(-0.4, T + 0.62, TZ - 0.3, 1.8, 4)), bounced(group, night ? 11 : 17, { cool: 0.6 })];

  // ── what can be used ──
  const { stations, add } = createStations(group, kit);
  const onWall = (id, piece, k, x, y, w, h, wide, back = 2.0, z = 0.14, deep = 0.2) => { const s = spot(k, x, 0, back); add(id, { c: spot(k, x, y, z).toArray(), size: [w, h, deep], turn: -k * STEP, stand: [s.x, s.z], pane: wide && { p: spot(k, x, y, z + deep / 2).toArray(), r: [0, -k * STEP, 0], w: wide } }, piece); };
  add('home', { c: [BX, T + 0.16, TZ + BZ], size: [0.82, 0.24, 0.52], stand: [0, TZ + 1.75], pane: { p: [BX, T + 0.2, TZ + BZ + 0.02], r: [LEAN - Math.PI / 2, 0, 0], w: 0.72 } }, 'tome');
  add('librarian', { c: [OX, T + 0.18, TZ + OZ], size: [0.28, 0.32, 0.28], stand: [-0.7, TZ + 1.55] }, 'orb');
  onWall('lore', 'lore', -3, 0, 1.75, F - 0.4, shelfTop - 0.2, 2.05, 2.15, 0.3, 0.5); onWall('lore', 'lore2', -4, 0, 1.75, F - 0.4, shelfTop - 0.2, 2.05, 2.15, 0.3, 0.5);
  add('lore', { c: [SX, T + 0.03, TZ + SZ], size: [0.42, 0.1, 0.52], turn: -0.24, stand: [0.75, TZ + 1.6], pane: { p: [SX, T + 0.03, TZ + SZ], r: [-1.3, -0.24, 0], w: 0.62 } }, 'scroll');
  onWall('documents', 'documents', DOCS, 0, 1.6, F - 0.4, 2.9, 2.05, 2.0, 0.3, 0.5);
  onWall('boards', 'board', 4, 0, 1.72, boardW + 0.1, boardW * 0.6 + 0.1, boardW + 0.05); onWall('timeline', 'clock', 5, 0, 2.12, 1.4, 1.4, 1.5, 2.2); onWall('economy', 'chest', 5, 0, 0.5, 1.1, 0.75, 0.95, 1.95, 0.42, 0.6); onWall('taxonomy', 'banner', -5, TX, 1.95, 1.2, 1.7, 1.45, 2.1); onWall('careers', 'shields', -5, WX, 2.02, 0.85, 1.15, 0.95, 1.9);
  { const s = V(GX, 0, GZ).multiplyScalar(0.55); add('map', { c: [GX, 1.1, GZ], size: [0.95, 1.0, 0.95], stand: [s.x + 0.35, s.z + 0.75], pane: { p: V(GX, 1.12, GZ).add(V(0.3, 0, 0.35)).toArray(), r: [0, 0.6, 0], w: 0.98 } }, 'globe'); }
  add('room', { c: [1.33, 1.55, PZ + 0.75], size: [0.1, 0.34, 0.6], stand: [-0.3, PZ + 0.75] }, 'plate'); add('door', { c: [0, 1.2, DZ - 0.05], size: [1.3, 2.4, 0.16], stand: [0, R - 0.1] });

  let picture = null, pictured = '', content = {}, design = null, done = '', turn = 0, dead = false, clockT = 0;
  const redraw = () => { if (!design) return; drawTome(tome, kit.shows('tome', content.home), design); drawPapers(scroll, kit.shows('scroll', content.lore), design); drawNotices(board, kit.shows('board', content.boards), design); drawBanner(tapestry, content.taxonomy, design, picture); drawSkyClock(clock, design); shields.forEach((s, i) => drawShield(s, i, design)); signs.forEach((s) => drawSign(s, content[s.id]?.title || s.word, design)); shelf.set(content.documents?.docs || [], design); drawPlate(plate, content.room?.plate?.[0] || 'Tower', content.room?.plate?.[1] || '', design); };
  return kit.finish({
    group, stations, shadows: true, shine: night ? 0.34 : 0.26, floor: built.children.find((m) => m.name === 'floor'),
    home: { x: 0, z: R + 0.75, yaw: 0, pitch: 0.13 }, front: { x: 0, z: -(R - 2.0), yaw: 0, pitch: 0.06 },
    bounds: { x: R, z0: -R, z1: DZ - 0.42 }, spots: [[-1.35 - R * 0.2, -R + 1.9], [R * 0.62, R * 0.36], [-R * 0.6, R * 0.52]], dial: [-1.95, 1.55],
    blocks: kit.blocks,
    // round the tower, and through the arch into the entrance hall and back
    keep(me) { const hall = 0.95; if (me.z > R - 0.35) { me.x = Math.max(-hall, Math.min(hall, me.x)); return; } if (me.z > 0 && Math.abs(me.x) <= hall) return; const r = Math.hypot(me.x, me.z), max = R - (Math.abs(Math.atan2(me.x, -me.z)) < STEP * 2.6 ? 1.75 : 1.0); if (r > max) { me.x *= max / r; me.z *= max / r; } },
    targets: () => hitsOf(stations, content, { documents: [shelf.target] }),
    setContent(next) { content = next; redraw(); }, shelved: () => shelf.count(),
    async setPlanet(world, maps) { const mine = ++turn; try { const c = await bodyCanvas(world, maps); if (dead || mine !== turn) return; globe.material.map?.dispose(); globe.material.map = canvasTexture(c); globe.material.color.set('#fff'); globe.material.needsUpdate = true; } catch (err) { console.warn('globe not drawn', err); } },
    setDesign(d) {
      design = d; const C = (h) => new THREE.Color(h), warm = C(d.lights), k = Number(d.bright) || 1, mix = (a, c, t) => C(a).lerp(C(c), t);
      mats.wall.color.set(d.walls).multiplyScalar(1.12); mats.stone.color.copy(mats.wall.color); mats.carve.color.set(d.columns); mats.shaft.color.copy(night ? C(d.columns).multiplyScalar(1.25) : mix(d.columns, '#1c1a1a', 0.72)); mats.floor.color.set(d.floor).multiplyScalar(1.1); mats.wood.color.set(d.wood).multiplyScalar(1.15); mats.top.color.set(d.wood).multiplyScalar(1.6);
      mats.metal.color.set(d.metal); mats.seat.color.set(d.seats).multiplyScalar(1.15); mats.fabric.color.set(d.fabric).multiplyScalar(1.15); mats.banner.color.set(d.banner === 'tree' ? d.fabric : d.banner_one || d.fabric).multiplyScalar(0.85); tapestry.mesh.material.color.set(d.banner === 'tree' ? '#9a9a9a' : '#cfcfcf'); mats.pillow.color.copy(mix(d.fabric, d.paper, 0.3)); mats.page.color.set(d.paper).multiplyScalar(0.82); mats.leather.color.copy(mix(d.accent, '#2a150c', 0.45));
      mats.flame.color.copy(warm).lerp(C('#fff'), 0.35).multiplyScalar(3.2 * Math.min(1.2, k)); lamps.forEach((l) => { l.color.copy(warm).lerp(C(night ? '#a9c0ff' : '#fff'), l.userData.cool || 0.12); l.intensity = l.userData.k * k; });
      const sun = { dawn: ['#ffcf9c', 0.1], day: ['#f4f1e4', 0.075], sunset: ['#ffb070', 0.11], night: ['#8fa8ff', 0.035] }[d.time] || ['#f4f1e4', 0.06]; beamMat.uniforms.tint.value.set(sun[0]); beamMat.uniforms.power.value = sun[1]; orb.material.uniforms.tint.value.set(d.screens);
      const key = [d.dome, d.metal, d.columns, d.fabric, d.accent].join(); if (key !== done) { done = key; paintDome(sky.c, d, night, RISE / D); paintCrown(crown.c, d); paintFrieze(frieze.c, d); paintRug(carpet.c, d, night); [sky, crown, frieze, carpet].forEach((x) => repaint(x.tex)); }
      const pal = [d.wood, d.fabric, d.accent, d.paper, d.seats, '#6b5236'].map((c) => mix(c, '#2e241c', 0.3)), c = new THREE.Color(); books.forEach((x) => x.at[0].setColorAt(x.at[1], c.copy(pal[x.c]).multiplyScalar(x.v * (x.c === 3 ? 0.8 : 1.25)))); loreBooks.forEach((m) => { m.instanceColor.needsUpdate = true; });
      stations.forEach((s) => placesOf(s).forEach((q) => q.halo?.material.color.copy(warm))); redraw();
      const want = d.banner === 'own' ? d.banner_picture || '' : ''; if (want !== pictured) { pictured = want; picture = null; if (want) { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { if (dead || pictured !== want) return; picture = img; redraw(); }; img.onerror = () => console.warn('banner picture not loaded'); img.src = want; } else redraw(); }
    },
    setPolish(on2) { beams.forEach((m) => { m.visible = on2; }); },
    highlight(id, w, t, doc) { shelf.hover(doc); stations.forEach((s, k) => { s.halo.material.opacity = k === id && !doc ? (k === 'documents' ? 0.14 : 0.34) : 0; }); },
    update(dt, still) { tell(); shelf.update(dt, still); if (still) return; clockT += dt; orb.material.uniforms.t.value = clockT; const f = 1 + Math.sin(clockT * 9.1) * 0.025 + Math.sin(clockT * 5.3 + 1) * 0.035; lamps.slice(0, 5).forEach((l, i) => { l.intensity = l.userData.k * (Number(design?.bright) || 1) * (1 + (f - 1) * (i % 2 ? 1 : -1)); }); },
    dispose() { dead = true; shelf.dispose(); group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); o.isInstancedMesh && o.dispose(); }); [block, blockTile, flag, grain, cloth, sky.tex, crown.tex, frieze.tex, carpet.tex].forEach((t) => t.dispose()); Object.values(mats).forEach((m) => m.dispose()); },
  });
}