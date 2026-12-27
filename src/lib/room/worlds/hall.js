import * as THREE from 'three';
import { Builder, seeded } from '../builder';
import { swirl } from '../edenArt';
import { pieceOf } from '../decor/pieces';
import { createFurniture, createStations, hitsOf, placesOf } from '../furniture';
import { isNight } from '../outside';
import { drawPlate, drawSign, weave } from '../officeArt';
import { PI, Q, SUN, TAU, V, at, ball, beam, beamPaint, clamp, cyl, dress, fillBooks, freeAll, hands, jewels, lathe, mixed, ownPicture, pages, picture, ring, rod, shelves, std, tilted, tube } from '../roomKit';
import { createShelf } from '../shelf';
import { bodyCanvas, canvasTexture } from '../space';
import { planking } from '../seaArt';
import { ashlar, drawBanner, drawNotices, drawShield, drawTome } from '../towerArt';
import { bentWall, dressHole, flatWall, outline, skin } from './walls';

// What a dozen kinds of control room have in common: a place for every part of
// the library, a door, lamps, and paint that follows the room's settings. Each
// kind brings its own walls, its own furniture and whatever makes it what it is.
//   spec: { form: 'round' | 'box', high, size?(width, depth, free), maps?, shell(W), fill(W), places?(W), … }
// Metres; its far end is towards −z, its door towards +z. It is made as high as asked, so nothing has to be stretched.
//   W.mats, W.b (the builder), W.kit (furniture), W.on(matrix, f), W.piece(…), W.lamp(…), W.paints(f), W.moves(f)
const both = THREE.DoubleSide;
export const ROUND = (w, d, free) => { const R = clamp((w + d) / 4 + 0.9, 5.1, free ? 8 : 6.4); return { hw: R, hd: R }; };
export const BOX = (w, d, free) => ({ hw: clamp(w * 0.5, 4.2, free ? 7.5 : 6), hd: clamp(d / 2 + 0.7, 4.9, free ? 8 : 7) });
export const sizeOfHall = (spec, w, d, free) => (spec.size || (spec.form === 'box' ? BOX : ROUND))(w, d, free);
const speck = () => { const c = document.createElement('canvas'), x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); c.width = c.height = 32; g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); };

export function createHall(spec, { width = 8.4, depth = 8.4, tall = 0, free = false } = {}) {
  const round = spec.form !== 'box', { hw, hd } = sizeOfHall(spec, width, depth, free), R = hw, E = spec.high + tall, DOOR = spec.doorWide || 1.24, HIGH = spec.doorHigh || 2.35;
  const group = new THREE.Group(), b = new Builder(), kit = createFurniture(group, b), rnd = seeded(spec.seed || 7), paint = [], move = [], loose = [];
  const own = (t) => { loose.push(t); return t; }, cloth = own(weave(6)), grain = own(planking(4, 6, 0.6)), M = spec.maps?.() || {}, wallMap = own(M.wall || ashlar(9, 0.6)), floorMap = own(M.floor || swirl(8, 3, 0.2)); Object.values(M).forEach((t) => loose.includes(t) || own(t));
  const metal = (o) => std({ roughness: 0.28, metalness: 0.88, side: both, ...o });
  const mats = {
    ...jewels(), wall: std({ map: wallMap, bumpMap: wallMap, bumpScale: 0.8, roughness: 0.88, side: both }), panel: std({ roughness: 0.6, side: both }), columns: std({ roughness: 0.55, side: both }), floor: std({ map: floorMap, roughness: 0.5 }), wood: std({ map: grain, roughness: 0.52 }), top: std({ map: grain, roughness: 0.4 }), dark: std({ color: '#2a2220', roughness: 0.65, side: both }), iron: std({ color: '#3b3a3c', roughness: 0.5, metalness: 0.6, side: both }),
    metal: metal(), gold: metal({ color: '#e0b45c' }), shell: metal(), strip: new THREE.MeshBasicMaterial(), light: new THREE.MeshBasicMaterial({ side: both }), flame: new THREE.MeshBasicMaterial(), ember: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial({ side: both }), glow2: new THREE.MeshBasicMaterial({ side: both }), haze: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.12, depthWrite: false, side: both, blending: THREE.AdditiveBlending }),
    water: std({ roughness: 0.06, metalness: 0.1, emissiveIntensity: 0.4 }), seat: std({ map: cloth, roughness: 0.75, side: both }), fabric: std({ map: cloth, roughness: 0.8, side: both }), cloth: std({ map: cloth, roughness: 0.8, side: both }), rug: std({ map: cloth, roughness: 0.95, side: both }), glass: std({ color: '#f2fbff', roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, side: both }), pane: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.06, depthWrite: false, side: both }),
    leaf: std({ roughness: 0.65, side: both }), bark: std({ color: '#6b5138', roughness: 0.95 }), soil: std({ color: '#3b2a1e', roughness: 1 }), clay: std({ color: '#c08a68', roughness: 0.75, side: both }), petal: std({ roughness: 0.55, side: both, emissiveIntensity: 0.18 }), bloom: std({ roughness: 0.6, side: both, emissiveIntensity: 0.25 }), paper: std({ roughness: 0.92, side: both }), page: std({ roughness: 0.92 }), leather: std({ roughness: 0.55 }), accent: std({ roughness: 0.6, side: both }), rope: std({ color: '#c9a566', roughness: 0.8 }), wax: std({ color: '#efe3c4', roughness: 0.6, emissive: '#5a3a12', emissiveIntensity: 0.5 }), bone: std({ color: '#ded2b6', roughness: 0.6 }), ...spec.mats?.({ std, metal, own, both }),
  };
  const TILE = { floor: 3, wood: 0.9, top: 0.9, seat: 0.35, fabric: 0.45, cloth: 0.45, rug: 0.4, ...spec.tiles }, NAMES = { patina: 'metal', terracotta: 'clay', stone: 'columns', marble: 'columns', rust: 'iron', screen: 'accent', sea: 'water', shade: 'paper', mirror: 'metal', darkwood: 'wood', palewood: 'wood', hide: 'leather', stalk: 'leaf', linen: 'paper', steel: 'metal', copper: 'shell', spirit: 'glow' };
  const names = (k, as) => { const P = pieceOf(k), own = (m) => (m && NAMES[m] ? NAMES[m] : m); return { ...NAMES, main: own(P.main), second: own(P.second), ...as }; };
  const on = (m, f) => { const was = b.base.clone(); b.base.multiply(m); try { return f(); } finally { b.base.copy(was); } };
  const lights = [], W = {
    spec, group, b, kit, mats, rnd, hw, hd, R, E, DOOR, HIGH, round, on, own, lights,
    paints: (f) => paint.push(f), moves: (f) => move.push(f),
    lamp(x, y, z, k, reach, key = 'lights') { const l = new THREE.PointLight('#fff', 1, reach, 1.7); l.position.set(x, y, z); l.userData = { k, key }; group.add(l); lights.push(l); return l; },
    // against the wall of a round room, at angle a from the far end · [x, z, the way it faces]
    round_: (a, r = R - 0.02) => [Math.sin(a) * r, -Math.cos(a) * r, -a],
    // wall k of a square one (0 far end, 1 right, 2 door, 3 left), x metres along it
    side: (k, x, gap = 0) => { const f = -k * Q, far = (k % 2 ? hw : hd) - gap, p = V(x, 0, -far).applyMatrix4(new THREE.Matrix4().makeRotationY(f)); return [p.x, p.z, f]; },
    sides: [at(0, 0, -hd), at(hw, 0, 0, -Q), at(0, 0, hd, PI), at(-hw, 0, 0, Q)].map(flatWall), bent: bentWall(R),
    dir: (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r],
    make: (id, name, opts, f) => kit.make(id, name, opts || {}, f),
    // a ready-made piece of decor as furniture of this room
    piece: (id, k, m, { name, as, put = 'stand', face = 0, back = false, room = 0 } = {}) => kit.make(id, name, { put, face, back }, () => { dress(b, k, m, names(k, as)); if (room) { const p = V(0, 0, 0).applyMatrix4(m); kit.block(p.x, p.z, room); } }),
    add: (k, m, as) => dress(b, k, m, names(k, as)),
    // many of one shape: list of [[x, y, z], [rx, ry, rz], size or [sx, sy, sz], shade]
    many(geo, mat, list, name = 'leaf') { const q = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color(), m = new THREE.Matrix4(); list.forEach(([p, r, s, v = 1], i) => { m.compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s)); q.setMatrixAt(i, m); q.setColorAt(i, c.setScalar(v)); }); q.name = name; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; group.add(q); return q; },
    // a mesh of its own, that can move
    mesh(geo, mat, p = [0, 0, 0], r = [0, 0, 0]) { const m = new THREE.Mesh(geo, typeof mat === 'string' ? mats[mat] : mat); m.position.set(...p); m.rotation.set(...r); m.castShadow = !m.material.transparent && !m.material.isMeshBasicMaterial; m.receiveShadow = true; group.add(m); return m; },
    // a group of its own, from a builder of its own
    part(f, p = [0, 0, 0], tiles = TILE) { const q = new Builder(); f(q); const g = new THREE.Group(); g.add(q.build(mats, tiles)); g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent && !o.material.isMeshBasicMaterial; o.receiveShadow = true; } }); g.position.set(...p); group.add(g); return g; },
    // something painted with the room's colours: draw(x, width, height, design) · keys: the colours it uses
    art(name, w, h, keys, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tex = own(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; if (o.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping; let was = ''; mats[name] = o.basic ? new THREE.MeshBasicMaterial({ map: tex, side: both, ...o.basic }) : std({ map: tex, side: both, roughness: 0.6, ...o.std, ...(o.lit ? { emissive: '#fff', emissiveMap: tex, emissiveIntensity: o.lit } : {}) }); paint.push((d) => { const k = keys.map((q) => d[q]).join(); if (k === was) return; was = k; const x = c.getContext('2d'); x.save(); x.clearRect(0, 0, w, h); draw(x, w, h, d); x.restore(); tex.needsUpdate = true; }); return mats[name]; },
  };
  const DR = round ? PI * R : 0; W.doorway = { u: DR, w: DOOR, lo: 0, hi: HIGH, form: spec.doorForm || 'arch' }; W.wallEnds = [-PI * R + 1.2, PI * R + 1.2];

  // soft puffs of steam or smoke: move(k, f, p, i) sets where one is, k from 0 to 1 along its way, f its own number
  const fluff = own(speck()); W.puffs = (n, { colour = '#ffffff', key = '', size = [0.2, 0.9], opacity = 0.3, speed = 0.2, glow = false }, way) => { const list = Array.from({ length: n }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: fluff, color: colour, transparent: true, opacity: 0, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending })); m.raycast = () => {}; group.add(m); return m; }); if (key) paint.push((d) => list.forEach((m) => m.material.color.set(d[key]))); const go = (t) => list.forEach((m, i) => { const f = i / n, k = (t * speed + f) % 1; way(k, f, m.position, i); m.scale.setScalar(size[0] + (size[1] - size[0]) * k); m.material.opacity = opacity * Math.sin(Math.min(1, k * 1.1) * PI); }); go(0.4); move.push((dt, t) => go(t + 0.4)); return list; };
  // ── what makes this room what it is ──
  spec.shell(W); const AT = { ...(round ? { lore: W.round_(-2.14), documents: W.round_(2.14), board: W.round_(2.66), banner: W.round_(-2.6), badges: W.round_(-2.86), clock: [-R + 1.0, 0.95, Q], coins: [R - 0.95, 0.95, -Q], home: [1.45, 1.05, -0.35], globe: [-1.5, 1.1, 0.35], dial: [-2.2, 2.35] }
    : { lore: W.side(3, -(hd - 1.75)), documents: W.side(1, hd - 1.75), board: W.side(2, -(hw + 0.85) / 2), banner: W.side(2, 1.45), badges: W.side(2, Math.min(hw - 0.5, 2.75)), clock: [-hw + 0.75, 0.5, Q], coins: [hw - 0.75, 0.5, -Q], home: [1.3, 0.55, -0.35], globe: [-1.45, 0.5, 0.35], dial: [-1.35, hd - 1.15] }), ...spec.places?.(W) }; W.AT = AT;
  const deskAt = (i) => at(AT[i][0], AT[i][3] || 0, AT[i][1], AT[i][2]), front = (i, d, side = 0) => { const p = V(side, 0, d).applyMatrix4(deskAt(i)); return [p.x, p.z]; }; Object.assign(W, { deskAt, front });

  // ── the door you came in by ──
  const door = at(0, 0, hd, PI), doorPut = flatWall(door), leafShape = () => { const s = new THREE.Shape(); outline({ ...W.doorway, u: 0 }, -0.03).slice(0).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  if (spec.door !== null) { if (spec.door) spec.door(W, door, leafShape); else on(door, () => { const mat = spec.doorMat || 'wood'; b.add(mat, new THREE.ExtrudeGeometry(leafShape(), { depth: 0.06, bevelEnabled: false, curveSegments: 20 }), { p: [0, 0, -0.2] }); for (let i = -2; i <= 2; i++) b.box('dark', 0.008, HIGH * 0.84, 0.006, { p: [i * DOOR * 0.18, HIGH * 0.42, -0.137] }, 0); for (const y of [0.42, HIGH * 0.72]) { b.box('metal', DOOR * 0.8, 0.06, 0.014, { p: [-DOOR * 0.06, y, -0.133] }, 0.005); for (let i = 0; i < 5; i++) b.add('metal', ball(0.017, 8), { p: [-DOOR * 0.4 + i * DOOR * 0.17, y, -0.124] }); } b.add('metal', ring(0.06, 0.012, 26), { p: [DOOR * 0.33, 1.05, -0.11] }); b.add('metal', ball(0.026, 12), { p: [DOOR * 0.33, 1.115, -0.12] }); }); }
  spec.fill(W);

  // ── the library ──
  const caseH = spec.caseHigh || 2.05, cw = 1.86, rows = {}, back = round ? 0.1 : 0; for (const [id, name] of [['lore', 'Lore bookcase'], ['documents', 'Documents bookcase']]) kit.make(id, name, { face: AT[id][2], back: true }, () => { on(deskAt(id).multiply(at(0, 0, back)), () => { rows[id] = shelves(b, { w: cw, top: caseH, foot: 0.4, rows: 4, bays: 2, d: 0.32, ...spec.shelfOf }); spec.crest?.(W, cw, caseH, id); }); for (const e of [-0.6, 0, 0.6]) kit.block(...front(id, 0.32, e), 0.4); });
  const shelf = createShelf({ rows: rows.documents, style: 'tower' }); kit.on('documents', () => group.add(shelf.group)); kit.all.get('documents').shelf = shelf; const lore = fillBooks(rows.lore, 33); kit.on('lore', () => group.add(lore.mesh));
  const signs = [['documents', 'Documents'], ['lore', 'Lore Library']].map(([id, word]) => kit.on(id, () => { on(deskAt(id), () => b.box('metal', 0.72, 0.17, 0.03, { p: [0, caseH, 0.5 + back] }, 0.02)); return { ...picture(group, deskAt(id).multiply(at(0, caseH, 0.518 + back)), 0.68, 0.14, 740, { roughness: 0.4 }), id, word }; }));
  // the open book, on a stand
  const LEAN = 0.42, stand = (h, r = 1) => { if (spec.stand) spec.stand(W, h, r); else b.add('columns', lathe([[0.001, 0], [0.24 * r, 0], [0.24 * r, 0.05], [0.19 * r, 0.08], [0.17 * r, 0.12], [0.09 * r, 0.18], [0.075 * r, 0.32], [0.1 * r, h * 0.55], [0.075 * r, h * 0.8], [0.12 * r, h * 0.93], [0.15 * r, h], [0.001, h]], 32), {}); };
  kit.start('book', spec.names?.book || 'Open book on a stand', { face: AT.home[2] }); kit.block(AT.home[0], AT.home[1], 0.36); on(deskAt('home'), () => { stand(0.92); b.box('wood', 0.8, 0.035, 0.54, { p: [0, 0.985, 0], r: [LEAN, 0, 0] }, 0.012); b.box('leather', 0.72, 0.02, 0.47, { p: [0, 1.012, 0.01], r: [LEAN, 0, 0] }, 0.006); b.box('page', 0.68, 0.036, 0.44, { p: [0, 1.034, 0.018], r: [LEAN, 0, 0] }, 0.012); b.box('metal', 0.8, 0.05, 0.02, { p: [0, 0.9, 0.262], r: [LEAN, 0, 0] }, 0.008); }); const tome = pages(group, deskAt('home').multiply(tilted(0, 1.036, 0.02, LEAN - Q))); kit.end();
  // the world, on a stand of its own
  kit.start('globe', spec.names?.globe || 'Globe on a stand', { face: AT.globe[2] }); kit.block(AT.globe[0], AT.globe[1], 0.42); on(deskAt('globe'), () => { if (spec.globe) spec.globe(W); else { stand(0.76, 0.95); b.add('metal', ring(0.38, 0.02, 60, PI * 1.25), { p: [0, 1.18, 0], r: [0, 0, PI * 1.1] }); b.add('metal', ring(0.36, 0.012, 70), { p: [0, 1.18, 0], r: [Q - 0.3, 0.15, 0] }); } });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.31, 48, 32), std({ color: '#c9a07c', roughness: 0.55 })); globe.position.copy(V(0, 1.18, 0).applyMatrix4(deskAt('globe'))); globe.rotation.z = 0.4; globe.castShadow = true; group.add(globe); kit.end();
  // what tells the time: on a stand, unless the room has a clock of its own
  const { stations, add } = createStations(group, kit), P = (i, x, y, z) => V(x, y, z).applyMatrix4(deskAt(i)).toArray();
  const onIt = (id, i, what, y, w, h, wide, stood, z = 0.14, deep = 0.2) => add(id, { c: P(i, 0, y, z), size: [w, h, deep], turn: AT[i][2], stand: front(i, stood, spec.aside?.[i] || 0), pane: wide && { p: P(i, 0, y, z + deep / 2 + 0.01), r: [0, AT[i][2], 0], w: wide } }, what);
  const tells = []; W.tells = (m, r, mat = mats.dark) => tells.push(hands(group, m, r, mat));
  if (spec.clock) spec.clock(W, add); else { kit.start('clock', spec.names?.clock || 'Clock on a stand', { face: AT.clock[2] }); kit.block(AT.clock[0], AT.clock[1], 0.34); on(deskAt('clock'), () => { stand(0.92, 1.05); b.add('metal', ring(0.42, 0.045, 70), { p: [0, 1.36, 0] }); b.add('metal', cyl(0.42, 0.42, 0.07, 60), { p: [0, 1.36, -0.03], r: [Q, 0, 0] }); b.add('paper', new THREE.CircleGeometry(0.38, 60), { p: [0, 1.36, 0.012] }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box('dark', 0.013, i % 3 ? 0.04 : 0.085, 0.006, { p: [Math.sin(a) * 0.32, 1.36 + Math.cos(a) * 0.32, 0.016], r: [0, 0, -a] }, 0); } }); W.tells(deskAt('clock').multiply(at(0, 1.36, 0.022)), 0.31); kit.end(); onIt('timeline', 'clock', 'clock', 1.3, 0.95, 1.2, 1.1, round ? 1.75 : 1.35, 0, 0.3); }
  if (spec.coins) { kit.start('coins', spec.names?.coins || 'Heap of coins', { face: AT.coins[2] }); kit.block(AT.coins[0], AT.coins[1], 0.46); on(deskAt('coins'), () => spec.coins(W)); kit.end(); } else W.piece('coins', 'cointree', deskAt('coins'), { name: 'Tree of golden coins', as: { main: 'columns', second: 'gold' }, face: AT.coins[2], room: 0.42 });
  // on the walls
  const bw = round ? 1.35 : Math.min(1.8, hw - 1.35), BY = 1.62, off = AT.board[4] ?? (round ? (bw * bw) / (8 * R) + 0.02 : 0), bo = AT.banner[4] ?? (round ? 0.03 : 0);
  kit.start('board', spec.names?.board || 'Noticeboard', { put: 'wall', face: AT.board[2] }); on(deskAt('board'), () => { b.box('wood', bw + 0.1, bw * 0.6 + 0.1, 0.03, { p: [0, BY, 0.03 + off] }, 0.012); const w = bw / 2 + 0.05, h = bw * 0.3 + 0.05; for (const e of [-1, 1]) { b.box('metal', w * 2 + 0.07, 0.07, 0.05, { p: [0, BY + e * h, 0.045 + off] }, 0.018); b.box('metal', 0.07, h * 2 + 0.07, 0.05, { p: [e * w, BY, 0.045 + off] }, 0.018); } spec.frame?.(W, w, h, BY, 0.07 + off); }); const board = picture(group, deskAt('board').multiply(at(0, BY, 0.052 + off)), bw, bw * 0.6, 1600, { roughness: 0.95 }); kit.end();
  const tw = round ? 0.78 : 0.92, th = tw * 1.47; kit.start('banner', spec.names?.banner || 'Woven banner', { put: 'wall', face: AT.banner[2] }); const plateOf = picture(group, deskAt('banner').multiply(at(0, 1.6, 0.05 + bo)), tw, th, 900, { roughness: 0.9 }); on(deskAt('banner'), () => { for (const e of [-1, 1]) { rod(b, 'metal', [-tw / 2 - 0.05, 1.6 + e * (th / 2 + 0.01), 0.045 + bo], [tw / 2 + 0.05, 1.6 + e * (th / 2 + 0.01), 0.045 + bo], 0.018); for (const q of [-1, 1]) b.add('metal', ball(0.026), { p: [q * (tw / 2 + 0.06), 1.6 + e * (th / 2 + 0.01), 0.045 + bo] }); } b.box('paper', tw, th, 0.006, { p: [0, 1.6, 0.045 + bo] }, 0); }); kit.end();
  const marks = round ? [[0, 2.02], [0, 1.52], [0, 1.02]] : [[0, 2.12], [-0.21, 1.56], [0.21, 1.56]], mo = AT.badges[4] || 0; kit.start('badges', 'Three guild badges', { put: 'wall', face: AT.badges[2] }); const shields = marks.map(([x, y]) => picture(group, deskAt('badges').multiply(at(x, y, 0.05 + mo)), 0.36, 0.45, 512, { transparent: true, roughness: 0.5 })); on(deskAt('badges'), () => marks.forEach(([x, y]) => { b.add('metal', ball(0.014), { p: [x, y + 0.24, 0.05 + mo] }); if (mo > 0.06) rod(b, 'metal', [x, y + 0.24, 0], [x, y + 0.24, mo + 0.05], 0.006); })); kit.end();
  const PY = spec.plateY || HIGH + 0.3; kit.start('plate', 'Name plate', { put: 'wall', face: PI }); const plate = picture(group, door.clone().multiply(at(0, PY, 0.05)), 0.5, 0.26, 760, { roughness: 0.4 }); on(door, () => b.box('metal', 0.54, 0.3, 0.03, { p: [0, PY, 0.03] }, 0.02)); kit.end();
  if (spec.lamps) spec.lamps(W); else [[-1.9, 1.75], [1.9, 1.75]].forEach(([x, z], i) => { W.piece(`lamp${i + 1}`, 'candelabra', at(x, 0, z), { name: 'Standing candelabra', room: 0.24 }); kit.on(`lamp${i + 1}`, () => W.lamp(x, 1.9, z, 3, 5)); });

  // dust, bubbles, snow, sparks … drifting about
  const motes = [], dot = own(speck()); W.motes = ({ n = 80, size = 0.034, key = 'lights', way = 'drift', opacity = 0.6, high = 3.2, low = 0.3, wide = 0.85, speed = 1, night = 1 }) => { const g = new THREE.BufferGeometry(), seat = Array.from({ length: n }, () => [(rnd() - 0.5) * hw * 2 * wide, low + rnd() * high, (rnd() - 0.5) * hd * 2 * wide, rnd() * 9]); g.setAttribute('position', new THREE.Float32BufferAttribute(seat.flatMap(([x, y, z]) => [x, y, z]), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); group.add(p); motes.push({ p, seat, key, way, opacity, low, high, speed, night }); }; spec.air?.(W);
  const beamMat = beamPaint(), beams = []; W.beam = (A, B, dir, long) => { const m = beam(group, beamMat, V(...A), V(...B), V(...dir), long); beams.push(m); return m; }; spec.rays?.(W);

  const built = b.build(mats, TILE, kit), clear = ['glass', 'pane', 'light', 'strip', 'flame', 'haze', 'glow', 'glow2', 'ember', ...(spec.clear || [])]; built.userData.meshes.forEach((o) => { if (clear.includes(o.name)) return; o.castShadow = o.name !== 'floor'; o.receiveShadow = true; }); group.add(built);

  // ── what can be used ──
  add('home', { c: P('home', 0, 1.02, 0.02), size: [0.84, 0.36, 0.6], turn: AT.home[2], stand: front('home', 1.35), pane: { p: P('home', 0, 1.09, 0.04), r: [LEAN - Q, AT.home[2], 0], w: 0.74 } }, 'book');
  const [guide, said] = spec.guide(W); add('librarian', said, guide);
  onIt('lore', 'lore', 'lore', 1.15, cw, caseH, 1.7, 1.9, 0.34, 0.5); onIt('documents', 'documents', 'documents', 1.15, cw, caseH, 1.7, 1.9, 0.34, 0.5); onIt('boards', 'board', 'board', BY, bw + 0.1, bw * 0.6 + 0.1, bw, 1.8, 0.1 + off); onIt('taxonomy', 'banner', 'banner', 1.6, tw + 0.1, th + 0.1, 1.15, 1.8, 0.1 + bo); onIt('careers', 'badges', 'badges', round ? 1.52 : 1.83, round ? 0.45 : 0.85, round ? 1.5 : 1.15, 0.95, 1.7, 0.14 + mo);
  onIt('economy', 'coins', 'coins', 0.95, 0.9, 1.5, 1.0, 1.7, 0.1, 0.8); add('map', { c: P('globe', 0, 1.18, 0), size: [0.95, 0.95, 0.95], stand: front('globe', 1.55), pane: { p: P('globe', 0, 1.2, 0.46), r: [0, AT.globe[2], 0], w: 0.95 } }, 'globe');
  add('room', { c: [0, PY, hd - 0.05], size: [0.6, 0.34, 0.14], stand: [0, hd - 1.9] }, 'plate'); add('door', { c: [0, HIGH / 2, hd + 0.02], size: [DOOR + 0.05, HIGH, 0.2], stand: [0, hd - 1.15] });

  let content = {}, design = null, image = null, turn = 0, dead = false, t = 0; const hung = ownPicture((i) => { image = i; redraw(); }), draw = spec.drawBoard || drawNotices;
  const redraw = () => { if (!design) return; const d = { frame: design.wood, cloth: design.accent, bloom: design.accent, leaf: '#6f8f4c', rug: design.fabric, ...design }; drawTome(tome, kit.shows('book', content.home), d); draw(board, kit.shows('board', content.boards), d); drawBanner(plateOf, content.taxonomy, d, image); shields.forEach((s, i) => drawShield(s, i, d)); signs.forEach((s) => drawSign(s, content[s.id]?.title || s.word, d)); shelf.set(content.documents?.docs || [], d); drawPlate(plate, content.room?.plate?.[0] || 'Control Room', content.room?.plate?.[1] || '', d); };
  const DIRECT = { wall: 'walls', panel: 'panel', columns: 'columns', floor: 'floor', wood: 'wood', metal: 'metal', shell: 'shell', gold: 'gold', seat: 'seats', fabric: 'fabric', cloth: 'cloth', rug: 'rug', leaf: 'leaf', accent: 'accent' }, LIFT = { wall: 1.15, floor: 1.12, wood: 1.2, seat: 1.25, fabric: 1.2, cloth: 1.2, rug: 1.25, leaf: 1.15 };
  const hq = spec.home || {}, start = { x: 0, z: hd - 0.75, yaw: 0, pitch: 0.06, ...(typeof hq === 'function' ? hq(W) : hq) }, ahead = { x: 0, z: 1.2, yaw: 0, pitch: 0.12, ...(spec.front?.(W) || {}) };
  return kit.finish({
    group, stations, shadows: true, shine: spec.shine ?? 0.36, floor: built.children.find((m) => m.name === 'floor'), home: start, front: ahead, bounds: { x: hw - 0.5, z0: -hd + 0.5, z1: hd - 0.5 }, spots: spec.spots?.(W) || (round ? [[-2.9, 2.6], [2.9, 2.6], [3.35, 0.0]] : [[-hw + 0.8, -1.4], [hw - 0.8, -1.0], [hw - 0.95, -2.5]]), dial: AT.dial, blocks: kit.blocks,
    keep(me) { if (round) { const r = Math.hypot(me.x, me.z), max = R - 0.55; if (r > max) { me.x *= max / r; me.z *= max / r; } } else { me.x = clamp(me.x, -hw + 0.5, hw - 0.5); me.z = clamp(me.z, -hd + 0.5, hd - 0.5); } },
    targets: () => hitsOf(stations, content, { documents: [shelf.target] }), setContent(next) { content = next; redraw(); }, shelved: () => shelf.count(),
    async setPlanet(world, maps) { const mine = ++turn; try { const c = await bodyCanvas(world, maps); if (dead || mine !== turn) return; globe.material.map?.dispose(); globe.material.map = canvasTexture(c); globe.material.color.set('#fff'); globe.material.needsUpdate = true; } catch (err) { console.warn('globe not drawn', err); } },
    setDesign(d) {
      design = d; const C = (h) => new THREE.Color(h), warm = C(d.lights), k = Number(d.bright) || 1, dark = isNight(d.time), lit = (h, v) => C(h).multiplyScalar(v);
      mats.pane.color.setScalar(dark ? 0.08 : 0.8); mats.glass.opacity = dark ? 0.07 : 0.2;
      for (const [m, key] of Object.entries(DIRECT)) if (d[key] && mats[m].color) mats[m].color.copy(lit(d[key], LIFT[m] || 1)); if (!d.panel) mats.panel.color.copy(mixed(d.walls, '#ffffff', 0.15)); if (!d.columns) mats.columns.color.copy(mixed(d.panel || d.walls, '#ffffff', 0.12)); if (!d.shell) mats.shell.color.set(d.metal); if (!d.cloth) mats.cloth.color.set(d.accent); if (!d.rug) mats.rug.color.set(d.fabric);
      mats.top.color.copy(lit(d.wood, 1.3)); mats.paper.color.copy(lit(d.paper, 0.95)); mats.page.color.copy(lit(d.paper, 0.84)); mats.leather.color.copy(mixed(d.seats, '#2a1612', 0.4)); if (!d.leaf) mats.leaf.color.set('#6f8f4c'); for (const m of ['petal', 'bloom']) { mats[m].color.set(d.bloom || d.accent); mats[m].emissive.set(d.bloom || d.accent); }
      const wet = d.water || '#4fb0d0'; mats.water.color.copy(lit(wet, 0.7)); mats.water.emissive.set(wet); mats.water.emissiveIntensity = dark ? 0.8 : 0.4; mats.strip.color.copy(warm.clone().multiplyScalar(1.6 * k)); mats.light.color.copy(warm.clone().lerp(C('#fff'), 0.3).multiplyScalar(2 * k)); mats.flame.color.copy(mats.light.color); mats.ember.color.copy(mixed(d.glow || d.lights, '#ff5a1e', 0.3).multiplyScalar(1.4 * k)); mats.haze.color.copy(warm);
      mats.glow.color.copy(C(d.glow || d.lights).lerp(C('#fff'), 0.08).multiplyScalar(1.5 * k)); mats.glow2.color.copy(C(d.glow2 || d.glow || d.accent).lerp(C('#fff'), 0.08).multiplyScalar(1.5 * k));
      lights.forEach((l) => { l.color.copy(C(d[l.userData.key] || d.lights).lerp(C('#fff'), l.userData.key === 'lights' ? 0.12 : 0.2)); l.intensity = l.userData.k * k * (dark ? 1.35 : 1); l.userData.now = l.intensity; }); const [tint, power] = SUN[d.time] || SUN.day; beamMat.uniforms.tint.value.set(tint); beamMat.uniforms.power.value = power * (spec.ray || 0.9);
      motes.forEach((m) => { m.p.material.color.copy(mixed(d[m.key] || d.lights, '#ffffff', 0.15)); m.p.material.opacity = m.opacity * (dark ? m.night : 1); });
      lore.paint([d.panel || d.walls, d.metal, d.accent, d.paper, d.seats, d.fabric].map((c) => mixed(c, '#3a2424', 0.25))); stations.forEach((s) => placesOf(s).forEach((q) => q.halo?.material.color.copy(warm))); paint.forEach((f) => f(d, { C, mixed, lit, dark, k, warm })); redraw(); hung.show(d.banner === 'own' ? d.banner_picture || '' : '');
    },
    setPolish(yes) { beams.forEach((m) => { m.visible = yes; }); motes.forEach((m) => { m.p.visible = yes; }); }, highlight(id, w, now, doc) { shelf.hover(doc); stations.forEach((s, k) => { s.halo.material.opacity = k === id && !doc ? (k === 'documents' ? 0.14 : k === 'librarian' ? 0.2 : 0.34) : 0; }); },
    update(dt, still) {
      tells.forEach((f) => f()); shelf.update(dt, still); if (still) return; t += dt; globe.rotation.y = t * 0.08; move.forEach((f) => f(dt, t));
      motes.forEach(({ p, seat, way, low, high, speed }) => { const a = p.geometry.attributes.position; seat.forEach(([x, y, z, f], i) => { const s = t * speed, up = way === 'rise' ? s * (0.12 + (f % 1) * 0.16) : way === 'fall' ? -s * (0.1 + (f % 1) * 0.12) : 0; a.setXYZ(i, x + Math.sin(s * 0.23 + f) * 0.3, up ? low + ((((y - low + up) % high) + high) % high) : y + Math.sin(s * 0.31 + f * 2) * 0.3, z + Math.cos(s * 0.19 + f) * 0.3); }); a.needsUpdate = true; });
    },
    dispose() { dead = true; hung.stop(); shelf.dispose(); freeAll(group, mats, loose); beamMat.dispose(); },
  });
}

// ── things several of them have ──
// A round wall with its windows and its doorway. holes: [{ a: the angle of its middle, w, lo, hi, form, … }]
export { dressHole, skin, doorOf };
// The doorway's own moulding, and the thickness of the wall in it
function doorOf(W, o = {}) { const put = flatWall(at(0, 0, W.hd, PI)); dressHole(W.b, put, { ...W.doorway, u: 0 }, { deep: 0.3, glass: '', jamb: 'panel', frame: 'metal', thick: 0.055, ...o }); }
// A bench seat with cushions: w wide, facing +z
export function bench(b, w, { mat = 'seat', leg = 'wood', back = 0.5 } = {}) { b.box(leg, w, 0.16, 0.6, { p: [0, 0.14, 0] }, 0.02); b.box(mat, w - 0.04, 0.16, 0.6, { p: [0, 0.34, 0.01] }, 0.07); if (back) { b.box(leg, w, back + 0.45, 0.07, { p: [0, (back + 0.45) / 2, -0.32] }, 0.02); b.box(mat, w - 0.1, back, 0.14, { p: [0, 0.45 + back / 2, -0.23], r: [-0.08, 0, 0] }, 0.06); } }
// Coins lying in a heap: → a list for W.many. at: middle, r: how wide, h: how high
export function heapOfCoins(rnd, [x, y, z], r, h, n) { return Array.from({ length: n }, () => { const a = rnd() * TAU, q = Math.sqrt(rnd()), up = h * (1 - q ** 1.4); return [[x + Math.cos(a) * q * r, y + up + rnd() * 0.03, z + Math.sin(a) * q * r], [(rnd() - 0.5) * 1.1, rnd() * TAU, (rnd() - 0.5) * 1.1], 0.75 + rnd() * 0.55, 0.75 + rnd() * 0.45]; }); }
export const coinShape = () => new THREE.CylinderGeometry(0.034, 0.034, 0.007, 12);
export { tube };
