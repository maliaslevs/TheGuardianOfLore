import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';
import { Builder } from './builder';
import { buildPiece, createPaints, tonesOf } from './decor';
import { readable } from './inside/skins';
import { sheet } from './officeArt';
import { UNIVERSE_ART, universeHues } from './universeArt';

// A universe has things a planet hasn't, so its room gets three more objects:
// a telescope (out into space), a lectern (languages) and an easel (images).
// Each kind of room has them in its own way (universeArt.js); an office has these here.
//   addUniverse(room, theme): they stand at room.spots = [[x, z], [x, z], [x, z]]
const face = (f, px) => `${hasBold(f) ? 700 : 400} ${px}px ${f}`;
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };

// An open book: the languages' names on the right, strange letters on the left.
// slab: written across one sheet, without the shadows of a book's pages
function drawLanguages({ c, tex }, s, d, paper, ink, slab) {
  const x = c.getContext('2d'), W = c.width, H = c.height, m = W / 2, k = d.font_size || 1; x.fillStyle = paper; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, 0); (slab ? [[0, 0], [1, 0]] : [[0, 0.22], [0.05, 0], [0.45, 0], [0.5, 0.45], [0.55, 0], [0.95, 0], [1, 0.22]]).forEach(([a, v]) => g.addColorStop(a, `rgba(50,34,14,${v})`)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = x.fillStyle = ink; x.lineCap = 'round'; x.lineWidth = 5; let n = 7; const r = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const px = W * 0.075 + i * W * 0.064, py = H * 0.16 + j * H * 0.115, q = W * 0.02; x.beginPath(); x.moveTo(px + r() * q, py - q); for (let t = 0; t < 2 + Math.floor(r() * 2); t++) x.quadraticCurveTo(px + r() * q * 2, py + (r() - 0.5) * q * 2, px + r() * q * 1.6, py + (r() - 0.3) * q); x.stroke(); if (r() < 0.4) { x.beginPath(); x.arc(px + q * 0.8, py + q * 1.3, 4, 0, 7); x.fill(); } }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = face(d.font_title, 62 * k); x.fillText(fit(x, s?.title || 'Languages', m * 0.84), m * 1.5, H * 0.17); x.fillRect(m * 1.22, H * 0.205, m * 0.56, 3);
  x.font = `400 ${42 * k}px ${d.font_text}`; (s?.lines?.length ? s.lines : [s?.stat || '']).slice(0, Math.floor(7 / k)).forEach((l, i) => x.fillText(fit(x, l, m * 0.82), m * 1.5, H * 0.32 + i * H * 0.088 * k)); tex.needsUpdate = true;
}
// The newest picture in the library, or a landscape waiting to be finished.
function drawCanvas({ c, tex }, d, paper, picture) {
  const x = c.getContext('2d'), W = c.width, H = c.height; x.fillStyle = '#efe7d6'; x.fillRect(0, 0, W, H);
  if (picture) { const k = Math.max(W / picture.width, H / picture.height), w = picture.width * k, h = picture.height * k; x.drawImage(picture, (W - w) / 2, (H - h) / 2, w, h); }
  else {
    const g = x.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, '#6f8fb8'); g.addColorStop(1, '#f2cfa4'); x.fillStyle = g; x.fillRect(0, 0, W, H * 0.7); x.fillStyle = '#fff0cf'; x.beginPath(); x.arc(W * 0.68, H * 0.42, W * 0.07, 0, 7); x.fill();
    [['#8d93a8', 0.52, 0.12, 5], ['#6b7f78', 0.62, 0.07, 9], ['#4c6650', 0.74, 0.05, 13]].forEach(([col, y, a, f], i) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let q = 0; q <= 40; q++) x.lineTo((q / 40) * W, H * (y - Math.abs(Math.sin((q / 40) * f + i)) * a)); x.lineTo(W, H); x.fill(); });
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? '255,250,235' : '40,46,60'},.07)`; x.fillRect((i * 137.5) % W, (i * 71.3) % H, 26, 5); }
  }
  tex.needsUpdate = true;
}

export function addUniverse(room, theme) {
  const kit = room.furniture, paints = createPaints(), body = new Map(), box = new THREE.MeshBasicMaterial({ visible: false }), home = room.home || { x: 0, z: 5.2 }, glow = room.stations.get('lore')?.halo || room.stations.get('door')?.halo;
  const book = sheet(0.56, 0.38, 1024), art = sheet(0.78, 0.6, 1024), bookSkin = new THREE.MeshStandardMaterial({ map: book.tex, roughness: 0.9 }), artSkin = new THREE.MeshStandardMaterial({ map: art.tex, roughness: 0.75 });
  const art3 = UNIVERSE_ART[theme], nameOf = (k, usual) => art3?.[k][0] || usual; let hues = {};
  // this style's own shapes in its own paints, or null for the usual ones
  const own = (k, t) => { if (!art3) return null; const q = new Builder(), all = { ...t }; art3[k][1](q); for (const [n, [, c]] of Object.entries(hues)) all[n] = c; return q.build(Object.fromEntries(Object.keys(q.parts).map((n) => [n, paints.get(hues[n]?.[0] || n, all[n] || '#b8aa98')])), { wood: 0.8, fabric: 0.35 }); };
  const put = (id, piece, name, [X, Z], tall, wide, back, make) => {
    const g = new THREE.Group(); g.position.set(X, 0, Z); g.rotation.y = Math.atan2(home.x - X, home.z - Z); const shapes = new THREE.Group(); g.add(shapes); body.set(id, { g: shapes, make });
    const hit = new THREE.Mesh(new THREE.BoxGeometry(wide, tall, wide), box), halo = glow ? new THREE.Sprite(glow.material.clone()) : null; hit.position.set(X, tall / 2, Z); hit.rotation.y = g.rotation.y; hit.userData.station = id; if (halo) { halo.position.set(X, tall * 0.8, Z); halo.scale.setScalar(1.3); halo.material.opacity = 0; halo.userData.halo = true; }
    const dx = Math.sin(g.rotation.y), dz = Math.cos(g.rotation.y), w = wide / 2;
    kit.start(piece, name, { face: g.rotation.y, at: [X, 0, Z], box: new THREE.Box3(new THREE.Vector3(-w, 0, -w), new THREE.Vector3(w, tall, w)) }); room.group.add(g, hit); if (halo) room.group.add(halo); kit.block(X, Z, w + 0.16);
    const at = kit.place(id, { hit, halo, stand: new THREE.Vector3(X + dx * back, 0, Z + dz * back), look: new THREE.Vector3(X, tall * 0.78, Z) }); kit.end(); return { g, hit, X, Z, dx, dz, at };
  };
  // the page each one opens is shown on it, so it needs a place in the room
  const page = (id, piece, { X, Z, g, at }, y, z, tilt, w) => { const holder = new THREE.Object3D(); holder.position.set(X + Math.sin(g.rotation.y) * z, y, Z + Math.cos(g.rotation.y) * z); holder.rotation.set(tilt, g.rotation.y, 0, 'YXZ'); Object.assign(at, { holder, w, h: w / 1.68 }); kit.on(piece, () => room.group.add(holder)); room.stations.set(id, { ...at, at, places: [at] }); };
  const [a, b, c] = room.spots;
  const S = put('hatch', 'telescope', nameOf('sky', 'Telescope'), a, 1.7, 0.7, 1.3, (t) => { const mine = own('sky', t); if (mine) return [mine]; const q = buildPiece('telescope', {}, t, paints); q.rotation.y = Math.PI; q.scale.setScalar(1.12); q.userData.shared = true; return [q]; });
  const L = put('languages', 'lectern', nameOf('book', 'Languages lectern'), b, 1.35, 0.6, 1.15, (t) => {
    const face2 = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.37), bookSkin); face2.position.set(0, 1.128, 0.008); face2.rotation.x = 0.5 - Math.PI / 2; const mine = own('book', t); if (mine) return [mine, face2];
    const q = new Builder(), V2 = (x, y) => new THREE.Vector2(x, y); q.add('wood', new THREE.LatheGeometry([V2(0.001, 0), V2(0.2, 0), V2(0.2, 0.05), V2(0.13, 0.08), V2(0.05, 0.16), V2(0.042, 0.5), V2(0.062, 0.56), V2(0.042, 0.62), V2(0.04, 0.95), V2(0.09, 1.02), V2(0.001, 1.02)], 24), {});
    q.box('wood', 0.62, 0.03, 0.46, { p: [0, 1.08, 0], r: [0.5, 0, 0] }, 0.01).box('wood', 0.62, 0.05, 0.03, { p: [0, 1.0, 0.215], r: [0.5, 0, 0] }, 0.008); for (const s of [-1, 1]) q.box('paper', 0.27, 0.02, 0.38, { p: [s * 0.137, 1.106, 0], r: [0.5, 0, s * 0.05] }, 0.006); q.box('fabric', 0.58, 0.008, 0.4, { p: [0, 1.094, 0], r: [0.5, 0, 0] }, 0.003);
    return [q.build({ wood: paints.get('wood', t.wood), paper: paints.get('paper', t.paper), fabric: paints.get('fabric', t.fabric) }, { wood: 0.8, fabric: 0.35 }), face2];
  });
  const E = put('images', 'easel', nameOf('art', 'Easel'), c, 1.7, 0.9, 1.5, (t) => {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.6), artSkin); pic.position.set(0, 1.132, 0.0155); pic.rotation.x = -0.13; const mine = own('art', t); if (mine) return [mine, pic];
    const q = new Builder(), wood = 'wood', leg = (x0, z0, x1, z1, y1) => { const A = new THREE.Vector3(x0, 0, z0), B = new THREE.Vector3(x1, y1, z1), D = B.clone().sub(A); q.add(wood, new THREE.CylinderGeometry(0.016, 0.02, D.length(), 8), new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1))); };
    leg(-0.36, 0.12, -0.05, -0.12, 1.68); leg(0.36, 0.12, 0.05, -0.12, 1.68); leg(0, -0.5, 0, -0.14, 1.6); q.box(wood, 0.74, 0.03, 0.06, { p: [0, 0.8, 0.04] }, 0.006).box(wood, 0.34, 0.025, 0.03, { p: [0, 0.4, 0.05] }, 0.005).box('paper', 0.8, 0.62, 0.025, { p: [0, 1.13, 0.0], r: [-0.13, 0, 0] }, 0.004);
    return [q.build({ wood: paints.get('wood', t.wood), paper: paints.get('paper', '#e9e0cc') }, { wood: 0.8 }), pic];
  });
  page('languages', 'lectern', L, 1.13, 0.02, 0.5 - Math.PI / 2 + 0.25, 0.6); page('images', 'easel', E, 1.14, 0.03, -0.13, 0.9);
  room.stations.set('hatch', { ...S.at, at: S.at, places: [S.at] }); kit.finish(room);

  let tones = '', content = {}, design = null, picture = null, src = '', dead = false; const { setDesign, setContent, dispose } = room;
  const clear = (g) => { for (const o of [...g.children]) { g.remove(o); if (!o.userData.shared) o.traverse((m) => m.geometry?.dispose()); } };
  const write = () => { if (!design) return; const t = tonesOf(design, theme); const slab = art3?.slab && hues[art3.slab]?.[1], sheetOf = slab || t.paper; drawLanguages(book, content.languages, design, sheetOf, slab ? readable(t.ink, slab, t.ink, 5) : t.ink, !!slab); drawCanvas(art, design, t.paper, picture); };
  room.setDesign = (d) => {
    design = d; setDesign(d); const t = tonesOf(d, theme); hues = universeHues(theme, d); const key = JSON.stringify([t, hues]);
    if (key !== tones) { tones = key; body.forEach(({ g, make }) => { clear(g); g.add(...make(t)); g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); }); } write();
  };
  room.setContent = (next) => {
    content = next; setContent(next); write(); const url = next.images?.picture || ''; if (url === src) return; src = url; picture = null; if (!url) { write(); return; }
    const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { if (dead || src !== url) return; picture = img; write(); }; img.src = url; // if it can't be read, the landscape stays
  };
  room.dispose = () => { dead = true; paints.dispose(); [book.tex, art.tex, bookSkin, artSkin, box].forEach((o) => o.dispose()); dispose(); };
  return room;
}
