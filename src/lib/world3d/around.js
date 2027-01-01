import * as THREE from 'three';
import { groundColour, loadLand } from '@/lib/landscape/land';
import { LIFT, warpUp } from '@/lib/landscape/landHeight';
import { byDetail } from '@/lib/detailSetting';
import { kmPerMapUnit } from '@/lib/mapScale';
import { TABLE, apart, dirAt, dot, onSeat, seatOn, tableOf, mapOf } from './place';
import { createSeaColour, shallow } from './seaColour';

// Everything around the landmass that is open on the 3D map: the sea on all sides, and every other landmass in it, where the globe has them.
//
// The map lies flat, so the planet is rolled out about it. On the map itself every spot is where the globe has it too (a flat map laid against
// the ball); past its corners distances run on evenly, until the far side of the planet lies all around. Ways and distances from this map are true.
const RAD = Math.PI / 180, DEEP = [34, 72, 108], pause = () => new Promise((r) => setTimeout(r, 0));

// map: as it lies on the globe (see globeMaps in MapStudio) · cols, rows: of its grid → between table positions and directions on the planet
export function rolledOut(map, cols, rows) {
  const seat = seatOn(map, cols, rows), { X, C, Z, rho } = seat, edge = Math.min(1.25, seat.reach), t0 = Math.tan(edge), k = 1 + t0 * t0;
  const far = (a) => rho * (a <= edge ? Math.tan(a) : t0 + (a - edge) * k), angle = (r) => { const q = r / rho; return q <= t0 ? Math.atan(q) : edge + (q - t0) / k; };
  return {
    seat, within: (x, z) => Math.abs(x) <= TABLE / 2 && Math.abs(z) <= seat.depth / 2, rim: far(Math.PI), // how far off the far side of the planet lies
    toPlane(P) { const a = dot(P, X), b = dot(P, Z), s = Math.hypot(a, b); if (s < 1e-12) return { x: 0, z: 0 }; const r = far(Math.atan2(s, dot(P, C))); return { x: (a / s) * r, z: (b / s) * r }; },
    toDir(x, z) { const r = Math.hypot(x, z); if (r < 1e-9) return [...C]; const a = Math.min(Math.PI, angle(r)), s = Math.sin(a) / r, c = Math.cos(a); return [0, 1, 2].map((i) => C[i] * c + (X[i] * x + Z[i] * z) * s); },
  };
}

// Far from the map, rolling out pulls everything apart sideways, until a land on the far side would lie about it as a ring. So the further off
// a landmass is, the more it keeps its own shape instead: it lies at the true distance and in the true direction, as large as it is.
//   → where a spot of its table lies on this one, and back
const ease = (k) => { const v = Math.max(0, Math.min(1, k)); return v * v * (3 - 2 * v); };
export function laidOut(out, other, seat) {
  const { X, C, Z, rho } = out.seat, P = seat.C, mid = out.toPlane(P), a = dot(P, X), b = dot(P, Z), s = Math.hypot(a, b) || 1, c = dot(P, C), ux = s > 1e-9 && s !== 1 ? a / s : 1, uz = s > 1e-9 && s !== 1 ? b / s : 0, much = ease((Math.atan2(Math.hypot(a, b), c) - 0.9) / 0.9), size = rho / seat.rho;
  const ahead = [0, 1, 2].map((i) => (X[i] * ux + Z[i] * uz) * c - C[i] * Math.hypot(a, b)), side = [0, 1, 2].map((i) => Z[i] * ux - X[i] * uz); // (on the ball: away from this map, and across that)
  const xa = dot(seat.X, ahead), xs = dot(seat.X, side), za = dot(seat.Z, ahead), zs = dot(seat.Z, side), m = [(xa * ux - xs * uz) * size, (xa * uz + xs * ux) * size, (za * ux - zs * uz) * size, (za * uz + zs * ux) * size], det = m[0] * m[3] - m[2] * m[1] || 1;
  let roll = null; const beyond = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - TABLE / 2), Math.max(0, Math.abs(z) - seat.depth / 2)); // (past the edge of its own map, it goes over into the sea about it)
  const to = (x, z) => { const e = beyond(x, z), p = out.toPlane(e ? (roll ||= rolledOut(other, seat.cols, seat.rows)).toDir(x, z) : dirAt(seat, x, z)), k = much && much * (1 - ease(e / TABLE)); return k ? { x: p.x + (mid.x + m[0] * x + m[2] * z - p.x) * k, z: p.z + (mid.z + m[1] * x + m[3] * z - p.z) * k } : p; };
  const back = (x, z) => {
    if (!much) { const q = onSeat(seat, out.toDir(x, z)); return q && !beyond(q.x, q.z) ? q : null; }
    let dx = x - mid.x, dz = z - mid.z, qx = (m[3] * dx - m[2] * dz) / det, qz = (m[0] * dz - m[1] * dx) / det; if (beyond(qx, qz) > TABLE) return null;
    for (let i = 0; i < 12 && much < 1; i++) { const p = to(qx, qz); dx = x - p.x; dz = z - p.z; qx += ((m[3] * dx - m[2] * dz) / det) * 0.8; qz += ((m[0] * dz - m[1] * dx) / det) * 0.8; } return beyond(qx, qz) ? null : { x: qx, z: qz };
  };
  return { to, back, mid, much };
}

// ── other landmasses ── read once, and kept for the next map that is opened: their hills on a coarse grid, and a picture of them
const kept = new Map(); // what it was made from → a promise of { N, M, high, w, h, top, wet, cols, rows, dry }
async function sketch(map, { eraKey, eraPaint, biomeLookup, rivers }, alive) {
  const key = [map.id, map.updated_date, (map.canvas_data || '').length, map.heightmap_url, map.sea_level, eraKey].join('|'); if (kept.has(key)) { const had = kept.get(key); kept.delete(key); kept.set(key, had); return had; }
  const work = (async () => {
    const land = await loadLand(map, { eraPaint, biomeLookup, rivers, kmPerUnit: kmPerMapUnit(map) }), { cols, rows } = land; let since = performance.now(); const rest = async () => { if (performance.now() - since > 7) { await pause(); since = performance.now(); } return alive(); };
    // land that runs off its paper gets a shore there, as on the globe
    const wide = Math.max(3, cols * 0.012), upAt = (gx, gy) => { const e = Math.min(gx, gy, cols - 1 - gx, rows - 1 - gy), up = land.up(gx, gy); return e > wide ? up : Math.min(up, (e / wide) * 0.3 - 0.05); };
    const N = byDetail(90, 140, 190), M = Math.round((N * rows) / cols), high = new Float32Array((N + 1) * (M + 1)); let dry = false;
    for (let j = 0; j <= M; j++) { for (let i = 0; i <= N; i++) { const gx = (i / N) * (cols - 1), gy = (j / M) * (rows - 1), up = upAt(gx, gy); if (up > 0) { dry = true; const k = Math.min(1, up / 0.03), crag = land.crag(gx, gy); high[j * (N + 1) + i] = warpUp(up, crag && land.rugged(up, gx, gy, crag)) * LIFT + 0.02 * k * k * (3 - 2 * k); } else high[j * (N + 1) + i] = up; } if (!(await rest())) return null; }
    if (!dry) return { dry, cols, rows };
    const w = byDetail(320, 560, 800), h = Math.round((w * rows) / cols), top = new Uint8ClampedArray(w * h * 4), wet = new Uint8Array(w * h), step = (cols - 1) / w, steep = LIFT * (w / (TABLE * 2)) * 0.9;
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) {
      const gx = (x / (w - 1)) * (cols - 1), gy = (y / (h - 1)) * (rows - 1), i = y * w + x, up = upAt(gx, gy), lake = up > 0 && land.lake(gx, gy);
      if (up > 0) { const c = lake && land.seen(gx, gy, 2) < lake.at ? [70, 116, 140] : groundColour(land, gx, gy, Math.hypot(land.up(gx + step * 2, gy) - up, land.up(gx, gy + step * 2) - up) * steep, 0, up, step); top[i * 4] = c[0]; top[i * 4 + 1] = c[1]; top[i * 4 + 2] = c[2]; top[i * 4 + 3] = 255; } else wet[i] = Math.exp(up * 26) * 255; // (how shallow)
    } if (!(await rest())) return null; }
    return { dry, cols, rows, N, M, high, w, h, top, wet };
  })();
  kept.set(key, work); while (kept.size > 24) kept.delete(kept.keys().next().value); work.then((v) => { if (!v) kept.delete(key); }, () => kept.delete(key)); return work;
}

// scene · map: the open landmass, as it lies on the globe · land: its { cols, rows } · lands: the others, the same · ocean: { theme, src } · near: see closeUp
// own(x, z): whether the open land itself is there
// paintOf(map), eraKey, riversOf(map), biomeLookup: how they are painted · exaggeration: how high the land is drawn · onChange(): there is more to see · onLand(list): what can be named
export function createAround({ scene, map, land, lands, ocean, paintOf, eraKey, riversOf, biomeLookup, exaggeration = 1, own = () => false, onChange, onLand }) {
  const { cols, rows } = land, out = rolledOut(map, cols, rows), W = TABLE, D = out.seat.depth, group = new THREE.Group(), high = new THREE.Group(); group.name = 'around'; group.add(high); scene.add(group); let on = true, seen = true; const alive = () => on, trash = [];
  const colour = createSeaColour(ocean?.theme), painted = { now: false }, hue = [0, 0, 0];
  const seaAt = (x, z, to) => { if (painted.now) return colour.at(out.toDir(x, z), to); to[0] = DEEP[0]; to[1] = DEEP[1]; to[2] = DEEP[2]; return to; };

  // ── the sea ── rings about the map, each wider than the last, out to beyond the far side
  const S = 28, rings = [1, 1.02, 1.06, 1.14, 1.28, 1.5, 1.8, 2.2, 2.8, 3.6, 4.6, 6, 8, 11, 15, 21, 30, 44, 64, 96, 150, 240, 400], most = Math.max(out.rim * 1.25, W * 4), loop = []; // (S: corners along a side)
  for (let i = 0; i < S; i++) loop.push([-W / 2 + (W * i) / S, -D / 2]); for (let i = 0; i < S; i++) loop.push([W / 2, -D / 2 + (D * i) / S]); for (let i = 0; i < S; i++) loop.push([W / 2 - (W * i) / S, D / 2]); for (let i = 0; i < S; i++) loop.push([-W / 2, D / 2 - (D * i) / S]);
  const used = rings.filter((k) => k === 1 || (k * W) / 2 < most); used.push(most / (Math.min(W, D) / 2)); const L = loop.length, pos = new Float32Array((used.length * (L + 1)) * 3), tint = new THREE.BufferAttribute(new Float32Array(pos.length), 3), ix = [];
  used.forEach((k, r) => { for (let i = 0; i <= L; i++) { const q = r * (L + 1) + i, [x, z] = loop[i % L]; pos.set([x * k, 0, z * k], q * 3); if (r && i) { const a = q - L - 2, b = q - L - 1; ix.push(a, b, a + L + 1, b, q, a + L + 1); } } });
  const c = new THREE.Color(), tinted = () => { for (let i = 0; i < pos.length; i += 3) { seaAt(pos[i], pos[i + 2], hue); c.setRGB(hue[0] / 255, hue[1] / 255, hue[2] / 255, THREE.SRGBColorSpace); tint.setXYZ(i / 3, c.r, c.g, c.b); } tint.needsUpdate = true; };
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', tint); sg.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(pos, (_, i) => (i % 3 === 1 ? 1 : 0)), 3)); sg.setIndex(ix); tinted();
  const sm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }), sea = new THREE.Mesh(sg, sm); sea.frustumCulled = false; group.add(sea); trash.push(sg, sm);
  sm.onBeforeCompile = (s) => { // (the same soft patches as on the sea of the map itself: see seaDot in landscape/tableMap)
    s.uniforms.cells = { value: (cols - 1) / W }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vSpot; uniform float cells; float dice(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float patches(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(i), dice(i + vec2(1., 0.)), f.x), mix(dice(i + vec2(0., 1.)), dice(i + 1.), f.x), f.y) - .5; }`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 g = vSpot * cells + 320.; float w = fwidth(g.x) + fwidth(g.y); diffuseColor.rgb *= 1. + patches(g * .05) * .34 * smoothstep(14., 5., w) + patches(vec2(g.x * .17 + g.y * .05, g.y * .21)) * .2 * smoothstep(4., 1.5, w); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= vec3(.2, .34, .5);'); }; // (as on the map: sunlight on water stays blue)

  // ── a landmass ──
  const sheet = (other, s) => {
    const seat = { ...seatOn(other, s.cols, s.rows), cols: s.cols, rows: s.rows }, lie = laidOut(out, other, seat), { N, M } = s, n = (N + 1) * (M + 1), p = new Float32Array(n * 3), flat = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], torn = out.seat.rho * 0.7, lift = exaggeration, up = (other._lift || 0) * out.seat.rho;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const q = j * (N + 1) + i, at = lie.to((i / N - 0.5) * TABLE, (j / M - 0.5) * seat.depth), h = s.high[q] > 0 && out.within(at.x, at.z) && own(at.x, at.z) ? -0.05 : s.high[q]; /* (where two lie over each other, the open one is seen) */ p.set([at.x, h > 0 ? h * lift + up : up - 0.03, at.z], q * 3); flat.set([at.x, 0, at.z], q * 3); uv.set([i / N, 1 - j / M], q * 2); }
    const near = (a, b) => Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) < torn; // (one that reaches round the far side is cut there)
    for (let j = 1; j <= M; j++) for (let i = 1; i <= N; i++) { const q = j * (N + 1) + i, a = q - N - 2, b = q - N - 1, d = q - 1; if (near(a, b) && near(a, d) && near(b, d) && near(b, q) && near(d, q)) idx.push(a, d, b, b, d, q); }
    const geoOf = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); trash.push(g); return g; };
    const texOf = (data) => { const cv = document.createElement('canvas'); cv.width = s.w; cv.height = s.h; cv.getContext('2d').putImageData(new ImageData(data, s.w, s.h), 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; trash.push(t); return t; };
    // (colours run out a little under the edge of the land, or it would have a dark rim)
    const top = s.top.slice(); for (let pass = 0; pass < 3; pass++) { const was = top.slice(); for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) { const i = (y * s.w + x) * 4; if (was[i + 3]) continue; for (const o of [-4, 4, -s.w * 4, s.w * 4]) if (was[i + o + 3]) { top[i] = was[i + o]; top[i + 1] = was[i + o + 1]; top[i + 2] = was[i + o + 2]; top[i + 3] = 1; break; } } } for (let i = 3; i < top.length; i += 4) if (top[i] === 1) top[i] = 2;
    const ground = new THREE.Mesh(geoOf(p), new THREE.MeshStandardMaterial({ map: texOf(top), roughness: 1, alphaTest: 0.5, side: up ? THREE.DoubleSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -40 })); ground.receiveShadow = true; high.add(ground); trash.push(ground.material);
    if (!up) { // the shallows about it, in a light tone of the sea there
      const data = new Uint8ClampedArray(s.w * s.h * 4), deep = [0, 0, 0], tone = [0, 0, 0]; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x, k = s.top[i * 4 + 3] ? 1 : s.wet[i] / 255; if (k < 0.02) continue; const q = lie.to(((x + 0.5) / s.w - 0.5) * TABLE, ((y + 0.5) / s.h - 0.5) * seat.depth); seaAt(q.x, q.z, deep); if (painted.now) shallow(deep, k, tone); else { tone[0] = deep[0] + k * 92; tone[1] = deep[1] + k * 88; tone[2] = deep[2] + k * 56; } data.set([tone[0], tone[1], tone[2], Math.min(255, k * 300)], i * 4); }
      const water = new THREE.Mesh(geoOf(flat), new THREE.MeshStandardMaterial({ map: texOf(data), transparent: true, depthWrite: false, roughness: 0.55, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -20 })); group.add(water); trash.push(water.material);
    }
    let low = Infinity, tall = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < p.length; i += 3) { if (s.high[i / 3] <= 0) continue; tall = Math.max(tall, p[i + 1]); x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); low = 0; } return { box: low ? null : [x0, x1, z0, z1], tall };
  };
  const others = lands.filter((m) => m.id !== map.id).map((m) => { const seat = { ...seatOn(m), cols: m.width || 800, rows: m.height || 600 }, lie = laidOut(out, m, seat), at = lie.mid; return { id: m.id, name: m.name, map: m, seat, lie, x: at.x, z: at.z, y: (m._lift || 0) * out.seat.rho, wide: seat.wide * out.seat.rho, box: null, floats: !!m._lift }; }).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  (async () => {
    if (ocean?.src && await colour.load(ocean.src) && on) { painted.now = true; tinted(); onChange(); }
    for (const o of others) {
      if (!on) return; try { const s = await sketch(o.map, { eraKey, eraPaint: paintOf?.(o.map) || null, biomeLookup, rivers: (await riversOf?.(o.map)) || [] }, alive); if (!on || !s) return; if (s.dry) { const { box, tall } = sheet(o.map, s); Object.assign(o, { box, tall }); if (box && !o.floats && Math.max(box[1] - box[0], box[3] - box[2]) < out.seat.rho * 2.5) { /* (one on the far side lies all round the rim) */ o.x = (box[0] + box[1]) / 2; o.z = (box[2] + box[3]) / 2; } } o.done = true; onLand?.(others); onChange(); } catch (err) { console.error(`${o.name} is not shown around the map`, err); } await pause();
    }
  })();

  return {
    group, out, lands: others,
    // what of the planet has to fit in view for every landmass to be seen: [x0, x1, z0, z1]
    get span() { const b = [-W / 2, W / 2, -D / 2, D / 2]; for (const o of others) { const r = Math.min(o.wide / 2, out.rim / 2), q = o.box || [o.x - r, o.x + r, o.z - r, o.z + r]; b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[1]); b[2] = Math.min(b[2], q[2]); b[3] = Math.max(b[3], q[3]); } return b; },
    within: out.within,
    // how far it is from there to the nearest map of a landmass, in radians
    clear(x, z) { const P = out.toDir(x, z); return Math.min(Math.PI, apart(P, out.seat.C) - out.seat.reach, ...others.filter((o) => !o.floats).map((o) => apart(P, o.seat.C) - o.seat.reach)); },
    // the landmass whose map lies there, the smallest if there are several, and where on it: { o, x, y }
    landAt(x, z) { let best = null; for (const o of others) { if (o.floats) continue; const q = o.lie.back(x, z); if (q && (!best || o.seat.tall < best.o.seat.tall)) { const [mx, my] = mapOf(o.seat, q.x, q.z); best = { o, x: mx, y: my }; } } return best; },
    // a spot on another landmass's map → on this table
    from(o, x, y) { const q = tableOf(o.seat, x, y); return o.lie.to(q.x, q.z); },
    latLng(x, z) { const P = out.toDir(x, z); return { lat: Math.asin(Math.max(-1, Math.min(1, P[1]))) / RAD, lng: Math.atan2(P[2], P[0]) / RAD }; },
    // flat: how flat the land is drawn now · sunk: the eye is under water
    frame(flat, sunk) { if (high.scale.y !== flat) high.scale.y = flat; if (group.visible !== (seen && !sunk)) group.visible = seen && !sunk; },
    show(v) { seen = v; }, get shown() { return seen; },
    dispose() { on = false; scene.remove(group); trash.forEach((t) => t.dispose()); },
  };
}
