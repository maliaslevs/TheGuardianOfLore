import * as THREE from 'three';
import { bounced } from './softRoom';
import { Builder, seeded } from './builder';
import { createFurniture, createStations, hitsOf, placesOf } from './furniture';
import { adorned, bookSet, standing } from './bookArt';
import { createShelf } from './shelf';
import { bodyCanvas, canvasTexture } from './space';
import { drawClock, drawLaptop, drawName, drawPapers, drawPinboard, drawPlate, drawSign, drawPrint, marbleStone, patternedRug, sheet, weave, woodGrain } from './officeArt';
import { windowGlass } from '@/lib/grain/glass';

// A planet's office, built from code. Metres; the windows are towards −z.
//   study: walnut shelves, an arched window, leather and brass
//   penthouse: marble, velvet, windows from floor to ceiling
const H = 3.5, WALL = 0.22;
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o });
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);

export function createOffice({ look = 'study', width = 8, depth = 8 } = {}) {
  const lux = look === 'penthouse', hw = width / 2, hd = depth / 2, group = new THREE.Group(), b = new Builder(), kit = createFurniture(group, b), rnd = seeded(lux ? 31 : 19), L = -Math.PI / 2;
  const wood = lux ? marbleStone(4) : woodGrain(3), floorTex = lux ? marbleStone(9, true) : woodGrain(12, 7), cloth = weave(4), shag = weave(7, true);
  const mats = {
    wall: std({ map: weave(2), roughness: 0.92 }), trim: std({ roughness: 0.6 }), wood: std({ map: lux ? null : wood, roughness: 0.42 }), top: std({ map: wood, roughness: lux ? 0.12 : 0.35 }), floor: std({ map: floorTex, roughness: lux ? 0.12 : 0.38, metalness: lux ? 0.05 : 0 }),
    metal: std({ roughness: 0.26, metalness: 0.92 }), dark: std({ color: '#17161a', roughness: 0.42, metalness: 0.35 }), seat: std({ map: cloth, roughness: lux ? 0.55 : 0.48 }), fabric: std({ map: cloth, roughness: 0.95, side: THREE.DoubleSide }), pale: std({ map: cloth, color: '#efe8da', roughness: 0.95 }),
    sheer: std({ color: '#fff', transparent: true, opacity: 0.32, roughness: 1, side: THREE.DoubleSide, depthWrite: false }), glass: windowGlass(),
    led: new THREE.MeshBasicMaterial(), leaf: std({ color: '#4c7440', roughness: 0.75, side: THREE.DoubleSide }), pot: std({ roughness: 0.5 }), petal: std({ roughness: 0.8, side: THREE.DoubleSide }), page: std({ roughness: 0.9 }), gold: std({ color: '#e0b34c', roughness: 0.3, metalness: 0.9 }), leather: std({ roughness: 0.5 }),
  };
  const TILE = { wall: 1.6, floor: lux ? 1.5 : 1.6, wood: 1.3, top: 1.5, seat: 0.7, fabric: 0.7, pale: 0.7 };

  // ── shell ──
  b.box('floor', width + 0.5, 0.1, depth + 0.5, { p: [0, -0.05, 0] }, 0);
  b.box('wall', WALL, H, depth + 0.5, { p: [-hw - WALL / 2, H / 2, 0] }, 0); b.box('wall', WALL, H, depth + 0.5, { p: [hw + WALL / 2, H / 2, 0] }, 0);
  b.box('wall', width + 0.5, H, WALL, { p: [0, H / 2, hd + WALL / 2] }, 0); b.box('trim', width + 0.6, 0.12, depth + 0.6, { p: [0, H + 0.06, 0] }, 0);
  // lowered border with a light hidden along its edge
  const E = 0.62; for (const [w, d, x, z] of [[width, E, 0, -hd + E / 2], [width, E, 0, hd - E / 2], [E, depth - E * 2, -hw + E / 2, 0], [E, depth - E * 2, hw - E / 2, 0]]) b.box('trim', w, 0.1, d, { p: [x, H - 0.24, z] }, 0.01);
  const iw = width - E * 2, id = depth - E * 2; for (const s of [-1, 1]) { b.box('led', iw - 0.1, 0.02, 0.03, { p: [0, H - 0.16, s * (id / 2 + 0.06)] }, 0); b.box('led', 0.03, 0.02, id - 0.1, { p: [s * (iw / 2 + 0.06), H - 0.16, 0] }, 0); }
  for (const s of [-1, 1]) { b.box('trim', 0.03, 0.16, depth, { p: [s * (hw - 0.015), 0.08, 0] }, 0.008); }
  b.box('trim', width, 0.16, 0.03, { p: [0, 0.08, hd - 0.015] }, 0.008);

  // ── the window wall ──
  const hole = new THREE.Path(), ww = lux ? width - 0.7 : Math.min(4.2, width * 0.5), sill = lux ? 0.1 : 0.62, spring = lux ? 3.12 : 2.0, rise = lux ? 0 : 1.12;
  const outline = (P, g) => { const a = ww / 2 - g; P.moveTo(-a, sill + g); P.lineTo(a, sill + g); P.lineTo(a, spring - (rise ? 0 : g)); if (rise) P.absellipse(0, spring, a, rise - g, 0, Math.PI, false); else P.lineTo(-a, spring - g); P.lineTo(-a, sill + g); return P; };
  outline(hole, 0); const front = new THREE.Shape(); front.moveTo(-hw - 0.25, 0); front.lineTo(hw + 0.25, 0); front.lineTo(hw + 0.25, H); front.lineTo(-hw - 0.25, H); front.closePath(); front.holes.push(hole);
  b.add('wall', new THREE.ExtrudeGeometry(front, { depth: WALL, bevelEnabled: false, curveSegments: 32 }), { p: [0, 0, -hd - WALL] });
  const rim = outline(new THREE.Shape(), 0); rim.holes.push(outline(new THREE.Path(), 0.075)); const bar = lux ? 'metal' : 'dark';
  b.add(bar, new THREE.ExtrudeGeometry(rim, { depth: 0.12, bevelEnabled: false, curveSegments: 32 }), { p: [0, 0, -hd - 0.14] });
  const panes = lux ? Math.round(ww / 1.35) : 4, arch = (x) => (rise ? spring + rise * Math.sqrt(Math.max(0, 1 - (x / (ww / 2)) ** 2)) : spring);
  for (let i = 1; i < panes; i++) { const x = -ww / 2 + (ww * i) / panes, t = arch(x); b.box(bar, 0.045, t - sill, 0.06, { p: [x, (t + sill) / 2, -hd - 0.08] }, 0.006); }
  (lux ? [] : [1.32, spring]).forEach((y) => b.box(bar, ww, 0.045, 0.06, { p: [0, y, -hd - 0.08] }, 0.006));
  b.add('glass', new THREE.PlaneGeometry(ww, spring + rise - sill), { p: [0, (spring + rise + sill) / 2, -hd - 0.1] });
  b.box(lux ? 'top' : 'wood', ww + 0.3, 0.05, 0.3, { p: [0, sill - 0.02, -hd + 0.06] }, 0.012);
  const drape = (mat, x, w, z, deep, folds) => { const g = new THREE.PlaneGeometry(w, H - 0.3, folds * 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI * 2 * folds) * deep); g.computeVertexNormals(); b.add(mat, g, { p: [x, (H - 0.3) / 2 + 0.02, z] }); };
  for (const s of [-1, 1]) kit.make(`curtain${s < 0 ? 1 : 2}`, 'Curtain', { back: true }, () => { if (lux) { drape('fabric', s * (hw - 0.42), 0.8, -hd + 0.2, 0.06, 6); drape('sheer', s * (hw - 1.15), 0.95, -hd + 0.12, 0.035, 7); } else drape('fabric', s * (ww / 2 + 0.3), 0.55, -hd + 0.16, 0.05, 4); });

  // ── shelves along the left wall ──
  const S0 = -hd + 0.35, S1 = hd - 1.7, len = S1 - S0, bays = Math.max(3, Math.round(len / 1.15)), bw = len / bays, sx = -hw + 0.22, books = [], ORN = [], docRows = [], SPLIT = bays - (bays > 4 ? 2 : 1), ZS = S0 + bw * SPLIT; // the last bays are the documents' own
  const CASE = (i) => (i >= SPLIT ? 'documents' : 'lore'), wallCase = { face: Math.PI / 2, back: true }; kit.start('lore', 'Lore bookcase', wallCase).start('documents', 'Documents bookcase', wallCase).end();
  for (const [id, z0, z1] of [['lore', S0, ZS], ['documents', ZS, S1]]) kit.on(id, () => { const l = z1 - z0, z = (z0 + z1) / 2; b.box('wood', 0.03, H - 0.32, l, { p: [-hw + 0.02, (H - 0.32) / 2, z] }, 0); b.box('wood', 0.5, 0.72, l, { p: [-hw + 0.25, 0.36, z] }, 0.01); b.box('top', 0.56, 0.05, l + 0.02, { p: [-hw + 0.28, 0.745, z] }, 0.012); });
  const levels = [0.77, 1.27, 1.75, 2.22, 2.68];
  for (let i = 0; i <= bays; i++) kit.on(i > SPLIT ? 'documents' : 'lore', () => b.box('wood', 0.4, H - 1.05, 0.05, { p: [sx, 0.77 + (H - 1.05) / 2, S0 + bw * i] }, 0.008));
  for (let i = 0; i < bays; i++) kit.on(CASE(i), () => {
    const z = S0 + bw * (i + 0.5); b.box('trim', 0.012, 0.52, bw * 0.4, { p: [-hw + 0.505, 0.38, z - bw * 0.23] }, 0.004); b.box('trim', 0.012, 0.52, bw * 0.4, { p: [-hw + 0.505, 0.38, z + bw * 0.23] }, 0.004); for (const s of [-1, 1]) b.box('metal', 0.02, 0.12, 0.014, { p: [-hw + 0.52, 0.46, z + s * 0.035] }, 0.005);
    const art = lux && i === Math.floor(bays / 2);
    if (art) { b.box('top', 0.06, H - 1.1, bw - 0.06, { p: [-hw + 0.12, 0.77 + (H - 1.1) / 2, z] }, 0); return; }
    levels.forEach((y, l) => {
      if (l) { b.box('wood', 0.38, 0.03, bw - 0.05, { p: [sx, y - 0.0155, z] }, 0.002); b.box('wood', 0.018, 0.044, bw - 0.05, { p: [sx + 0.186, y - 0.02, z] }, 0.006); }
      const top = levels[l + 1] || H - 0.3; b.box('led', 0.014, 0.01, bw - 0.1, { p: [sx - 0.14, top - 0.042, z] }, 0);
      if (i >= SPLIT) { docRows.push({ m: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(sx + 0.15, y, z + bw / 2 - 0.045), w: bw - 0.09, h: top - y - 0.07, d: 0.23, bay: bays - i }); return; }
      const tall = top - y - 0.1; let at = z - bw / 2 + 0.05; const end = z + bw / 2 - 0.05, gap = lux ? 0.4 : 0.8;
      while (at < end - 0.03) {
        if (rnd() > gap || (lux && rnd() < 0.35)) { const w = 0.2 + rnd() * 0.14; if (at + w > end) break; ORN.push([at + w / 2, y, tall]); at += w; continue; }
        const run = 3 + Math.floor(rnd() * 8), hue = Math.floor(rnd() * 6); for (let k = 0; k < run && at < end - 0.05; k++) { const t = 0.022 + rnd() * 0.03, h = Math.min(tall, 0.2 + rnd() * 0.16); books.push({ x: sx + 0.02 + rnd() * 0.02, y: y + h / 2, z: at + t / 2, w: 0.16 + rnd() * 0.06, h, d: t, c: rnd() < 0.65 ? hue : Math.floor(rnd() * 6), v: 0.75 + rnd() * 0.5, tilt: k === run - 1 && rnd() < 0.4 ? 0.13 : 0 }); at += t + 0.002 + books.at(-1).tilt * h; }
        at += 0.03;
      }
    });
  });
  kit.start('documents'); b.box('wood', 0.46, H - 0.3, 0.13, { p: [-hw + 0.24, (H - 0.3) / 2, ZS] }, 0.01); for (const s of [-1, 1]) b.box('metal', 0.012, H - 0.42, 0.012, { p: [-hw + 0.474, (H - 0.3) / 2, ZS + s * 0.035] }, 0.003);
  const shelf = createShelf({ rows: docRows, style: 'office' }); group.add(shelf.group); kit.end(); kit.all.get('documents').shelf = shelf;
  const signs = [['documents', 'Documents', (ZS + S1) / 2], ['lore', 'Lore Library', S0 + bw * (lux ? Math.floor(bays / 2) / 2 : SPLIT / 2)]].map(([id, word, z]) => kit.on(id, () => { const s = sheet(0.56, 0.13, 740), m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.13), std({ map: s.tex, roughness: 0.45 })); m.position.set(sx + 0.226, 2.665, z); m.rotation.y = Math.PI / 2; group.add(m); b.box('metal', 0.03, 0.15, 0.58, { p: [sx + 0.208, 2.665, z] }, 0.006); return { ...s, id, word }; }));
  kit.start('lore'); ORN.forEach(([z, y, t], i) => {
    const x = sx + 0.03; if (t < 0.24) return;
    if (i % 5 === 0) b.add('metal', lathe([[0.001, 0], [0.05, 0], [0.055, 0.02], [0.03, 0.05], [0.07, 0.12], [0.06, 0.19], [0.025, 0.23], [0.035, 0.26]]), { p: [x, y, z] });
    else if (i % 5 === 1) { b.add('metal', cyl(0.045, 0.055, 0.03), { p: [x, y + 0.015, z] }); b.add('metal', new THREE.TorusGeometry(0.09, 0.006, 8, 36), { p: [x, y + 0.14, z], r: [0, 0.6, 0.3] }); b.add('gold', new THREE.SphereGeometry(0.066, 24, 16), { p: [x, y + 0.14, z] }); }
    else if (i % 5 === 2) { b.add('pot', cyl(0.055, 0.042, 0.09), { p: [x, y + 0.045, z] }); for (let k = 0; k < 16; k++) { const a = k * 2.4; b.add('leaf', new THREE.SphereGeometry(0.03, 6, 4), { p: [x + Math.cos(a) * 0.05, y + 0.1 + (k % 4) * 0.022, z + Math.sin(a) * 0.055], s: [1, 0.35, 0.8], r: [a, a, 0.4] }); } }
    else if (i % 5 === 3) for (let k = 0; k < 3; k++) b.box(['leather', 'fabric', 'page'][k], 0.19 - k * 0.02, 0.032, 0.15 - k * 0.01, { p: [x, y + 0.017 + k * 0.034, z], r: [0, k * 0.2 - 0.15, 0] }, 0.004);
    else { b.box('metal', 0.02, 0.2, 0.15, { p: [x, y + 0.105, z], r: [0, 0, 0.12] }, 0.006); b.box('page', 0.022, 0.16, 0.11, { p: [x + 0.004, y + 0.105, z], r: [0, 0, 0.12] }, 0.003); }
  });
  const loreSet = bookSet(adorned(books.map((k) => ({ ...k, m: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(k.x + k.w / 2, k.y - k.h / 2, k.z - k.d / 2 + (k.tilt ? k.d + k.h * k.tilt : k.d)).multiply(standing(0, 0, 0, k.d, k.h, k.w, -k.tilt)) }))), { style: 'cloth', skin: std({ roughness: 0.62, userData: { stuff: 'leather' } }) }); group.add(...loreSet.meshes);
  // ivy over the top shelf
  if (!lux) for (let v = 0; v < 5; v++) { let y = H - 0.36, z = S0 + bw * (0.2 + v * 0.42); const drop = 0.7 + rnd() * 1.1; while (y > H - 0.36 - drop) { b.add('leaf', new THREE.SphereGeometry(0.034, 6, 4), { p: [sx + 0.22 + rnd() * 0.05, y, z], s: [0.35, 1, 0.9], r: [rnd() * 6, rnd(), rnd() * 2] }); y -= 0.035; z += (rnd() - 0.45) * 0.045; } } kit.end();

  // ── the desk ──
  const DZ = -Math.min(1.5, hd - 2.4); kit.start('desk', 'Desk'); kit.block(0, DZ, lux ? 1.3 : 1.15);
  if (lux) {
    const curve = (r0, r1, h, a0 = 0.3) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, Math.PI - a0, false); s.absarc(0, 0, r0, Math.PI - a0, a0, true); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 48 }); };
    b.add('top', curve(0.82, 1.72, 0.05, 0.12), { p: [0, 0.715, DZ + 0.95], r: [-Math.PI / 2, 0, 0], s: [1.05, 0.9, 1] }); b.add('top', curve(1.25, 1.55, 0.6, 0.2), { p: [0, 0.09, DZ + 0.95], r: [-Math.PI / 2, 0, 0], s: [1.05, 0.9, 1] });
    b.add('led', curve(1.3, 1.62, 0.012, 0.18), { p: [0, 0.05, DZ + 0.95], r: [-Math.PI / 2, 0, 0], s: [1.05, 0.9, 1] }); b.add('metal', curve(1.56, 1.575, 0.02, 0.2), { p: [0, 0.4, DZ + 0.95], r: [-Math.PI / 2, 0, 0], s: [1.05, 0.9, 1] });
  } else {
    b.box('top', 2.3, 0.055, 1.02, { p: [0, 0.755, DZ] }, 0.014); for (const s of [-1, 1]) { b.box('wood', 0.5, 0.66, 0.86, { p: [s * 0.82, 0.4, DZ] }, 0.012); for (let k = 0; k < 3; k++) { b.box('wood', 0.44, 0.18, 0.02, { p: [s * 0.82, 0.2 + k * 0.205, DZ + 0.437] }, 0.008); b.box('metal', 0.12, 0.014, 0.02, { p: [s * 0.82, 0.2 + k * 0.205, DZ + 0.455] }, 0.005); } b.box('dark', 0.52, 0.07, 0.88, { p: [s * 0.82, 0.035, DZ] }, 0.01); }
    b.box('wood', 1.2, 0.5, 0.03, { p: [0, 0.48, DZ - 0.36] }, 0.006);
  }
  const T = lux ? 0.79 : 0.785, onDesk = (x, z) => [x, T, DZ + z];
  kit.start('laptop', 'Laptop'); b.box('dark', 0.44, 0.018, 0.3, { p: onDesk(0, 0.13).map((v, i) => (i === 1 ? v + 0.009 : v)) }, 0.006); // laptop
  const lampAt = lux ? [-1.02, 0.28] : [-0.92, -0.2];
  kit.start('desklamp', 'Desk lamp'); b.add('metal', cyl(0.085, 0.095, 0.02), { p: [lampAt[0], T + 0.01, DZ + lampAt[1]] }); b.add('metal', cyl(0.009, 0.009, 0.42, 10), { p: [lampAt[0], T + 0.22, DZ + lampAt[1]] }); b.add('metal', lathe([[0.045, 0.1], [0.12, 0], [0.115, 0], [0.04, 0.095]]), { p: [lampAt[0], T + 0.39, DZ + lampAt[1]] }); b.add('led', new THREE.SphereGeometry(0.035, 14, 10), { p: [lampAt[0], T + 0.41, DZ + lampAt[1]] });
  const flowers = (x, y, z, n, k = 1) => { b.add('glass', cyl(0.05 * k, 0.045 * k, 0.19 * k), { p: [x, y + 0.095 * k, z] }); b.add('pot', lathe([[0.001, 0], [0.045, 0], [0.06, 0.06], [0.04, 0.15], [0.05, 0.18]].map((p) => p.map((v) => v * k))), { p: [x, y, z] }); for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n) * 0.13 * k, py = y + (0.29 - r * 0.45 + (i % 3) * 0.014) * k; b.add('petal', new THREE.IcosahedronGeometry(0.036 * k, 1), { p: [x + Math.cos(a) * r, py, z + Math.sin(a) * r], s: [1, 0.75, 1] }); if (i % 3 === 0) b.add('leaf', new THREE.SphereGeometry(0.05 * k, 6, 4), { p: [x + Math.cos(a + 1) * r * 1.3, py - 0.06 * k, z + Math.sin(a + 1) * r * 1.3], s: [0.8, 0.25, 0.4], r: [a, a, 0.5] }); } };
  kit.start('flowers', 'Vase of flowers'); flowers(lux ? 1.05 : 0.95, T, DZ + (lux ? 0.22 : -0.22), 20);
  kit.start('cup', 'Cup'); b.add('pot', lathe([[0.001, 0], [0.032, 0], [0.04, 0.085], [0.036, 0.085], [0.03, 0.01]]), { p: onDesk(0.36, 0.1) }); b.add('pot', new THREE.TorusGeometry(0.024, 0.006, 8, 20), { p: [0.405, T + 0.045, DZ + 0.1] });
  // bell for the librarian
  kit.start('bell', 'Desk bell'); b.add('dark', cyl(0.055, 0.06, 0.012), { p: onDesk(0.62, 0.24).map((v, i) => (i === 1 ? v + 0.006 : v)) }); b.add('gold', new THREE.SphereGeometry(0.048, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), { p: [0.62, T + 0.014, DZ + 0.24] }); b.add('gold', cyl(0.007, 0.007, 0.02, 10), { p: [0.62, T + 0.068, DZ + 0.24] }); kit.end();

  // ── chairs ──
  const at = (x, z, turn, f) => { const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z); b.base.copy(m); f(); b.base.identity(); };
  kit.start('deskchair', 'Desk chair', { face: 2.45 }); at(lux ? 1.2 : 1.3, DZ + (lux ? 1.3 : 0.95), 2.45, () => { // desk chair, facing +z before it is turned
    const m = lux ? 'seat' : 'dark'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.box(lux ? 'metal' : 'dark', 0.05, 0.03, 0.3, { p: [Math.sin(a) * 0.15, 0.075, Math.cos(a) * 0.15], r: [0, a, 0] }, 0.01); b.add('dark', new THREE.SphereGeometry(0.032, 10, 8), { p: [Math.sin(a) * 0.29, 0.033, Math.cos(a) * 0.29] }); }
    b.add(lux ? 'metal' : 'dark', cyl(0.028, 0.028, 0.34), { p: [0, 0.26, 0] }); b.box(m, 0.54, 0.12, 0.52, { p: [0, 0.47, 0.02] }, 0.055); for (let k = 0; k < (lux ? 6 : 3); k++) { const n = lux ? 6 : 3, h = 0.72 / n; b.box(m, 0.5 - (k === n - 1 ? 0.05 : 0), h * 1.02, 0.11, { p: [0, 0.58 + h * (k + 0.5), -0.25 - k * 0.012 * (6 / n)], r: [-0.1, 0, 0] }, 0.045); }
    for (const s of [-1, 1]) { b.box(lux ? 'metal' : 'dark', 0.03, 0.2, 0.03, { p: [s * 0.29, 0.58, 0] }, 0.01); b.box(m, 0.065, 0.04, 0.34, { p: [s * 0.29, 0.69, 0.02] }, 0.018); }
  });
  const AX = hw - 1.15, AZ = -hd + 1.75; kit.end();
  const tub = (x, z, turn) => at(x, z, turn, () => { // barrel chair on gold legs
    for (let i = 0; i < 15; i++) { const a = Math.PI * (0.02 + (i / 14) * 0.96), h = 0.5 + Math.sin(a) * 0.1; b.box('fabric', 0.115, h, 0.11, { p: [Math.cos(a) * 0.4, 0.22 + h / 2, -Math.sin(a) * 0.36], r: [0, a - Math.PI / 2, 0] }, 0.045); }
    b.add('fabric', cyl(0.37, 0.35, 0.2, 32), { p: [0, 0.36, 0.02] }); b.add('fabric', cyl(0.34, 0.36, 0.06, 32), { p: [0, 0.48, 0.03] }); b.box('pale', 0.36, 0.3, 0.11, { p: [0.02, 0.66, -0.16], r: [-0.3, 0.1, 0.1] }, 0.05); for (const [sx2, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add('metal', cyl(0.013, 0.009, 0.24, 10), { p: [sx2 * 0.24, 0.12, sz * 0.22] });
  });
  const lounge = (x, z, turn) => at(x, z, turn, () => { // deep leather armchair with a cushion and a throw
    b.box('seat', 0.86, 0.24, 0.84, { p: [0, 0.29, 0] }, 0.07); b.box('seat', 0.58, 0.16, 0.66, { p: [0, 0.46, 0.07] }, 0.07); b.box('seat', 0.8, 0.62, 0.2, { p: [0, 0.74, -0.35], r: [-0.17, 0, 0] }, 0.09); for (const s of [-1, 1]) { b.box('seat', 0.17, 0.36, 0.8, { p: [s * 0.36, 0.52, 0.02] }, 0.075); for (const f of [-1, 1]) b.add('wood', cyl(0.024, 0.016, 0.17, 10), { p: [s * 0.34, 0.085, f * 0.32] }); }
    b.box('pale', 0.42, 0.4, 0.14, { p: [-0.06, 0.74, -0.16], r: [-0.28, 0.12, 0.14] }, 0.065); b.box('pale', 0.26, 0.035, 0.76, { p: [0.34, 0.715, 0.04], r: [0.02, 0.05, -0.06] }, 0.016); b.box('pale', 0.035, 0.4, 0.5, { p: [0.462, 0.5, 0.08], r: [0, 0.03, 0.02] }, 0.016); for (let k = 0; k < 14; k++) b.box('pale', 0.012, 0.09, 0.012, { p: [0.465, 0.27, -0.15 + k * 0.036] }, 0);
  });
  const seat = (n, x, z, turn, f) => kit.make(`armchair${n}`, 'Armchair', { face: turn }, () => { f(x, z, turn); if (n === 1) kit.block(x, z, 0.65); }); if (lux) { seat(1, AX, AZ, -2.2 + Math.PI / 2, tub); seat(2, AX - 0.1, AZ + 1.75, -1.9, tub); } else seat(1, AX, AZ, -0.85, lounge);
  // side table with a steaming cup on books
  const TX = lux ? AX + 0.15 : AX - 0.85, TZ = lux ? AZ + 0.88 : AZ - 0.42; kit.start('sidetable', 'Side table'); b.add(lux ? 'top' : 'wood', cyl(0.26, 0.26, 0.035, 36), { p: [TX, 0.52, TZ] }); b.add('metal', cyl(0.018, 0.018, 0.5, 12), { p: [TX, 0.26, TZ] }); b.add('metal', cyl(0.15, 0.17, 0.02, 30), { p: [TX, 0.01, TZ] });
  b.box('leather', 0.22, 0.03, 0.16, { p: [TX, 0.553, TZ], r: [0, 0.3, 0] }, 0.005); b.box('fabric', 0.2, 0.028, 0.15, { p: [TX, 0.582, TZ], r: [0, -0.1, 0] }, 0.005); b.add('pot', cyl(0.07, 0.05, 0.012, 24), { p: [TX, 0.603, TZ] }); b.add('pot', lathe([[0.001, 0], [0.028, 0], [0.044, 0.05], [0.04, 0.05], [0.026, 0.008]]), { p: [TX, 0.609, TZ] });
  // footstool with an open book
  const OX = lux ? 0.9 : 1.15, OZ = 1.1; kit.start('footstool', 'Footstool with a book'); kit.block(OX, OZ, 0.58); b.add(lux ? 'pale' : 'fabric', cyl(0.42, 0.42, 0.3, 40), { p: [OX, 0.27, OZ] }); b.add(lux ? 'pale' : 'fabric', new THREE.SphereGeometry(0.42, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), { p: [OX, 0.4, OZ], s: [1, 0.16, 1] }); b.add('metal', cyl(0.425, 0.425, 0.02, 40), { p: [OX, 0.14, OZ] }); for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78; b.add('metal', cyl(0.014, 0.01, 0.13, 8), { p: [OX + Math.cos(a) * 0.3, 0.065, OZ + Math.sin(a) * 0.3] }); }
  for (const s of [-1, 1]) b.box('page', 0.15, 0.016, 0.21, { p: [OX + s * 0.073, 0.482, OZ], r: [0, 0, s * 0.11] }, 0.004); b.box('leather', 0.31, 0.008, 0.225, { p: [OX, 0.469, OZ] }, 0.002);

  // rug
  kit.start('rug', 'Rug', { put: 'flat' }); const rug = lux ? new THREE.Mesh(new THREE.CircleGeometry(1, 56), std({ map: shag, color: '#f2ece2', roughness: 1 })) : new THREE.Mesh(new THREE.PlaneGeometry(1, 1), std({ map: patternedRug(), roughness: 1 })); rug.userData.tag = 'rug';
  if (lux) rug.material.map.repeat.set(4, 3); else rug.name = 'rug'; /* so that it can be coloured */ rug.scale.set(...(lux ? [Math.min(2.6, hw - 1), 1.75, 1] : [Math.min(4, width - 3), 2.9, 1])); rug.rotation.x = -Math.PI / 2; rug.position.set(0.35, 0.012, lux ? 0.9 : 0.85); group.add(rug); kit.end();

  // tall plants
  const plant = (x, z, k, blades) => { b.add('pot', lathe([[0.001, 0], [0.13, 0], [0.19, 0.3], [0.17, 0.3], [0.16, 0.26], [0.001, 0.26]].map((p) => p.map((v) => v * k))), { p: [x, 0, z] }); for (let i = 0; i < blades; i++) { const a = i * 2.4, tall = (0.55 + rnd() * 0.75) * k, g = new THREE.PlaneGeometry(0.13 * k, tall, 2, 6), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) / tall + 0.5, w = Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) * 1.1 + 0.06; p.setXYZ(j, p.getX(j) * w, t * tall, t * t * 0.42 * k * (0.5 + (i % 3) * 0.32) + Math.abs(p.getX(j)) * 0.3); } g.computeVertexNormals(); b.add('leaf', g, { p: [x, 0.26 * k, z], r: [0, a, 0] }); } };
  kit.make('plant1', 'Tall plant', {}, () => plant(hw - 0.5, -hd + 0.62, 1.25, 24)); kit.make('plant2', 'Tall plant', {}, () => plant(-hw + 0.5, hd - 0.6, 1.1, 20));

  // chandelier
  const cz = lux ? 0.4 : 0.35; kit.start('chandelier', 'Ceiling light', { put: 'hang' }); b.add('metal', cyl(0.09, 0.09, 0.03), { p: [0, H - 0.02, cz] });
  const ring = (r, y, rx, rz) => { b.add('metal', new THREE.TorusGeometry(r, 0.022, 10, 90), { p: [0, y, cz], r: [Math.PI / 2 + rx, rz, 0] }); b.add('led', new THREE.TorusGeometry(r, 0.013, 8, 90), { p: [0, y - 0.02, cz], r: [Math.PI / 2 + rx, rz, 0] }); };
  if (lux) { ring(0.62, H - 0.72, 0.42, 0.3); ring(0.5, H - 0.68, -0.5, 0.45); ring(0.4, H - 0.76, 0.2, -0.7); } else { ring(0.72, H - 0.95, 0, 0); ring(0.44, H - 0.72, 0, 0); for (let i = 0; i < 4; i++) { const a = i * 1.57; b.box('metal', 0.006, 0.95, 0.006, { p: [Math.cos(a) * 0.36, H - 0.49, cz + Math.sin(a) * 0.36], r: [Math.sin(a) * 0.72, 0, -Math.cos(a) * 0.72] }, 0); } }
  b.add('metal', cyl(0.007, 0.007, 0.7, 8), { p: [0, H - 0.36, cz] }); kit.end();

  // ── right wall: name, pinboard, clock; back wall: door, print ──
  const pic = (w, h, mat, pos, turn, px) => { const s = sheet(w, h, px), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: s.tex, roughness: 0.7 })); m.position.set(...pos); m.rotation.y = turn; m.receiveShadow = true; group.add(m); if (mat) { const f = new THREE.Matrix4().makeRotationY(turn).setPosition(...pos); b.base.copy(f); for (const e of [-1, 1]) { b.box(mat, w + 0.09, 0.045, 0.04, { p: [0, e * (h / 2 + 0.02), -0.005] }, 0.01); b.box(mat, 0.045, h + 0.09, 0.04, { p: [e * (w / 2 + 0.02), 0, -0.005] }, 0.01); } b.base.identity(); } return s; };
  kit.start('name', 'Name in a frame', { put: 'wall', face: lux ? Math.PI / 2 : L }); const RX = hw - 0.03, name = lux ? pic(bw - 0.2, 1.5, 'metal', [-hw + 0.17, 1.95, S0 + bw * (Math.floor(bays / 2) + 0.5)], Math.PI / 2, 700) : pic(1.7, 1.15, 'dark', [RX, 1.95, AZ - 0.1], L);
  if (!lux) { b.add('metal', cyl(0.022, 0.022, 0.75, 14), { p: [RX - 0.17, 2.69, AZ - 0.1], r: [Math.PI / 2, 0, 0] }); b.box('metal', 0.18, 0.014, 0.014, { p: [RX - 0.09, 2.7, AZ - 0.1] }, 0); b.box('led', 0.02, 0.006, 0.7, { p: [RX - 0.17, 2.667, AZ - 0.1] }, 0); }
  kit.end(); const PZ = Math.min(0.95, hd - 2.6), board = kit.make('board', 'Pinboard', { put: 'wall', face: L }, () => pic(1.9, 1.12, 'wood', [RX, 1.7, PZ], L)), CLZ = PZ + 1.55, clock = sheet(0.5, 0.5, 512);
  kit.start('clock', 'Wall clock', { put: 'wall', face: L }); const dial = new THREE.Mesh(new THREE.CircleGeometry(0.25, 48), std({ map: clock.tex, roughness: 0.6 })); dial.position.set(RX - 0.03, 1.98, CLZ); dial.rotation.y = L; group.add(dial); b.add('metal', new THREE.TorusGeometry(0.262, 0.024, 12, 60), { p: [RX - 0.025, 1.98, CLZ], r: [0, L, 0] });
  const hands = new THREE.Group(); hands.position.set(RX - 0.045, 1.98, CLZ); hands.rotation.y = L; group.add(hands); const hand = (w, h) => { const g = new THREE.BoxGeometry(w, h, 0.004); g.translate(0, h / 2 - 0.02, 0); const m = new THREE.Mesh(g, mats.dark); hands.add(m); return m; }, hour = hand(0.016, 0.14), minute = hand(0.01, 0.2);
  const tell = () => { const t = new Date(), mi = t.getMinutes() + t.getSeconds() / 60; hour.rotation.z = -((t.getHours() % 12) + mi / 60) * (Math.PI / 6); minute.rotation.z = -mi * (Math.PI / 30); }; tell();
  kit.end(); const BZ = hd - 0.03, back2 = { put: 'wall', face: Math.PI }, print = kit.make('print', 'Framed print', back2, () => pic(0.82, 1.06, 'metal', [-1.75, 1.75, BZ], Math.PI, 760)), plate = kit.make('plate', 'Name plate', back2, () => pic(0.44, 0.24, null, [-0.86, 1.5, BZ], Math.PI, 760));
  b.box('wood', 1.04, 2.26, 0.05, { p: [0, 1.13, hd - 0.02] }, 0.01); for (const y of [0.62, 1.62]) b.box('wood', 0.7, 0.82, 0.03, { p: [0, y, hd - 0.05] }, 0.012); b.add('metal', new THREE.SphereGeometry(0.036, 18, 12), { p: [0.41, 1.04, hd - 0.1] }); for (const s of [-1, 1]) b.box('trim', 0.1, 2.36, 0.07, { p: [s * 0.57, 1.18, hd - 0.02] }, 0.01); b.box('trim', 1.26, 0.12, 0.08, { p: [0, 2.34, hd - 0.02] }, 0.01);
  // bench with a briefcase, under the print
  const wallSide = { face: Math.PI, back: true }; kit.start('bench', 'Bench', wallSide); b.box(lux ? 'fabric' : 'seat', 1.1, 0.12, 0.38, { p: [-1.75, 0.44, hd - 0.3] }, 0.045); for (const s of [-1, 1]) b.box(lux ? 'metal' : 'wood', 0.04, 0.4, 0.32, { p: [-1.75 + s * 0.48, 0.2, hd - 0.3] }, 0.008);
  kit.start('briefcase', 'Briefcase', { face: Math.PI }); b.box('leather', 0.46, 0.32, 0.13, { p: [-1.8, 0.66, hd - 0.3] }, 0.025); b.box('metal', 0.05, 0.05, 0.012, { p: [-1.92, 0.7, hd - 0.37] }, 0.004); b.box('metal', 0.05, 0.05, 0.012, { p: [-1.68, 0.7, hd - 0.37] }, 0.004); b.add('leather', new THREE.TorusGeometry(0.06, 0.011, 8, 20, Math.PI), { p: [-1.8, 0.82, hd - 0.3] });
  // strongbox of coins
  const CX = hw - 0.75; kit.start('cabinet', 'Low cabinet', wallSide); b.box('wood', 1.1, 0.66, 0.44, { p: [CX, 0.33, hd - 0.26] }, 0.012); b.box('top', 1.16, 0.04, 0.48, { p: [CX, 0.68, hd - 0.26] }, 0.01); kit.start('strongbox', 'Strongbox of coins', { face: Math.PI }); b.box('dark', 0.44, 0.17, 0.3, { p: [CX, 0.785, hd - 0.27] }, 0.012); b.box('metal', 0.46, 0.022, 0.32, { p: [CX, 0.86, hd - 0.27] }, 0.005); b.box('dark', 0.44, 0.3, 0.035, { p: [CX, 1.0, hd - 0.1], r: [0.18, 0, 0] }, 0.012);
  for (let i = 0; i < 90; i++) b.add('gold', cyl(0.021, 0.021, 0.005, 12), { p: [CX + (rnd() - 0.5) * 0.38, 0.868 + rnd() * 0.05 * (1 - Math.abs(rnd() - 0.5)), hd - 0.27 + (rnd() - 0.5) * 0.24], r: [rnd() * 0.9, rnd() * 3, rnd() * 0.9] }); for (let i = 0; i < 3; i++) for (let k = 0; k < 4 + i * 3; k++) b.add('gold', cyl(0.024, 0.024, 0.006, 16), { p: [CX + 0.32 + i * 0.06, 0.704 + k * 0.0063, hd - 0.3 - (i % 2) * 0.05] });

  // the planet, on a stand
  const GX = -hw + 1.35, GZ = -hd + 0.95; kit.start('globe', 'Globe'); kit.block(GX, GZ, 0.55); b.add(lux ? 'metal' : 'wood', cyl(0.2, 0.24, 0.045, 32), { p: [GX, 0.022, GZ] }); b.add(lux ? 'metal' : 'wood', lathe([[0.03, 0.04], [0.055, 0.12], [0.022, 0.24], [0.03, 0.5], [0.05, 0.6], [0.02, 0.66]]), { p: [GX, 0, GZ] }); b.add('metal', new THREE.TorusGeometry(0.4, 0.014, 10, 60), { p: [GX, 1.06, GZ], r: [0, 0.5, 0.4] }); b.add(lux ? 'metal' : 'wood', new THREE.TorusGeometry(0.42, 0.024, 10, 60), { p: [GX, 1.04, GZ], r: [Math.PI / 2, 0, 0] });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 48, 32), std({ color: '#6f94ad', roughness: 0.42 })); globe.position.set(GX, 1.06, GZ); globe.rotation.z = -0.4; globe.castShadow = true; group.add(globe); kit.end();

  const built = b.build(mats, TILE, kit); built.userData.meshes.forEach((o) => { if (!['glass', 'led', 'sheer'].includes(o.name)) { o.castShadow = !['floor'].includes(o.name); o.receiveShadow = true; } }); group.add(built);

  // laptop screen
  kit.start('laptop'); const lap = sheet(0.42, 0.262, 800), lapFace = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.262), new THREE.MeshBasicMaterial({ map: lap.tex })), lid = new THREE.Group(); lid.position.set(0, T + 0.018, DZ - 0.015); lid.rotation.x = -0.24; lapFace.position.set(0, 0.145, 0.006); const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.285, 0.01), mats.dark); back.position.y = 0.143; back.castShadow = true; lid.add(back, lapFace); group.add(lid);
  // papers
  kit.start('papers', 'Papers'); const paper = sheet(0.3, 0.4, 760); [[-0.02, 0.1], [0.03, -0.14], [0, 0.03]].forEach(([dx, turn], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), i === 2 ? std({ map: paper.tex, color: '#8f8f8f', roughness: 0.95 }) : mats.page); m.rotation.set(-Math.PI / 2, 0, turn); m.position.set(-0.52 + dx, T + 0.003 + i * 0.002, DZ + 0.17); m.receiveShadow = true; group.add(m); });

  // ── light ──
  const lamp = (x, y, z, k, reach) => { const l = new THREE.PointLight('#fff', 1, reach, 1.8); l.position.set(x, y, z); l.userData.k = k; group.add(l); return l; };
  kit.end(); const lamps = [kit.on('chandelier', () => lamp(0, H - 1.05, cz, 13, 11)), lamp(-hw + 0.95, 2.2, S0 + len * 0.25, 4, 5), lamp(-hw + 0.95, 1.4, S0 + len * 0.75, 4, 5), kit.on('desklamp', () => lamp(lampAt[0], T + 0.36, DZ + lampAt[1] + 0.08, 0.6, 3)), lamp(hw - 0.7, 2.4, AZ, 2.6, 4), bounced(group, 4)];

  // ── what can be used: an unseen pane in front of each, where its page opens ──
  const { stations, add } = createStations(group, kit);
  const lz = Math.max(S0 + 0.95, ZS - 1.05), dz = (ZS + S1) / 2;
  add('home', { c: [0, T + 0.13, DZ - 0.02], size: [0.5, 0.32, 0.36], stand: [0, DZ + 1.25], pane: { p: [0, T + 0.018 + 0.141, DZ - 0.044], r: [-0.24, 0, 0], w: 0.42 } }, 'laptop');
  add('documents', { c: [-hw + 0.3, 1.75, dz], size: [0.55, 2.4, S1 - ZS], stand: [-hw + 2.1, dz], pane: { p: [-hw + 0.5, 1.72, dz], r: [0, Math.PI / 2, 0], w: 1.9 } }, 'documents');
  add('lore', { c: [-hw + 0.3, 1.75, (S0 + ZS) / 2], size: [0.55, 2.4, ZS - S0], stand: [-hw + 2.1, lz], pane: { p: [-hw + 0.5, 1.72, lz], r: [0, Math.PI / 2, 0], w: 1.9 } }, 'lore');
  add('lore', { c: [-0.52, T + 0.03, DZ + 0.17], size: [0.42, 0.1, 0.5], stand: [-0.5, DZ + 1.15], pane: { p: [-0.52, T + 0.02, DZ + 0.17], r: [-1.35, 0, 0], w: 0.62 } }, 'papers');
  add('boards', { c: [RX - 0.02, 1.7, PZ], size: [0.12, 1.2, 2], stand: [hw - 1.75, PZ], pane: { p: [RX - 0.02, 1.7, PZ], r: [0, L, 0], w: 1.9 } }, 'board');
  add('timeline', { c: [RX - 0.02, 1.98, CLZ], size: [0.12, 0.6, 0.6], stand: [hw - 1.4, CLZ - 0.1], pane: { p: [RX - 0.05, 1.98, CLZ], r: [0, L, 0], w: 0.95 } }, 'clock');
  add('map', { c: [GX, 1.05, GZ], size: [0.86, 0.9, 0.86], stand: [GX + 0.75, GZ + 1.25], pane: { p: [GX + 0.2, 1.1, GZ + 0.36], r: [0, 0.54, 0], w: 0.98 } }, 'globe');
  add('taxonomy', { c: [-1.75, 1.75, BZ], size: [0.95, 1.2, 0.12], stand: [-1.75, hd - 1.7], pane: { p: [-1.75, 1.75, BZ - 0.03], r: [0, Math.PI, 0], w: 1.35 } }, 'print');
  add('careers', { c: [-1.8, 0.68, hd - 0.3], size: [0.55, 0.42, 0.3], stand: [-1.75, hd - 1.6], pane: { p: [-1.8, 0.8, hd - 0.42], r: [-0.35, Math.PI, 0], w: 0.8 } }, 'briefcase');
  add('economy', { c: [CX, 0.9, hd - 0.27], size: [1.1, 0.55, 0.46], stand: [CX - 0.3, hd - 1.6], pane: { p: [CX, 1.0, hd - 0.45], r: [-0.4, Math.PI, 0], w: 0.85 } }, 'strongbox');
  add('librarian', { c: [0.62, T + 0.04, DZ + 0.24], size: [0.18, 0.14, 0.18], stand: [0.45, DZ + 1.15] }, 'bell');
  add('room', { c: [-0.86, 1.5, BZ], size: [0.5, 0.3, 0.1], stand: [-0.7, hd - 1.5] }, 'plate');
  add('door', { c: [0, 1.15, hd - 0.02], size: [1.1, 2.3, 0.14], stand: [0, hd - 1.8] });

  let content = {}, design = null, title = '';
  const redraw = () => { if (!design) return; drawLaptop(lap, kit.shows('laptop', content.home), design); drawPapers(paper, kit.shows('papers', content.lore), design); drawPinboard(board, kit.shows('board', content.boards), design); drawPrint(print, content.taxonomy, design); drawName(name, title || content.home?.name || '', design); drawClock(clock, design); signs.forEach((s) => drawSign(s, content[s.id]?.title || s.word, design)); shelf.set(content.documents?.docs || [], design); drawPlate(plate, content.room?.plate?.[0] || 'Office', content.room?.plate?.[1] || '', design); };
  let turn = 0, dead = false;
  return kit.finish({
    group, stations, shadows: true, shine: lux ? 0.24 : 0.3, floor: built.children.find((m) => m.name === 'floor'),
    home: { x: lux ? 0 : 0.25, z: hd - 0.85, yaw: lux ? 0 : 0.07, pitch: -0.06 }, front: { x: ww / panes / 2 * (lux && panes % 2 ? 0 : 1), z: -hd + 0.75, yaw: 0, pitch: 0.02 },
    bounds: { x: hw - 0.75, z0: -hd + 0.6, z1: hd - 0.75 }, dial: [Math.min(-1.75, (GX - 1.25) / 2), -hd + 0.85], spots: [[1.9, -hd + 0.95], [-hw + 1.5, hd - 1.15], [hw - 1.0, hd - 1.9]],
    blocks: kit.blocks,
    targets: () => hitsOf(stations, content, { documents: [shelf.target] }),
    setContent(next) { content = next; redraw(); }, shelved: () => shelf.count(),
    async setPlanet(world, maps) { const mine = ++turn; try { const c = await bodyCanvas(world, maps); if (dead || mine !== turn) return; globe.material.map?.dispose(); globe.material.map = canvasTexture(c); globe.material.color.set('#fff'); globe.material.needsUpdate = true; } catch (err) { console.warn('globe not drawn', err); } },
    setDesign(d) {
      design = d; const C = (h) => new THREE.Color(h), warm = C(d.lights), k = Number(d.bright) || 1, mix = (a, c, t) => C(a).lerp(C(c), t);
      mats.wall.color.set(d.walls); mats.trim.color.copy(mix(d.walls, '#ffffff', lux ? 0.45 : 0.12)); mats.wood.color.set(d.wood).multiplyScalar(lux ? 1 : 1.12); mats.top.color.copy(lux ? mix(d.wood, '#ffffff', 0.7) : C(d.wood).multiplyScalar(1.35)); mats.floor.color.set(d.floor).multiplyScalar(lux ? 1 : 1.15);
      mats.metal.color.set(d.metal); mats.seat.color.set(d.seats).multiplyScalar(1.1); mats.fabric.color.set(d.fabric).multiplyScalar(1.1); mats.pot.color.copy(mix(d.paper, d.metal, 0.12)); mats.petal.color.copy(mix(d.fabric, '#ffffff', lux ? 0.25 : 0.55)); mats.page.color.set(d.paper); mats.leather.color.copy(mix(d.seats, '#2a150c', 0.45));
      if (!lux) rug.material.color.copy(mix(d.fabric, '#ffffff', 0.25));
      mats.led.color.copy(warm).lerp(C('#fff'), lux ? 0.05 : 0.2).multiplyScalar(1.7 * k); lamps.forEach((l) => { l.color.copy(warm).lerp(C('#fff'), 0.25); l.intensity = l.userData.k * k * (lux ? 0.42 : 1); });
      const pal = [d.accent, d.fabric, d.seats, d.metal, d.paper, d.wood].map((c) => mix(c, '#3a3230', 0.22)), c = new THREE.Color(); loreSet.paint((x) => c.copy(pal[x.c]).multiplyScalar(x.v));
      stations.forEach((s) => placesOf(s).forEach((q) => q.halo?.material.color.copy(warm))); redraw();
    },
    setPolish() {},
    highlight(id, w, t, doc) { shelf.hover(doc); stations.forEach((s, k) => { s.halo.material.opacity = k === id && !doc ? (k === 'documents' ? 0.16 : 0.42) : 0; }); },
    update(dt, still) { tell(); shelf.update(dt, still); },
    dispose() { dead = true; shelf.dispose(); group.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); o.isInstancedMesh && o.dispose(); }); [wood, floorTex, cloth, shag].forEach((t) => t.dispose()); Object.values(mats).forEach((m) => m.dispose()); },
  });
}
