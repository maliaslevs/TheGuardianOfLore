import * as THREE from 'three';
import { Builder } from '../builder';
import { chartOf, spotAt } from '../chart';

// A table to lay your maps on: continents, kingdoms, towns and floorplans.
// Kept as decor: { k: 'maptable', sh: shape of its top, st: what it stands on, w, dp, ht: its size,
//   c: wood colour, d: metal colour, pp: the paper, ft: the lettering, cn: how many candles,
//   lt: where its little lights are, lc: their colour, or: 0 without brass ornaments,
//   ms: [{ m: map id, fl: floor (of a building), x, y: where on the table (metres from its middle), r: turn, w: its longest side }] }
export const MAP_TABLE = 'maptable', MOST_MAPS = 8;
export const TOPS = [['rect', 'Rectangular'], ['round', 'Round or oval']];
export const STANDS = [['turned', 'Turned legs'], ['trestle', 'Trestles'], ['pedestal', 'Carved pedestal'], ['solid', 'Solid base']];
export const LIGHTINGS = [['both', 'Round the edge and on the maps'], ['edge', 'Round the edge'], ['maps', 'On the places of the maps'], ['none', 'None']];
const USUAL = { sh: 'rect', st: 'turned', w: 2.2, dp: 1.4, ht: 0.86, pp: 'old', cn: 4, lt: 'both', lc: '#ffb347', or: 1 };
export const tableOpt = (it, k) => it[k] ?? USUAL[k];
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, a, b, usual) => (Number.isFinite(v) ? clamp(v, a, b) : usual);
export const tableSize = (it) => [num(it.w, 0.8, 6, USUAL.w), num(it.dp, 0.6, 4, USUAL.dp), num(it.ht, 0.4, 1.3, USUAL.ht)];
export const sheetsOf = (it) => (Array.isArray(it.ms) ? it.ms.filter((q) => q?.m).slice(0, MOST_MAPS) : []);
const candlesOf = (it) => Math.round(num(it.cn, 0, 6, USUAL.cn));

// what the rest of the app wants to know about any piece
export const tableAbout = (it) => { const n = candlesOf(it), lit = tableOpt(it, 'lt') !== 'none', glow = tableOpt(it, 'pp') === 'light' && sheetsOf(it).length; return { name: 'Map table', main: 'wood', top: true, ...(n || lit || glow ? { light: [0, tableSize(it)[2] + 0.95, 0, 0.55 + n * 0.3 + (lit ? 0.35 : 0) + (glow ? 0.4 : 0)] /* high enough to light all of it evenly */ } : {}) }; };

// Lays maps out side by side, each as large as will fit. ratio(sheet) → its width over its height
export function arrange(it, list, ratio = () => 1.2) {
  const [W, D] = tableSize(it), k = tableOpt(it, 'sh') === 'round' ? 0.72 : 1, edge = candlesOf(it) ? 0.17 : 0.08, w = W * k - edge * 2 * k, d = D * k - 0.14 * k, n = list.length; let best = null;
  for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), cw = w / cols - 0.03, ch = d / rows - 0.03, size = list.map((q) => { const a = ratio(q), sw = Math.min(cw, ch * a); return Math.max(sw, sw / a); }), least = Math.min(...size); if (!best || least > best.least) best = { least, size, cols, rows }; }
  const r2 = (v) => Math.round(v * 100) / 100; return list.map((q, i) => { const row = Math.floor(i / best.cols), inRow = Math.min(best.cols, n - row * best.cols), col = i - row * best.cols; return { ...q, x: r2(((col + 0.5) / inRow - 0.5) * w * (inRow / best.cols)), y: r2(((row + 0.5) / best.rows - 0.5) * d), r: 0, w: Math.max(0.2, Math.floor(best.size[i] * 100) / 100) }; });
}

const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
function legs(b, st, W, D, H, round) {
  const x = (W / 2) * (round ? 0.62 : 1) - (round ? 0 : 0.14), z = (D / 2) * (round ? 0.62 : 1) - (round ? 0 : 0.14), T = H - 0.055;
  if (st === 'solid') { const w = W * (round ? 0.6 : 0.84), d = D * (round ? 0.6 : 0.78); b.box('wood', w, T - 0.08, d, { p: [0, T / 2 + 0.04, 0] }, 0.012); b.box('wood', w + 0.08, 0.09, d + 0.08, { p: [0, 0.045, 0] }, 0.02); b.box('metal', w + 0.012, 0.014, d + 0.012, { p: [0, 0.1, 0] }, 0.004); const n = Math.max(2, Math.round(w / 0.55)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const pw = w / n; b.box('wood', pw - 0.1, T - 0.3, 0.02, { p: [(i + 0.5) * pw - w / 2, T / 2 + 0.05, s * (d / 2 + 0.006)] }, 0.008); b.add('metal', new THREE.SphereGeometry(0.014, 12, 8), { p: [(i + 0.5) * pw - w / 2, T / 2 + 0.05, s * (d / 2 + 0.022)] }); } return; }
  if (st === 'pedestal') { const n = W / D > 1.45 ? 2 : 1, k = T / 0.8; for (let i = 0; i < n; i++) { const px = n === 1 ? 0 : (i - 0.5) * W * 0.5; b.add('wood', lathe([[0.001, 0.1], [0.12, 0.1], [0.14, 0.16], [0.08, 0.22], [0.07, 0.28], [0.13, 0.4], [0.14, 0.48], [0.07, 0.6], [0.06, 0.64], [0.12, 0.7], [0.2, 0.76], [0.2, 0.8], [0.001, 0.8]].map(([r, y]) => [r, y * k]), 36), { p: [px, 0, 0] }); b.add('metal', new THREE.TorusGeometry(0.078, 0.01, 8, 32), { p: [px, 0.22 * k, 0], r: [Math.PI / 2, 0, 0] });
    for (let q = 0; q < 4; q++) { const a = q * (Math.PI / 2) + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), R = Math.min(D * 0.36, 0.5); b.add('wood', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.05, 0.24], [R * 0.45, 0.22], [R * 0.8, 0.07], [R, 0.04]].map(([r, y]) => new THREE.Vector3(px + c * r, y, s * r))), 18, 0.036, 8), {}); b.add('metal', new THREE.SphereGeometry(0.045, 14, 10), { p: [px + c * R, 0.042, s * R] }); } } return; }
  if (st === 'trestle') { for (const s of [-1, 1]) { for (const f of [-1, 1]) b.box('wood', 0.08, T * 1.03, 0.09, { p: [s * x * 0.86, T / 2, f * z * 0.55], r: [f * -0.24 * Math.min(1, D), 0, 0] }, 0.012); b.box('wood', 0.11, 0.08, z * 1.7, { p: [s * x * 0.86, T - 0.04, 0] }, 0.014); b.box('wood', 0.07, 0.07, z * 1.25, { p: [s * x * 0.86, 0.24, 0] }, 0.012); } b.box('wood', x * 1.72 + 0.24, 0.09, 0.05, { p: [0, 0.27, 0] }, 0.01); for (const s of [-1, 1]) b.box('metal', 0.03, 0.12, 0.07, { p: [s * (x * 0.86 + 0.07), 0.27, 0] }, 0.006); return; }
  const k = T / 0.8; for (const s of [-1, 1]) for (const f of [-1, 1]) { b.add('wood', lathe([[0.001, 0], [0.034, 0], [0.042, 0.03], [0.03, 0.07], [0.045, 0.1], [0.05, 0.13], [0.028, 0.17], [0.036, 0.3], [0.05, 0.44], [0.034, 0.56], [0.052, 0.59], [0.052, 0.63], [0.036, 0.65], [0.001, 0.65]].map(([r, y]) => [r, y * k]), 24), { p: [s * x, 0, f * z] }); b.box('wood', 0.1, 0.17 * k, 0.1, { p: [s * x, T - 0.085 * k, f * z] }, 0.01); b.add('metal', cyl(0.045, 0.04, 0.03), { p: [s * x, 0.015, f * z] }); }
  for (const s of [-1, 1]) { b.box('wood', x * 2, 0.12, 0.03, { p: [0, T - 0.07, s * z] }, 0.008); b.box('wood', 0.03, 0.12, z * 2, { p: [s * x, T - 0.07, 0] }, 0.008); }
}
// round the edge of the top, a little way in → points [x, z]
const rimOf = (W, D, round, inset, step) => { const a = W / 2 - inset, c = D / 2 - inset; if (round) { const n = Math.max(12, Math.round((Math.PI * (a + c)) / step)); return Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * a, Math.sin((i / n) * TAU) * c]); } const out = []; for (const [x0, z0, x1, z1] of [[-a, -c, a, -c], [a, -c, a, c], [a, c, -a, c], [-a, c, -a, -c]]) { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]); } return out; };
const candle = (b, x, y, z, h) => {
  b.add('metal', lathe([[0.001, 0], [0.052, 0], [0.055, 0.008], [0.03, 0.02], [0.012, 0.035], [0.017, 0.05], [0.01, 0.07], [0.012, 0.1], [0.024, 0.115], [0.026, 0.122], [0.001, 0.122]], 22), { p: [x, y, z] }); b.add('wax', cyl(0.0115, 0.013, h, 14), { p: [x, y + 0.122 + h / 2, z] }); b.add('wax', new THREE.SphereGeometry(0.0045, 8, 6), { p: [x + 0.012, y + 0.122 + h * 0.7, z], s: [0.7, 2.6, 0.7] });
  b.add('flame', new THREE.SphereGeometry(0.0095, 10, 8), { p: [x, y + 0.122 + h + 0.02, z], s: [0.85, 2.1, 0.85] }); return [x, y + 0.122 + h + 0.02, z];
};
const weight = (b, x, y, z, kind) => {
  if (kind % 3 === 0) { b.add('metal', cyl(0.014, 0.02, 0.012, 6), { p: [x, y + 0.006, z] }); b.add('metal', lathe([[0.001, 0.012], [0.011, 0.012], [0.006, 0.055], [0.001, 0.066]], 4), { p: [x, y, z] }); }
  else if (kind % 3 === 1) { b.add('metal', lathe([[0.001, 0], [0.022, 0], [0.022, 0.005], [0.008, 0.012], [0.006, 0.02], [0.001, 0.02]], 20), { p: [x, y, z] }); b.add('metal', new THREE.SphereGeometry(0.0145, 16, 12), { p: [x, y + 0.032, z] }); }
  else { b.add('metal', new THREE.TorusGeometry(0.02, 0.0045, 8, 24), { p: [x, y + 0.0045, z], r: [Math.PI / 2, 0, 0] }); b.add('metal', lathe([[0.001, 0], [0.016, 0], [0.017, 0.012], [0.009, 0.018], [0.01, 0.028], [0.001, 0.032]], 20), { p: [x, y, z] }); }
};
const softDot = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.25, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); };

const cover = (p, q) => { const c = Math.cos(q.r || 0), n = Math.sin(q.r || 0), dx = p[0] - q.x, dz = p[1] - q.y; return Math.abs(dx * c - dz * n) < q.hw && Math.abs(dx * n + dz * c) < q.hh; };
// The table, and its maps as soon as they are drawn.
//   textures: where the maps' pictures are kept from one building of the table to the next (a Map) · own(o): something to be thrown away with it
//   alive(): is it still wanted? · onMaps(meshes): some have been laid on it · far: seen from another room, so drawn smaller
// → { group, box, sheets }
export function buildMapTable(it, { tones, paints, own, font, textures = null, alive = () => true, onMaps = () => {}, far = false }) {
  const [W, D, H] = tableSize(it), round = tableOpt(it, 'sh') === 'round', b = new Builder(), group = new THREE.Group(), n = candlesOf(it), lt = tableOpt(it, 'lt'), hue = tableOpt(it, 'lc'), brass = it.d || tones.gold, list = sheetsOf(it), sheets = [], look = tableOpt(it, 'pp'), glowing = [];
  if (round) { const s = [W, 1, D]; b.add('wood', cyl(0.5, 0.488, 0.05, 64), { p: [0, H - 0.025, 0], s }); b.add('metal', new THREE.TorusGeometry(0.4985, 0.0045, 8, 90), { p: [0, H - 0.027, 0], r: [Math.PI / 2, 0, 0], s: [W, D, 1] }); }
  else { b.box('wood', W, 0.05, D, { p: [0, H - 0.025, 0] }, 0.012); b.box('metal', W + 0.004, 0.012, D + 0.004, { p: [0, H - 0.027, 0] }, 0.003); for (const s of [-1, 1]) for (const f of [-1, 1]) b.box('metal', 0.075, 0.056, 0.075, { p: [s * (W / 2 - 0.035), H - 0.0255, f * (D / 2 - 0.035)] }, 0.008); }
  legs(b, tableOpt(it, 'st'), W, D, H, round);
  // candles at the corners, then along the sides
  const cx = (W / 2) * (round ? 0.66 : 1) - (round ? 0 : 0.1), cz = (D / 2) * (round ? 0.66 : 1) - (round ? 0 : 0.1), spots = round ? Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + ((i + 0.5) / Math.max(1, n)) * TAU; return [Math.cos(a) * (W / 2 - 0.1), Math.sin(a) * (D / 2 - 0.1)]; }) : [[-cx, -cz], [cx, -cz], [cx, cz], [-cx, cz], [0, -cz - 0.02], [0, cz + 0.02]].slice(0, n);
  spots.forEach(([x, z], i) => { glowing.push([...candle(b, x, H, z, [0.13, 0.09, 0.07, 0.11, 0.1, 0.06][i]), 0.2]); });
  if (tableOpt(it, 'or') && !far) { // a bowl and a pair of dividers, where the candles leave room
    const bx = round ? W * 0.3 : cx - 0.16, bz = round ? -D * 0.22 : -cz; if (W > 1.3) { b.add('metal', lathe([[0.001, 0.004], [0.026, 0], [0.028, 0.008], [0.05, 0.022], [0.062, 0.042], [0.065, 0.046], [0.058, 0.044], [0.045, 0.026], [0.001, 0.014]], 30), { p: [bx, H, bz] }); const px = -bx, pz = bz; for (const s of [-1, 1]) b.add('metal', cyl(0.0035, 0.001, 0.13, 8), { p: [px + s * 0.018, H + 0.006, pz], r: [Math.PI / 2, 0, s * 0.27] }); b.add('metal', new THREE.SphereGeometry(0.009, 12, 8), { p: [px, H + 0.008, pz - 0.064] }); }
  }
  if (lt === 'both' || lt === 'edge') { // a string of little lights
    const pts = rimOf(W, D, round, 0.028, far ? 0.2 : 0.085); pts.forEach(([x, z], i) => { b.add('glow', new THREE.IcosahedronGeometry(0.0062, 1), { p: [x, H + 0.0065, z] }); glowing.push([x, H + 0.0065, z, 0.075]); if (i % 2) return; const [u, v] = pts[(i + 1) % pts.length], [e, f] = pts[(i + 2) % pts.length]; if (!far) b.add('wire', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, z], [u, v], [e, f]].map(([p, q], j) => new THREE.Vector3(p, H + (j === 1 ? 0.005 : 0.0025), q))), 6, 0.0013, 4), {}); });
  }
  // the maps
  const place = list.map((q, i) => { const w = num(q.w, 0.15, 6, 0.6); return { q, i, x: num(q.x, -W / 2, W / 2, 0), y: num(q.y, -D / 2, D / 2, 0), r: num(q.r, -TAU, TAU, 0), w, hw: w / 2, hh: w / 2.6 }; }), made = b.build({ wood: paints.get('wood', it.c || tones.wood), metal: paints.get('gold', brass), wax: paints.get('wax', tones.wax), flame: paints.get('flame', tones.flame), glow: paints.get('glow', hue), wire: paints.get('dark', tones.dark) }, { wood: 1 });
  made.children.forEach((m) => { own(m.geometry); m.castShadow = !['glow', 'flame', 'wire'].includes(m.name); m.receiveShadow = m.castShadow; }); group.add(...[...made.children]);
  const halo = (pts) => { if (!pts.length || far) return; const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => p.slice(0, 3)), 3)); const m = own(new THREE.PointsMaterial({ map: own(softDot()), color: new THREE.Color(hue), size: pts[0][3], transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })), o = new THREE.Points(g, m); o.userData.loose = true; group.add(o); };
  halo(glowing.filter((p) => p[3] > 0.1)); halo(glowing.filter((p) => p[3] < 0.1));
  const lay = (P, chart) => { // one map, its corners lifting a little where nothing lies on them
    const w = chart.ar >= 1 ? P.w : P.w * chart.ar, h = w / chart.ar, y = H + 0.0022 + P.i * 0.0024, geo = own(new THREE.PlaneGeometry(w, h, 24, 20)), pos = geo.attributes.position; P.hw = w / 2; P.hh = h / 2; const c = Math.cos(P.r), s = Math.sin(P.r), at = (u, v) => [P.x + u * c + v * s, P.y - u * s + v * c], flat = look === 'light' || look === 'blue';
    if (!flat) { const curl = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j], k) => (place.some((q) => q.i > P.i && cover(at((i * w) / 2, (j * h) / 2), q)) ? 0 : 0.004 + ((P.i * 7 + k * 5) % 4) * 0.0035)); for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / (w / 2), v = -pos.getY(i) / (h / 2), k = curl[u < 0 ? (v < 0 ? 0 : 3) : v < 0 ? 1 : 2], t = Math.max(0, Math.abs(u) + Math.abs(v) - 1.5) / 0.5; pos.setZ(i, k * t * t); } geo.computeVertexNormals(); }
    const key = chart, had = textures?.get(key), tex = had || new THREE.CanvasTexture(chart.canvas); if (!had) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; if (textures) textures.set(key, tex); else own(tex); }
    const mat = own(look === 'light' ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, color: '#cfc6b8', roughness: 1, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.07 })), m = new THREE.Mesh(geo, mat); m.quaternion.setFromEuler(new THREE.Euler(0, P.r, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))); m.position.set(P.x, y, P.y); m.receiveShadow = true; m.name = 'sheet';
    Object.assign(m.userData, { loose: true, decor: it.i, sheet: (hit) => ({ m: P.q.m, fl: chart.floor?.id || '', name: chart.map.name || 'Untitled map', label: chart.label, spot: hit.uv ? spotAt(chart, hit.uv.x, 1 - hit.uv.y) : null }) }); group.add(m); sheets.push(m);
    const extra = new Builder(); let some = false; if (tableOpt(it, 'or') && !flat && !far) [[-1, -1], [1, 1]].forEach(([i, j], k) => { const [px, pz] = at(i * (w / 2 - 0.035), j * (h / 2 - 0.035)); if (Math.abs(px) < W / 2 && Math.abs(pz) < D / 2 && !place.some((q) => q.i > P.i && cover([px, pz], q))) { weight(extra, px, y + 0.002, pz, P.i * 2 + k); some = true; } });
    const lit = []; if ((lt === 'both' || lt === 'maps') && !far) for (const q of chart.places.slice(0, 60)) { const [u, v] = chart.on(q.x, q.y); if (u < 0 || v < 0 || u > 1 || v > 1) continue; const [px, pz] = at((u - 0.5) * w, (v - 0.5) * h); if (place.some((o) => o.i > P.i && cover([px, pz], o))) continue; const r = Math.min(0.0055, P.w * 0.0055); extra.add('glow', new THREE.IcosahedronGeometry(r, 1), { p: [px, y + r, pz] }); lit.push([px, y + r, pz, Math.min(0.075, P.w * 0.08)]); some = true; }
    if (some) { const g = extra.build({ metal: paints.get('gold', brass), glow: paints.get('glow', hue) }); g.children.forEach((q) => { own(q.geometry); q.castShadow = q.name === 'metal'; q.userData.loose = true; }); group.add(...[...g.children]); } halo(lit);
  };
  // all of them are measured before any is laid, so that each knows what lies on it
  if (list.length) Promise.all(place.map((P) => chartOf(P.q.m, { look, floor: P.q.fl || '', font, size: far ? 512 : P.w > 1.1 ? 1536 : 1024 }).catch((err) => { console.error('A map could not be drawn for the table', err); return null; }))).then((charts) => {
    if (!alive()) return; charts.forEach((c, i) => { if (!c) return; const P = place[i], w = c.ar >= 1 ? P.w : P.w * c.ar; P.hw = w / 2; P.hh = w / c.ar / 2; }); charts.forEach((c, i) => c && lay(place[i], c)); onMaps(sheets, charts.map((c, i) => (c ? null : list[i].m)).filter(Boolean));
  });
  return { group, sheets, box: new THREE.Box3(new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W / 2, H + (n ? 0.29 : 0.03), D / 2)) };
}
