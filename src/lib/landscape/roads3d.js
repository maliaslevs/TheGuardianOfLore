import * as THREE from 'three';
import { ROAD_STYLES, isArea, onRoad, roadBends } from '@/lib/roadPath';
import { darker, surfaceOf } from '@/lib/roadSurface';
import { finishOf, patternOf } from '@/lib/room/finishes';
import { hash } from './land';

// The roads of the 3D map: strips laid on the ground as it is drawn, through every point they were drawn with.
// They keep sharp edges however near one comes, run over bare rock like over grass, and cross water on a bridge.
//   layer: what they are put into · drawn(x, z): how high the ground lies there as it is drawn · waterAt(x, z): how high the water is, or null
//   Lengths are table units; WIDE is what a road of width 1 measures where everything is as large as life is on a table.
// Paved roads and squares are laid with the very patterns of the rooms (see room/finishes), measured over the ground and not
// along each road: so whatever meets at a crossing, a roundabout or a square runs on without a seam.
const WIDE = 0.12, ACROSS = [-1, -0.64, 0, 0.64, 1], KERBED = [-1, -0.88, 0, 0.88, 1], MOST = 3600, { max, min, hypot } = Math;
// How wide a road of width 1 is drawn. Like the buildings, roads have their true size: they come into view as one comes nearer, and go again (see roadSeen).
//   held: roads are being worked on, so that they stay a good few dots wide from however far off · real: how small life is on this table
export const roadWide = (grow, dist, { held = true, real = 1 } = {}) => (held ? max(WIDE * grow, min(dist * 0.011, 0.1 + dist * 0.0036)) : max(WIDE * real, dist * 0.0016));
// How much of them is to be seen from there, 0–1: nothing while they would be thinner than a hair
export const roadSeen = (dist, { held = true, real = 1 } = {}) => { if (held) return 1; const dots = (WIDE * real * 1350) / dist, t = max(0, min(1, (dots - 0.4) / 1.3)); return t * t * (3 - 2 * t); };
export const SPANS = { dirt: 1, paved: 1.12, sea: 1.1, canal: 1.15 };

// Seamless pictures: across the road from left to right, along it from top to bottom. (No anisotropy: at the size of a walker it frays every edge.)
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
const specks = (x, w, h, n, dark, light, size = 3) => { for (let i = 0; i < n; i++) { const px = hash(i, 3) * w, py = hash(i, 7) * h, s = 0.6 + hash(i, 11) * size; x.fillStyle = i % 2 ? dark : light; for (const o of [-h, 0, h]) { x.beginPath(); x.ellipse(px, py + o, s, s * 0.7, hash(i, 13) * 3, 0, 7); x.fill(); } } };
const PICTURES = {
  dirt: () => canvas(128, 256, (x, w, h) => {
    x.fillStyle = '#d8bd8a'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, w, 0); for (const [at, c] of [[0, 'rgba(88,68,40,.95)'], [0.12, 'rgba(98,75,43,.74)'], [0.2, 'rgba(120,95,60,0)'], [0.31, 'rgba(96,72,42,.42)'], [0.4, 'rgba(120,95,60,0)'], [0.6, 'rgba(120,95,60,0)'], [0.69, 'rgba(96,72,42,.42)'], [0.8, 'rgba(120,95,60,0)'], [0.88, 'rgba(98,75,43,.74)'], [1, 'rgba(84,64,38,.97)']]) g.addColorStop(at, c); x.fillStyle = g; x.fillRect(0, 0, w, h);
    specks(x, w, h, 520, 'rgba(84,62,34,.28)', 'rgba(240,222,180,.3)');
    x.globalCompositeOperation = 'destination-out'; const edge = (y) => 3 + Math.sin((y / h) * 6.283 * 3) * 1.6 + Math.sin((y / h) * 6.283 * 7 + 1) * 1.4; for (let y = 0; y < h; y++) { const e = edge(y), f = edge((y + 90) % h); x.fillStyle = '#000'; x.fillRect(0, y, e, 1); x.fillRect(w - f, y, f, 1); }
  }),
  paved: () => canvas(128, 256, (x, w, h) => {
    x.fillStyle = '#6f695f'; x.fillRect(0, 0, w, h); const rows = 16, rh = h / rows;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 6; i++) { const cw = (w - 24) / 5, px = 12 + (i + (j % 2) * 0.5) * cw, k = 172 + hash(i, j) * 44, a = max(12, px + 1), b = min(w - 12, px + cw - 1); if (b - a < 3) continue; x.fillStyle = `rgb(${k},${k - 6},${k - 20})`; x.beginPath(); x.roundRect(a, j * rh + 1, b - a, rh - 2, 4); x.fill(); }
    for (let j = 0; j < 8; j++) for (const px of [0, w - 11]) { const k = 88 + hash(j, px) * 26; x.fillStyle = `rgb(${k},${k - 4},${k - 12})`; x.fillRect(px, (j * h) / 8 + 1, 11, h / 8 - 2); }
    specks(x, w, h, 200, 'rgba(60,54,44,.14)', 'rgba(255,250,235,.14)', 2);
  }),
  sea: () => canvas(64, 256, (x, w, h) => { x.fillStyle = 'rgba(238,248,255,.92)'; x.beginPath(); x.roundRect(w * 0.2, h * 0.16, w * 0.6, h * 0.68, w * 0.3); x.fill(); }),
  canal: () => canvas(128, 256, (x, w, h) => {
    x.fillStyle = '#3f86ad'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(10,40,70,.1)'; const y = hash(i, 5) * h, l = 14 + hash(i, 9) * 30; for (const o of [-h, 0, h]) x.fillRect(20 + hash(i, 2) * (w - 50), y + o, l, 2); }
    for (const px of [0, w - 19]) for (let j = 0; j < 9; j++) { const k = 176 + hash(j, px) * 36; x.fillStyle = `rgb(${k},${k - 8},${k - 26})`; x.fillRect(px, (j * h) / 9 + 1, 19, h / 9 - 2); } x.fillStyle = 'rgba(20,40,54,.5)'; x.fillRect(19, 0, 4, h); x.fillRect(w - 23, 0, 4, h);
  }),
  planks: () => canvas(128, 256, (x, w, h) => { const n = 14; for (let j = 0; j < n; j++) { const k = hash(j, 4) * 34; x.fillStyle = `rgb(${142 + k},${108 + k * 0.85},${70 + k * 0.6})`; x.fillRect(0, (j * h) / n, w, h / n); x.fillStyle = 'rgba(50,32,16,.75)'; x.fillRect(0, (j * h) / n, w, 2); } x.fillStyle = 'rgba(70,46,24,.85)'; x.fillRect(0, 0, 9, h); x.fillRect(w - 9, 0, 9, h); }),
};
const kerb = () => canvas(32, 256, (x, w, h) => { x.fillStyle = '#77726a'; x.fillRect(0, 0, w, h); for (let j = 0; j < 5; j++) { const k = 206 + hash(j, 3) * 44; x.fillStyle = `rgb(${k},${k - 3},${k - 9})`; x.beginPath(); x.roundRect(1, (j * h) / 5 + 2, w - 2, h / 5 - 4, 5); x.fill(); } specks(x, w, h, 90, 'rgba(60,54,44,.16)', 'rgba(255,250,235,.16)', 2); });
const TILE = { dirt: 2, paved: 2, sea: 3.4, canal: 2, planks: 2 }; // how long a picture is, in widths of the road

export function createRoads({ layer, drawn, waterAt }) {
  let list = [], meshes = [], spans = [], laidNow = { strips: [], sheets: [] }; const mats = {};
  const laid = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }; let seen = 1, edge = null;
  // 'on|cobbles|#b3aa9b': a surface in its colour · 'by|#b3aa9b': the kerb beside it
  const surfaceMat = (k) => { const [what, a, b] = k.split('|'); if (what === 'by') return new THREE.MeshStandardMaterial({ map: (edge ||= kerb()), color: a, roughness: 0.95, ...laid }); const map = patternOf(a), deep = finishOf(a)?.[3] || 0; return new THREE.MeshStandardMaterial({ map, bumpMap: deep ? map : null, bumpScale: deep || 1, color: b, roughness: a === 'plating' ? 0.42 : a === 'marble' ? 0.35 : 0.92, metalness: a === 'plating' ? 0.5 : 0, ...laid }); };
  const matOf = (k) => (mats[k] ||= k.includes('|') ? surfaceMat(k) : new THREE.MeshStandardMaterial({ map: PICTURES[k](), roughness: k === 'canal' ? 0.35 : 0.95, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  let wall = null; const wallMat = () => (wall ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));

  // The strips for the eye at `dist` from `spot`: finely cut where it looks, coarser further off. Nothing changes until all of it is ready.
  //   grow: how much larger than life trees are drawn · flat: how flat the land is drawn · held, real: see roadWide · metre: how long one is on this table
  function* build({ spot, dist, grow, flat, held = true, real = 1, metre = WIDE / 6 }) {
    const heaps = {}, bridges = [], strips = [], sheets = [], side = { v: [], c: [], ix: [] }; let since = 0;
    // a paved strip: its middle, and the kerbs on either side, which are stones set along the road
    const lay = (top, by, rows, along, uvAt) => {
      const a = top.v.length / 3; for (const row of rows) for (const e of [1, 2, 3]) { const [x, y, z] = row[e]; top.v.push(x - O[0], y - O[1], z - O[2]); top.uv.push(...uvAt(x, z)); }
      const b = by.v.length / 3; rows.forEach((row, q) => { for (const [e, u] of [[0, 0], [1, 1], [3, 1], [4, 0]]) { const [x, y, z] = row[e]; by.v.push(x - O[0], y - O[1], z - O[2]); by.uv.push(u, along[q]); } });
      for (let q = 1; q < rows.length; q++) { for (const e of [0, 1]) { const o = a + q * 3 + e; top.top.push(o - 3, o - 2, o, o - 2, o + 1, o); } for (const e of [0, 2]) { const o = b + q * 4 + e; by.rim.push(o - 4, o - 3, o, o - 3, o + 1, o); } }
    };
    const O = [spot.x, drawn(spot.x, spot.z), spot.z]; // (everything is measured from where the eye looks: so far from the middle of the map, a step on foot would otherwise be lost in the rounding)
    const heap = (k) => (heaps[k] ||= { v: [], uv: [], rim: [], top: [] }), one = roadWide(grow, dist, { held, real }), fold = 2 ** Math.max(0, Math.round(Math.log2(one / (WIDE * real)))), life = one < WIDE * real * 1.05;
    // how far above the ground they lie: from close by no more than a paving stone is thick, or one would walk in them up to the ankles
    const THIN = life ? 0.016 : 0.03, over3 = (d) => d * 0.0022 * (life ? min(1, max(0.4, d / (metre * 200))) : 1), sunkBy = (one * 0.05) / flat;
    // the sides of what is paved, from its edge down into the ground: a, b: two corners of the edge; u0, u1: how far along
    const wallBy = (by, a, b, u0, u1) => { const low = (p) => min(p[1], drawn(p[0], p[2])) - sunkBy, o = by.v.length / 3; for (const [p, y, u, v] of [[a, a[1], 0, u0], [b, b[1], 0, u1], [a, low(a), 0.3, u0], [b, low(b), 0.3, u1]]) { by.v.push(p[0] - O[0], y - O[1], p[2] - O[2]); by.uv.push(u, v); } by.rim.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); };
    const edged = life && dist < metre * 250; // (further off there is nothing of them to see)
    // (drawn larger than life, its stones are too)
    const over2 = (k) => { const T = (finishOf(k)?.[2] || 1) * metre * fold, a = Math.round(O[0] / T), b = Math.round(O[2] / T); return (x, z) => [x / T - a, b - z / T]; }; // where a spot of ground is in a pattern
    for (const r of list) {
      if (r.ring) continue;
      const skin = surfaceOf(r), rows5 = skin ? KERBED : ACROSS, laidAt = skin && over2(skin.k); const style = SPANS[r.style] ? r.style : 'dirt', half = ((style === 'sea' ? roadWide(grow, dist) : one) * SPANS[style] * (Number(r.width) || 1)) / 2, wide = half * 2, away = (p) => max(dist, hypot(p[0] - spot.x, p[1] - spot.z)), over = style === 'dirt' || style === 'paved'; if (r.bends.pts.length < 2) continue;
      const line = []; let left = MOST;
      for (let i = 0; i < r.bends.pts.length - 1; i++) { // every point it was drawn with is one of these
        const a = r.bends.pts[i], b = r.bends.pts[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]); let t = 0;
        while (t < 1 && left-- > 0) { const p = onRoad(r.bends, i, t); line.push(p); const step = min(0.18, max(wide * 0.45, away(p) * 0.007)) / L; t += step; if (1 - t < 0.25 * step) break; }
      }
      line.push(r.bends.pts[r.bends.pts.length - 1]); const n = line.length, far = [0], wet = [], out = []; for (let i = 1; i < n; i++) far[i] = far[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      let here = 0, best = Infinity; line.forEach((p, i) => { const d = hypot(p[0] - spot.x, p[1] - spot.z); if (d < best) { best = d; here = far[i]; } });
      for (let i = 0; i < n; i++) {
        const p = line[i], a = line[r.bends.ring && !i ? n - 2 : max(0, i - 1)], b = line[r.bends.ring && i === n - 1 ? 1 : min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, up = min(wide * 0.22, wide * THIN + over3(away(p))) / flat;
        wet[i] = waterAt(p[0], p[1]); out[i] = rows5.map((s) => { const x = p[0] + nx * half * s, z = p[1] + nz * half * s; return [x, max(drawn(x, z), wet[i] ?? 0) + up, z]; });
        if (++since % 40 === 0) yield;
      }
      const more = out.map(() => [0, 0, 0, 0, 0]); // rock that would come through between two of these rows lifts them both
      for (let i = 1; i < n; i++) {
        const a = out[i - 1], b = out[i]; for (let e = 0; e < 4; e++) for (const t of [0.3, 0.7]) { const mix = (k) => ((a[e][k] + a[e + 1][k]) * (1 - t) + (b[e][k] + b[e + 1][k]) * t) / 2, up = drawn(mix(0), mix(2)) + (wide * THIN) / flat - mix(1); if (up > 0) for (const [q, s] of [[i - 1, e], [i - 1, e + 1], [i, e], [i, e + 1]]) more[q][s] = max(more[q][s], up); }
        if (++since % 40 === 0) yield;
      }
      out.forEach((row, i) => row.forEach((v, e) => { v[1] += more[i][e]; }));
      const high = wet.map((w) => (over && w !== null ? w + (wide * 0.24) / flat : null)); // a bridge: level over the water, with a slope up to it at either end
      if (over && high.some((h) => h !== null)) { const ramp = wide * 1.6, slope = (from, to, by) => { let last = null; for (let i = from; i !== to; i += by) { if (wet[i] !== null) last = [far[i], high[i], wet[i]]; else if (last && Math.abs(far[i] - last[0]) < ramp) { const y = last[2] + (last[1] - last[2]) * (1 - Math.abs(far[i] - last[0]) / ramp); high[i] = max(high[i] ?? -9, y); } } }; slope(0, n, 1); slope(n - 1, -1, -1); }
      const rows = out.map((row, i) => (high[i] === null ? row : row.map(([x, y, z]) => [x, max(y, high[i]), z])));
      if (over) strips.push({ rows, half });
      if (skin && edged) { const by = heap(`by|${skin.c}`); for (let i = 1; i < n; i++) { if (wet[i] === null || wet[i - 1] === null) for (const e of [0, 4]) wallBy(by, rows[i - 1][e], rows[i][e], far[i - 1] / wide / 1.1, far[i] / wide / 1.1); if (++since % 60 === 0) yield; } if (!r.bends.ring) for (const i of [0, n - 1]) if (wet[i] === null) for (let e = 0; e < 4; e++) wallBy(by, rows[i][e], rows[i][e + 1], 0, 0.3); }
      // (what lies over water is made of something else; the pieces share the row where they meet)
      for (let i = 0; i < n;) {
        const deck = wet[i] !== null && over; let j = i; while (j + 1 < n && (wet[j + 1] !== null && over) === deck) j++; const last = min(n - 1, j + 1), kind = deck && style === 'dirt' ? 'planks' : style, turns = Math.round(here / wide / TILE[kind]), h = heap(skin ? `on|${skin.k}|${skin.c}` : kind), at = h.v.length / 3;
        if (skin) lay(h, heap(`by|${darker(skin.c, 0.72)}`), rows.slice(i, last + 1), far.slice(i, last + 1).map((d) => (d - far[i]) / wide / 1.1), laidAt); else
        for (let q = i; q <= last; q++) { rows[q].forEach(([x, y, z], e) => { h.v.push(x - O[0], y - O[1], z - O[2]); h.uv.push((ACROSS[e] + 1) / 2, far[q] / wide / TILE[kind] - turns); }); if (q > i) for (let e = 0; e < 4; e++) { const o = at + (q - i) * 5 + e, t = e === 0 || e === 3 ? h.rim : h.top; t.push(o - 5, o - 4, o, o - 4, o + 1, o); } }
        if (deck) { const from = max(0, i - 1), [cr, cg, cb] = style === 'paved' ? [0.42, 0.4, 0.36] : [0.24, 0.16, 0.09]; for (const e of [0, 4]) { const v0 = side.v.length / 3; for (let q = from; q <= last; q++) { const [x, y, z] = rows[q][e], low = min(wet[q] ?? y, y) - (wide * 0.02) / flat; side.v.push(x - O[0], low - O[1], z - O[2], x - O[0], y + (wide * 0.1) / flat - O[1], z - O[2]); side.c.push(cr * 0.6, cg * 0.6, cb * 0.6, cr, cg, cb); if (q > from) { const o = v0 + (q - from) * 2; side.ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } } } }
        i = last === j ? n : j + 1;
      }
      for (let i = 1; i < n; i++) if (over && (wet[i] !== null || wet[i - 1] !== null)) bridges.push([line[i - 1], line[i], rows[i - 1][2][1], rows[i][2][1], half]);
      yield;
    }
    // where a road ends on another, a round piece fills what two square ends would leave open
    for (const c of caps) {
      const skin = c.skin, half = (one * SPANS[c.style] * c.width) / 2, d = max(dist, hypot(c.at[0] - spot.x, c.at[1] - spot.z)), up = (half * 2 * THIN + over3(d)) / flat; if (half < d * 0.0006 || waterAt(...c.at) !== null) continue;
      const N = 20, inner = skin ? KERBED[3] : 1, high = (x, z) => max(drawn(x, z), waterAt(x, z) ?? 0) + up, uvAt = skin && over2(skin.k), h = heap(skin ? `on|${skin.k}|${skin.c}` : `cap|${c.style}`), a = h.v.length / 3, put = (g, x, z, uv) => { g.v.push(x - O[0], high(x, z) - O[1], z - O[2]); g.uv.push(...uv); };
      put(h, c.at[0], c.at[1], skin ? uvAt(...c.at) : [0.5, 0]); for (const f of [0.5, 1]) for (let k = 0; k <= N; k++) { const t = (k / N) * Math.PI * 2, x = c.at[0] + Math.cos(t) * half * inner * f, z = c.at[1] + Math.sin(t) * half * inner * f; put(h, x, z, skin ? uvAt(x, z) : [0.5 - f / 2, (k / N) * 1.6]); if (k) { const o = a + 1 + k + (f === 1 ? N + 1 : 0); if (f === 0.5) h.top.push(a, o, o - 1); else h.top.push(o - 1 - N - 1, o, o - 1, o - 1 - N - 1, o - N - 1, o); } }
      if (skin) { const by = heap(`by|${darker(skin.c, 0.72)}`), b = by.v.length / 3; for (let k = 0; k <= N; k++) { const t = (k / N) * Math.PI * 2; for (const [f, u] of [[1, 0], [inner, 1]]) put(by, c.at[0] + Math.cos(t) * half * f, c.at[1] + Math.sin(t) * half * f, [u, (k / N) * 2.8]); if (k) { const o = b + k * 2; by.rim.push(o - 2, o - 1, o, o - 1, o + 1, o); } } }
      yield;
    }
    for (const r of list) { if (r.ring) yield* pave(r, { heap, O, spot, dist, flat, one, THIN, over3, sheets, wallBy: edged ? wallBy : null, uvAt: over2(surfaceOf(r).k) }); }
    const next = [], add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.receiveShadow = true; m.position.set(...O); m.userData.lane = mat === mats.sea; next.push(m); return m; };
    Object.entries(heaps).forEach(([k, h]) => {
      const rim = new THREE.BufferGeometry(), top = new THREE.BufferGeometry(), pos = new THREE.Float32BufferAttribute(h.v, 3), uv = new THREE.Float32BufferAttribute(h.uv, 2); rim.setAttribute('position', pos); rim.setAttribute('uv', uv); rim.setIndex([...h.rim, ...h.top]); rim.computeVertexNormals(); const nor = rim.attributes.normal; rim.setIndex(h.rim);
      for (const [a, v] of Object.entries({ position: pos, uv, normal: nor })) top.setAttribute(a, v); top.setIndex(h.top); const paved = k[0] === 'o' && k[2] === '|', order = k.startsWith('cap|') ? 9.2 : k.startsWith('sq') ? 9.5 : paved ? 10.5 : 10, mat = matOf(k.replace(/^cap\|/, '').replace(/^sq/, 'on')); if (h.rim.length) add(rim, mat, 9); if (h.top.length) add(top, mat, order); // (the verges lie under the middle of every road, so that crossings are open)
    });
    if (side.ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(side.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(side.c, 3)); g.setIndex(side.ix); g.computeVertexNormals(); add(g, wallMat(), 0).castShadow = true; }
    yield; for (const m of meshes) { layer.remove(m); m.geometry.dispose(); } meshes = next; spans = bridges; laidNow = { strips, sheets }; for (const m of meshes) layer.add(m); this.see(seen);
  }

  // A square: its outline cut into small enough pieces to lie on the ground. All pieces are cut along the same lines, so no gap opens between them.
  function* pave(r, { heap, O, spot, dist, flat, one, THIN, over3, sheets, wallBy, uvAt }) {
    const skin = surfaceOf(r), h = heap(`sq|${skin.k}|${skin.c}`), xs = r.ring.map((p) => p[0]), zs = r.ring.map((p) => p[1]), x0 = min(...xs), x1 = max(...xs), z0 = min(...zs), z1 = max(...zs), off = max(dist, hypot(max(x0 - spot.x, 0, spot.x - x1), max(z0 - spot.z, 0, spot.z - z1))), long = max(x1 - x0, z1 - z0), step = max(long / 70, min(0.18, max(one * 0.45, off * 0.007)));
    let tris = []; try { const l = r.ring.map((p) => new THREE.Vector2(...p)); if (THREE.ShapeUtils.isClockWise(l)) l.reverse(); tris = THREE.ShapeUtils.triangulateShape(l, []).map((t) => t.map((i) => [l[i].x, l[i].y])); } catch { return; }
    const slice = (poly, k, at, keep) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[k] - at) * keep, db = (b[k] - at) * keep; if (da >= 0) out.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const t = da / (da - db), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; c[k] = at; out.push(c); } } return out; };
    const cut = (poly, k) => { const lo = Math.floor(min(...poly.map((p) => p[k])) / step), hi = Math.ceil(max(...poly.map((p) => p[k])) / step), out = []; let rest = poly; for (let i = lo + 1; i < hi && rest.length > 2; i++) { const part = slice(rest, k, i * step, -1); if (part.length > 2) out.push(part); rest = slice(rest, k, i * step, 1); } if (rest.length > 2) out.push(rest); return out; };
    const known = new Map(), first = h.v.length / 3, up = (d) => (one * THIN + over3(d)) / flat; let since = 0; const corner = ([x, z]) => { const key = `${Math.round(x / step * 1e4)},${Math.round(z / step * 1e4)}`; let i = known.get(key); if (i === undefined) { i = h.v.length / 3; known.set(key, i); h.v.push(x - O[0], max(drawn(x, z), waterAt(x, z) ?? 0) + up(max(dist, hypot(x - spot.x, z - spot.z))) - O[1], z - O[2]); h.uv.push(...uvAt(x, z)); } return i; };
    const at = (i, k) => h.v[i * 3 + k] + O[k], from = h.top.length; for (const t of tris) for (const col of cut(t, 0)) for (const poly of cut(col, 1)) { const c = poly.map(corner); for (let i = 2; i < c.length; i++) if (c[0] !== c[i - 1] && c[i - 1] !== c[i] && c[0] !== c[i]) h.top.push(c[0], c[i], c[i - 1]); if (++since % 30 === 0) yield; }
    const more = new Map(); for (let q = from; q < h.top.length; q += 3) { const [a, b, c] = [h.top[q], h.top[q + 1], h.top[q + 2]], mid = (k) => (at(a, k) + at(b, k) + at(c, k)) / 3, lift = drawn(mid(0), mid(2)) + (one * THIN) / flat - mid(1); if (lift > 0) for (const i of [a, b, c]) more.set(i, max(more.get(i) || 0, lift)); if (++since % 60 === 0) yield; } // ground that would come through lifts what lies on it
    for (const [i, y] of more) if (i >= first) h.v[i * 3 + 1] += y; yield;
    const spotOf = (i) => [at(i, 0), at(i, 1), at(i, 2)], faces = h.top.slice(from); sheets.push({ x0, x1, z0, z1, tris: faces, v: h.v, O }); if (!wallBy) return;
    const rim = new Map(); for (let q = 0; q < faces.length; q += 3) for (let e = 0; e < 3; e++) { const a = faces[q + e], b = faces[q + ((e + 1) % 3)], k = a < b ? `${a},${b}` : `${b},${a}`; if (rim.has(k)) rim.set(k, null); else rim.set(k, [a, b]); } // an edge that only one piece has is an edge of the square
    const by = heap(`by|${skin.c}`); for (const q of rim.values()) { if (!q) continue; const a = spotOf(q[0]), b = spotOf(q[1]); if (waterAt(a[0], a[2]) !== null && waterAt(b[0], b[2]) !== null) continue; wallBy(by, a, b, 0, (hypot(a[0] - b[0], a[2] - b[2]) / one) * 0.9); if (++since % 60 === 0) yield; }
  }
  let caps = [];
  const joints = () => { // [{ at, style, skin, width }]: where a road ends on a point of another
    const ends = new Map(), key = (p) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`, met = new Map(); caps = [];
    for (const r of list) { if (r.ring || r.style === 'sea' || r.style === 'canal') continue; const l = r.bends.pts; l.forEach((p, i) => { const k = key(p); if (r.bends.ring && i === l.length - 1) return; if (!met.has(k)) met.set(k, []); met.get(k).push(r); if (!r.bends.ring && (i === 0 || i === l.length - 1)) ends.set(k, p); }); }
    for (const [k, at] of ends) { const all = met.get(k); if (all.length < 2) continue; for (const how of [(r) => !!surfaceOf(r), (r) => !surfaceOf(r)]) { const some = all.filter(how).sort((a, b) => (Number(b.width) || 1) - (Number(a.width) || 1)); if (some.length > 1) caps.push({ at, style: SPANS[some[0].style] ? some[0].style : 'dirt', skin: surfaceOf(some[0]), width: Number(some[0].width) || 1 }); } }
  };

  return {
    // how much of them shows, 0–1 (sea lanes are marks on a chart: they always do)
    see(k) { seen = k; for (const m of meshes) { if (m.userData.lane) continue; m.visible = k > 0.01; } for (const [key, m] of Object.entries(mats)) if (key !== 'sea') m.opacity = k; if (wall) { wall.transparent = k < 1; wall.opacity = k; } },
    build, get any() { return list.length > 0 || meshes.length > 0; },
    // roads: [{ points: [[x, z], …], style, width, surface, color }]
    set(roads) { list = roads.map((r) => (isArea(r) ? { ...r, ring: r.points } : { ...r, bends: roadBends(r.points, ROAD_STYLES[r.style]?.straight) })).filter((r) => (r.ring ? r.ring.length > 2 && r.ring.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])) : r.bends.pts.length > 1 && ![r.bends.into || [], r.bends.out || []].flat(2).some((v) => !Number.isFinite(v)))); joints(); }, // (one that is damaged must not take the others with it)
    // how high the boards of a bridge lie there, or null
    deck(x, z) { let y = null; for (const [a, b, ya, yb, half] of spans) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-12, t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)); if (hypot(x - a[0] - dx * t, z - a[1] - dz * t) < half) y = max(y ?? -9, ya + (yb - ya) * t); } return y; },
    // how high the top of a road or a square lies there, or null beside them
    top(x, z) {
      if (!layer.visible || seen < 0.5) return null; let y = null;
      for (const { rows, half } of laidNow.strips) for (let i = 1; i < rows.length; i++) { const A = rows[i - 1], B = rows[i], a = A[2], b = B[2], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz; if (hypot(x - a[0], z - a[2]) > half + Math.sqrt(l)) continue; const t = ((x - a[0]) * dx + (z - a[2]) * dz) / (l || 1e-12); if (t < -0.02 || t > 1.02) continue; const s = ((x - a[0] - dx * t) * dz - (z - a[2] - dz * t) * dx) / (Math.sqrt(l) || 1e-9) / half; if (s < -1 || s > 1) continue; const e = s < 0 ? 0 : 4, w = Math.abs(s), at = (R) => R[2][1] + (R[e][1] - R[2][1]) * w; y = max(y ?? -9, at(A) + (at(B) - at(A)) * max(0, min(1, t))); }
      for (const { x0, x1, z0, z1, tris, v, O } of laidNow.sheets) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; const px = x - O[0], pz = z - O[2]; for (let q = 0; q < tris.length; q += 3) { const [a, b, c] = [tris[q] * 3, tris[q + 1] * 3, tris[q + 2] * 3], d = (v[b + 2] - v[c + 2]) * (v[a] - v[c]) + (v[c] - v[b]) * (v[a + 2] - v[c + 2]); if (!d) continue; const i = ((v[b + 2] - v[c + 2]) * (px - v[c]) + (v[c] - v[b]) * (pz - v[c + 2])) / d, j = ((v[c + 2] - v[a + 2]) * (px - v[c]) + (v[a] - v[c]) * (pz - v[c + 2])) / d; if (i < -1e-4 || j < -1e-4 || i + j > 1.0001) continue; y = max(y ?? -9, O[1] + v[a + 1] * i + v[b + 1] * j + v[c + 1] * (1 - i - j)); break; } }
      return y;
    },
    get meshes() { return meshes; },
    dispose() { for (const m of meshes) { layer.remove(m); m.geometry.dispose(); } meshes = []; for (const [k, m] of Object.entries(mats)) { if (!k.includes('|')) m.map.dispose(); m.dispose(); } edge?.dispose(); wall?.dispose(); },
  };
}
