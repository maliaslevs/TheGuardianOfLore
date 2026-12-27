import * as THREE from 'three';
import { ROAD_STYLES, onRoad, roadBends } from '@/lib/roadPath';
import { hash } from './land';

// The roads of the 3D map: strips laid on the ground as it is drawn, through every point they were drawn with.
// They keep sharp edges however near one comes, run over bare rock like over grass, and cross water on a bridge.
//   layer: what they are put into · drawn(x, z): how high the ground lies there as it is drawn · waterAt(x, z): how high the water is, or null
//   Lengths are table units; WIDE is what a road of width 1 measures (from afar it is drawn wider, to stay in sight).
const WIDE = 0.12, ACROSS = [-1, -0.64, 0, 0.64, 1], MOST = 3600, { max, min, hypot } = Math;
// How wide a road of width 1 is drawn: its true width near by. From further off it would be a thread that nobody finds on pale ground, so it stays a good few dots wide.
export const roadWide = (grow, dist) => max(WIDE * grow, min(dist * 0.011, 0.1 + dist * 0.0036));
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
const TILE = { dirt: 2, paved: 2, sea: 3.4, canal: 2, planks: 2 }; // how long a picture is, in widths of the road

export function createRoads({ layer, drawn, waterAt }) {
  let list = [], meshes = [], spans = []; const mats = {};
  const matOf = (k) => (mats[k] ||= new THREE.MeshStandardMaterial({ map: PICTURES[k](), roughness: k === 'canal' ? 0.35 : 0.95, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  let wall = null; const wallMat = () => (wall ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));

  // The strips for the eye at `dist` from `spot`: finely cut where it looks, coarser further off. Nothing changes until all of it is ready.
  //   grow: how much larger than life roads are drawn · flat: how flat the land is drawn
  function* build({ spot, dist, grow, flat }) {
    const heaps = {}, bridges = [], side = { v: [], c: [], ix: [] }; let since = 0;
    const O = [spot.x, drawn(spot.x, spot.z), spot.z]; // (everything is measured from where the eye looks: so far from the middle of the map, a step on foot would otherwise be lost in the rounding)
    const heap = (k) => (heaps[k] ||= { v: [], uv: [], rim: [], top: [] });
    for (const r of list) {
      const style = SPANS[r.style] ? r.style : 'dirt', half = (roadWide(grow, dist) * SPANS[style] * (Number(r.width) || 1)) / 2, wide = half * 2, away = (p) => max(dist, hypot(p[0] - spot.x, p[1] - spot.z)), over = style === 'dirt' || style === 'paved'; if (r.bends.pts.length < 2) continue;
      const line = []; let left = MOST;
      for (let i = 0; i < r.bends.pts.length - 1; i++) { // every point it was drawn with is one of these
        const a = r.bends.pts[i], b = r.bends.pts[i + 1], L = hypot(b[0] - a[0], b[1] - a[1]); let t = 0;
        while (t < 1 && left-- > 0) { const p = onRoad(r.bends, i, t); line.push(p); const step = min(0.18, max(wide * 0.45, away(p) * 0.007)) / L; t += step; if (1 - t < 0.25 * step) break; }
      }
      line.push(r.bends.pts[r.bends.pts.length - 1]); const n = line.length, far = [0], wet = [], out = []; for (let i = 1; i < n; i++) far[i] = far[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      let here = 0, best = Infinity; line.forEach((p, i) => { const d = hypot(p[0] - spot.x, p[1] - spot.z); if (d < best) { best = d; here = far[i]; } });
      for (let i = 0; i < n; i++) {
        const p = line[i], a = line[max(0, i - 1)], b = line[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, up = min(wide * 0.22, wide * 0.03 + away(p) * 0.0022) / flat;
        wet[i] = waterAt(p[0], p[1]); out[i] = ACROSS.map((s) => { const x = p[0] + nx * half * s, z = p[1] + nz * half * s; return [x, max(drawn(x, z), wet[i] ?? 0) + up, z]; });
        if (++since % 40 === 0) yield;
      }
      const more = out.map(() => [0, 0, 0, 0, 0]); // rock that would come through between two of these rows lifts them both
      for (let i = 1; i < n; i++) {
        const a = out[i - 1], b = out[i]; for (let e = 0; e < 4; e++) for (const t of [0.3, 0.7]) { const mix = (k) => ((a[e][k] + a[e + 1][k]) * (1 - t) + (b[e][k] + b[e + 1][k]) * t) / 2, up = drawn(mix(0), mix(2)) + (wide * 0.03) / flat - mix(1); if (up > 0) for (const [q, s] of [[i - 1, e], [i - 1, e + 1], [i, e], [i, e + 1]]) more[q][s] = max(more[q][s], up); }
        if (++since % 40 === 0) yield;
      }
      out.forEach((row, i) => row.forEach((v, e) => { v[1] += more[i][e]; }));
      const high = wet.map((w) => (over && w !== null ? w + (wide * 0.24) / flat : null)); // a bridge: level over the water, with a slope up to it at either end
      if (over && high.some((h) => h !== null)) { const ramp = wide * 1.6, slope = (from, to, by) => { let last = null; for (let i = from; i !== to; i += by) { if (wet[i] !== null) last = [far[i], high[i], wet[i]]; else if (last && Math.abs(far[i] - last[0]) < ramp) { const y = last[2] + (last[1] - last[2]) * (1 - Math.abs(far[i] - last[0]) / ramp); high[i] = max(high[i] ?? -9, y); } } }; slope(0, n, 1); slope(n - 1, -1, -1); }
      const rows = out.map((row, i) => (high[i] === null ? row : row.map(([x, y, z]) => [x, max(y, high[i]), z])));
      // (what lies over water is made of something else; the pieces share the row where they meet)
      for (let i = 0; i < n;) {
        const deck = wet[i] !== null && over; let j = i; while (j + 1 < n && (wet[j + 1] !== null && over) === deck) j++; const last = min(n - 1, j + 1), kind = deck && style === 'dirt' ? 'planks' : style, turns = Math.round(here / wide / TILE[kind]), h = heap(kind), at = h.v.length / 3;
        for (let q = i; q <= last; q++) { rows[q].forEach(([x, y, z], e) => { h.v.push(x - O[0], y - O[1], z - O[2]); h.uv.push((ACROSS[e] + 1) / 2, far[q] / wide / TILE[kind] - turns); }); if (q > i) for (let e = 0; e < 4; e++) { const o = at + (q - i) * 5 + e, t = e === 0 || e === 3 ? h.rim : h.top; t.push(o - 5, o - 4, o, o - 4, o + 1, o); } }
        if (deck) { const from = max(0, i - 1), [cr, cg, cb] = style === 'paved' ? [0.42, 0.4, 0.36] : [0.24, 0.16, 0.09]; for (const e of [0, 4]) { const v0 = side.v.length / 3; for (let q = from; q <= last; q++) { const [x, y, z] = rows[q][e], low = min(wet[q] ?? y, y) - (wide * 0.02) / flat; side.v.push(x - O[0], low - O[1], z - O[2], x - O[0], y + (wide * 0.1) / flat - O[1], z - O[2]); side.c.push(cr * 0.6, cg * 0.6, cb * 0.6, cr, cg, cb); if (q > from) { const o = v0 + (q - from) * 2; side.ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } } } }
        i = last === j ? n : j + 1;
      }
      for (let i = 1; i < n; i++) if (over && (wet[i] !== null || wet[i - 1] !== null)) bridges.push([line[i - 1], line[i], rows[i - 1][2][1], rows[i][2][1], half]);
      yield;
    }
    const next = [], add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.receiveShadow = true; m.position.set(...O); next.push(m); return m; };
    Object.entries(heaps).forEach(([k, h]) => {
      const rim = new THREE.BufferGeometry(), top = new THREE.BufferGeometry(), pos = new THREE.Float32BufferAttribute(h.v, 3), uv = new THREE.Float32BufferAttribute(h.uv, 2); rim.setAttribute('position', pos); rim.setAttribute('uv', uv); rim.setIndex([...h.rim, ...h.top]); rim.computeVertexNormals(); const nor = rim.attributes.normal; rim.setIndex(h.rim);
      for (const [a, v] of Object.entries({ position: pos, uv, normal: nor })) top.setAttribute(a, v); top.setIndex(h.top); add(rim, matOf(k), 9); add(top, matOf(k), 10); // (the verges lie under the middle of every road, so that crossings are open)
    });
    if (side.ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(side.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(side.c, 3)); g.setIndex(side.ix); g.computeVertexNormals(); add(g, wallMat(), 0).castShadow = true; }
    yield; for (const m of meshes) { layer.remove(m); m.geometry.dispose(); } meshes = next; spans = bridges; for (const m of meshes) layer.add(m);
  }

  return {
    build, get any() { return list.length > 0 || meshes.length > 0; },
    // roads: [{ points: [[x, z], …], style, width }]
    set(roads) { list = roads.map((r) => ({ ...r, bends: roadBends(r.points, ROAD_STYLES[r.style]?.straight) })).filter((r) => r.bends.pts.length > 1 && ![r.bends.into || [], r.bends.out || []].flat(2).some((v) => !Number.isFinite(v))); }, // (one that is damaged must not take the others with it)
    // how high the boards of a bridge lie there, or null
    deck(x, z) { let y = null; for (const [a, b, ya, yb, half] of spans) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-12, t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)); if (hypot(x - a[0] - dx * t, z - a[1] - dz * t) < half) y = max(y ?? -9, ya + (yb - ya) * t); } return y; },
    get meshes() { return meshes; },
    dispose() { for (const m of meshes) { layer.remove(m); m.geometry.dispose(); } meshes = []; for (const m of Object.values(mats)) { m.map.dispose(); m.dispose(); } wall?.dispose(); },
  };
}
