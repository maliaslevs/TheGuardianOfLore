import * as THREE from 'three';
import { isPlain } from '@/lib/detailSetting';

// A 3D model of the person's own (an upload, see CharacterAsset) as the outside of a building.
// Kept like any other shape outside (see outerShape.js): look.outer or plan.outer = { k: 'own',
//   m: the upload, src: its file, fmt: what sort of file, n: its name
//   wd: how many metres it is across, at its widest · ht: made taller (×) · t: turned (degrees) · x, z: moved sideways and forwards (m) · y: raised (m)
//   d: where its own front door is, [x, z, which way it faces, how high], in the model's own measure · to: which door of the floorplan that is (the first, if not said) }
// With d it hangs on that door: wherever the door of the floorplan goes, it goes along. Without, it stands about the middle of the plan.
const num = (v, lo, hi, or) => { const n = Number(v); return v !== undefined && v !== null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : or; }, r3 = (v) => Math.round(v * 1000) / 1000;
export const isFacade = (o) => o?.k === 'own';
export function parseFacade(v) {
  if (!isFacade(v) || typeof v.src !== 'string' || !v.src) return undefined; const out = { k: 'own', m: String(v.m || v.src), src: v.src, fmt: String(v.fmt || 'glb') };
  if (v.n) out.n = String(v.n).replace(/[{}]/g, '').slice(0, 60); out.wd = r3(num(v.wd, 0.5, 400, 10)); const put = (k, lo, hi, usual) => { const n = r3(num(v[k], lo, hi, usual)); if (n !== usual) out[k] = n; };
  put('ht', 0.3, 4, 1); put('t', -360, 360, 0); put('x', -100, 100, 0); put('z', -100, 100, 0); put('y', -30, 30, 0);
  if (Array.isArray(v.d) && v.d.length >= 3 && v.d.length < 5 && v.d.every((n) => Number.isFinite(Number(n)))) { out.d = v.d.map((n) => r3(Number(n))); if (v.to) out.to = String(v.to).replace(/[{}]/g, ''); } return out;
}

// ── fetching it ── → { parts: [{ mat, geo, low }], faces, size: [x, y, z], raw: how wide the file says it is }: its widest side is 1 across, it stands on 0
const got = new Map(), bad = new Map(), coming = new Map(), subs = new Set();
export const onFacade = (fn) => { subs.add(fn); return () => subs.delete(fn); }; // told the file, once it is here
export const facadeReady = (o) => got.get(o?.src) || null;
export function loadFacade(o) {
  if (got.has(o.src)) return Promise.resolve(got.get(o.src));
  if (!coming.has(o.src)) coming.set(o.src, import('@/lib/character/loadCharacterMesh').then(({ loadCharacterMesh }) => loadCharacterMesh({ id: o.m, file_uri: o.src, format: o.fmt || 'glb' })).then(({ object }) => { const f = takeApart(object); got.set(o.src, f); bad.delete(o.src); subs.forEach((fn) => fn(o.src)); return f; }).catch((err) => { bad.set(o.src, Date.now()); throw err; }).finally(() => coming.delete(o.src)));
  return coming.get(o.src);
}
// what there is of it now; if nothing, it is sent for
export function facadeOf(o) { const f = got.get(o.src); if (f) return f; if (!(Date.now() - (bad.get(o.src) || 0) < 30000)) loadFacade(o).catch((err) => console.warn('The outside of a building did not load', err)); return null; }

// ── taking the file apart: one shape for each thing it is made of, three corners to a face ──
const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function reader(tex) { // the colour of a picture somewhere, for drawings of the building on flat maps
  try {
    const img = tex.image, w = Math.min(256, img.width), h = Math.min(256, img.height), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, one = (v) => v - Math.floor(v);
    return (u, v) => { const i = (Math.min(h - 1, Math.floor(one(tex.flipY ? 1 - v : v) * h)) * w + Math.min(w - 1, Math.floor(one(u) * w))) * 4; return [linear(d[i]), linear(d[i + 1]), linear(d[i + 2])]; };
  } catch { return null; }
}
const uvOf = (tex) => (tex?.channel ? `uv${tex.channel}` : 'uv');
// as the buildings beside it are: lit by the sun and the sky alone, so nothing can be a mirror, and never quite black in the shade
function matOf(m) {
  const main = m.map || m.emissiveMap || m.normalMap || m.roughnessMap, same = (t) => (t && uvOf(t) === uvOf(main) ? t : null), glows = m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0.02, thin = m.transmission > 0.2; // (every picture on it has to lie the same way)
  for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
  const q = new THREE.MeshStandardMaterial({ vertexColors: true, color: m.color ? m.color.clone() : '#ffffff', map: m.map || null, normalMap: same(m.normalMap), roughnessMap: same(m.roughnessMap), alphaMap: same(m.alphaMap), bumpMap: same(m.bumpMap), bumpScale: m.bumpScale ?? 1, roughness: Math.max(0.25, m.roughness ?? 0.85), metalness: Math.min(0.3, m.metalness ?? 0), side: m.side, alphaTest: m.alphaTest || 0, transparent: m.transparent || thin, opacity: thin ? 0.4 : m.opacity, depthWrite: m.transparent && m.opacity < 0.95 ? false : m.depthWrite });
  if (m.normalScale) q.normalScale.copy(m.normalScale); if (glows) { q.emissive.copy(m.emissive); q.emissiveMap = same(m.emissiveMap); q.emissiveIntensity = Math.min(1.5, m.emissiveIntensity); } else { q.emissive.copy(q.color).multiplyScalar(0.1); q.emissiveMap = q.map; }
  for (const k of ['map', 'normalMap', 'roughnessMap', 'alphaMap', 'bumpMap', 'emissiveMap']) if (q[k]?.channel) { q[k] = q[k].clone(); q[k].channel = 0; } q.userData = { lent: true }; return q;
}
function takeApart(object) {
  object.updateMatrixWorld(true); const by = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  object.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return; for (let p = o; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry, a = g.attributes, n = g.index ? g.index.count : a.position.count, list = [].concat(o.material), groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }], flip = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld);
    for (const { start, count, materialIndex } of groups) {
      const m = list[materialIndex || 0]; if (!m || m.visible === false) continue; const bare = !m.map && !m.alphaMap && !m.normalMap && !m.emissiveMap && !m.transparent && !(m.transmission > 0.2) && !(m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0.02), key = bare ? `plain${m.side}` : m.uuid; // (all that is of one flat colour is one shape)
      if (!by.has(key)) by.set(key, { m, bare, p: [], n: [], u: [], c: [] }); const s = by.get(key), uv = a[uvOf(m.map || m.emissiveMap || m.normalMap || m.roughnessMap)] || a.uv, end = Math.min(n, start + count), hue = bare && m.color ? m.color : { r: 1, g: 1, b: 1 };
      for (let i = start; i + 2 < end; i += 3) for (let k = 0; k < 3; k++) {
        const j = i + (flip ? 2 - k : k), q = g.index ? g.index.getX(j) : j; o.getVertexPosition(q, v).applyMatrix4(o.matrixWorld); s.p.push(v.x, v.y, v.z); lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); lo[2] = Math.min(lo[2], v.z); hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y); hi[2] = Math.max(hi[2], v.z);
        if (a.normal) { v.fromBufferAttribute(a.normal, q).applyMatrix3(nm).normalize(); s.n.push(v.x, v.y, v.z); } else s.n.push(0, 0, 0);
        s.u.push(uv ? uv.getX(q) : 0, uv ? uv.getY(q) : 0); if (a.color && (m.vertexColors || bare)) s.c.push(a.color.getX(q) * hue.r, a.color.getY(q) * hue.g, a.color.getZ(q) * hue.b); else s.c.push(hue.r, hue.g, hue.b);
      }
    }
  });
  const wide = Math.max(hi[0] - lo[0], hi[2] - lo[2]); if (!(wide > 0)) throw new Error('There is nothing in this model'); const k = 1 / wide, mx = (lo[0] + hi[0]) / 2, mz = (lo[2] + hi[2]) / 2;
  const parts = [...by.values()].filter((s) => s.p.length).map((s) => {
    const p = new Float32Array(s.p), n = new Float32Array(s.n); for (let i = 0; i < p.length; i += 3) { p[i] = (p[i] - mx) * k; p[i + 1] = (p[i + 1] - lo[1]) * k; p[i + 2] = (p[i + 2] - mz) * k; }
    for (let i = 0; i < p.length; i += 9) { if (n[i] || n[i + 1] || n[i + 2]) continue; const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; for (let q = 0; q < 9; q++) n[i + q] = c[q % 3] / l; } // (a file without them)
    const mat = matOf(s.m); if (s.bare) { mat.color.set('#ffffff'); mat.emissive.set('#000000'); } const see = mat.map && reader(mat.map), tone = mat.color, art = new Float32Array(p.length), c = new Float32Array(s.c), u = new Float32Array(s.u), t = new THREE.Vector2();
    for (let i = 0; i < p.length; i += 9) { const o = (i / 3) * 2; t.set((u[o] + u[o + 2] + u[o + 4]) / 3, (u[o + 1] + u[o + 3] + u[o + 5]) / 3); if (mat.map?.matrixAutoUpdate) mat.map.updateMatrix(); if (mat.map) t.applyMatrix3(mat.map.matrix); const w = see ? see(t.x, t.y).map((v) => Math.min(1, v * 1.5)) : [1, 1, 1]; /* (pictures on models have shade painted into them already, and small flat drawings of them come out dark) */ for (let q = 0; q < 9; q += 3) { art[i + q] = c[i + q] * tone.r * w[0]; art[i + q + 1] = c[i + q + 1] * tone.g * w[1]; art[i + q + 2] = c[i + q + 2] * tone.b * w[2]; } }
    return { mat, geo: { p, n, u, c, art } };
  });
  const faces = parts.reduce((q, s) => q + s.geo.p.length / 9, 0), low = coarser(parts.map((s) => s.geo), faces); parts.forEach((s, i) => { s.low = low ? low[i] : null; });
  return { parts, faces, size: [(hi[0] - lo[0]) * k, (hi[1] - lo[1]) * k, (hi[2] - lo[2]) * k], raw: wide };
}
// The same with far fewer faces, for when it is far off: corners that lie close together become one, and what is left of faces between them goes
const ENOUGH = 16000;
function coarser(geos, faces) {
  if (faces <= ENOUGH * 1.4) return null; let cells = 96, best = null;
  for (let go = 0; go < 5; go++) {
    const at = new Map(), key = (p, i) => (Math.floor(p[i] * cells + 512) * 4096 + Math.floor(p[i + 1] * cells)) * 4096 + Math.floor(p[i + 2] * cells + 512);
    for (const { p } of geos) for (let i = 0; i < p.length; i += 3) { const k = key(p, i), w = at.get(k); if (w) { w[0] += p[i]; w[1] += p[i + 1]; w[2] += p[i + 2]; w[3]++; } else at.set(k, [p[i], p[i + 1], p[i + 2], 1]); }
    let left = 0; best = geos.map((g) => {
      const { p } = g, keep = []; for (let i = 0; i < p.length; i += 9) { const a = key(p, i), b = key(p, i + 3), c = key(p, i + 6); if (a !== b && b !== c && a !== c) keep.push(i); } left += keep.length;
      const out = { p: new Float32Array(keep.length * 9), n: new Float32Array(keep.length * 9), u: new Float32Array(keep.length * 6), c: new Float32Array(keep.length * 9), art: new Float32Array(keep.length * 9) };
      keep.forEach((i, j) => { for (let q = 0; q < 3; q++) { const w = at.get(key(p, i + q * 3)); for (let d = 0; d < 3; d++) out.p[j * 9 + q * 3 + d] = w[d] / w[3]; } for (const [k, w] of [['n', 9], ['c', 9], ['art', 9], ['u', 6]]) out[k].set(g[k].subarray((i / 9) * w, (i / 9) * w + w), j * w); }); return out;
    });
    if (left <= ENOUGH * 1.25) break; cells = Math.max(10, Math.floor(cells * Math.min(0.85, Math.sqrt(ENOUGH / left))));
  }
  return best;
}

// ── standing it round a building ── base: the building as drawn (see planBuilding)
export const frontOf = (base, o) => { const l = base?.front || base?.walk?.doors || []; return (o?.to && l.find((d) => d.id === o.to)) || l[0] || null; };
// where the model's own middle, front and top go: → Matrix4, from its own measure to metres about the middle of the building
export function facadeMatrix(base, o) {
  const door = frontOf(base, o), n = door ? [door.nx, door.nz] : [0, 1], a = o.d && door ? Math.atan2(n[1], n[0]) - o.d[2] + ((o.t || 0) * Math.PI) / 180 : ((o.t || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), side = [n[1], -n[0]], w = o.wd; let x = 0, z = 0;
  if (o.d && door) { x = door.x + n[0] * ((door.wall || 0.17) + 0.05) - (o.d[0] * c - o.d[1] * s) * w; z = door.z + n[1] * ((door.wall || 0.17) + 0.05) - (o.d[0] * s + o.d[1] * c) * w; }
  x += side[0] * (o.x || 0) + n[0] * (o.z || 0); z += side[1] * (o.x || 0) + n[1] * (o.z || 0);
  return new THREE.Matrix4().set(c * w, 0, -s * w, x, 0, w * (o.ht || 1), 0, o.y || 0, s * w, 0, c * w, z, 0, 0, 0, 1);
}
// how far it reaches: { x0, x1, z0, z1, top }
export function facadeBounds(M, f) {
  const [w, h, d] = f.size, v = new THREE.Vector3(), out = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, top: 0 };
  for (const i of [-0.5, 0.5]) for (const k of [-0.5, 0.5]) { v.set(i * w, h, k * d).applyMatrix4(M); out.x0 = Math.min(out.x0, v.x); out.x1 = Math.max(out.x1, v.x); out.z0 = Math.min(out.z0, v.z); out.z1 = Math.max(out.z1, v.z); out.top = Math.max(out.top, v.y); } return out;
}
// How wide it has to be to go round all the rooms
export function coverWidth(base, o, f) {
  const one = facadeBounds(facadeMatrix(base, { ...o, wd: 1, x: 0, z: 0 }), f), w = base.width / 2, d = base.depth / 2, door = o.d && frontOf(base, o), [ax, az] = door ? [door.x + door.nx * ((door.wall || 0.17) + 0.05), door.z + door.nz * ((door.wall || 0.17) + 0.05)] : [0, 0]; // (it grows out from its door, or from its middle)
  const need = [[w - ax, one.x1 - ax], [w + ax, ax - one.x0], [d - az, one.z1 - az], [d + az, az - one.z0]].map(([far, reach]) => (far > 0.4 && reach > 0.06 ? far / reach : 0)), across = Math.max((w * 2) / (one.x1 - one.x0), (d * 2) / (one.z1 - one.z0)); return Math.round(Math.max(1, Math.min(across * 2.2, Math.max(across, ...need) * 1.03)) * 10) / 10; // (a door far to one side would make it enormous)
}
// what stands in the way of someone walking there: the ground in squares, and those with a wall of it over them at knee or chest height
function footOf(M, f) {
  const cells = new Set(), b = facadeBounds(M, f), size = Math.max(0.35, Math.max(b.x1 - b.x0, b.z1 - b.z0) / 90), e = M.elements, at = (p, i) => [e[0] * p[i] + e[8] * p[i + 2] + e[12], e[5] * p[i + 1] + e[13], e[2] * p[i] + e[10] * p[i + 2] + e[14]], put = (x, z) => cells.add(Math.floor(x / size + 4096) * 8192 + Math.floor(z / size + 4096));
  for (const { geo: { p } } of f.parts) for (let i = 0; i < p.length; i += 9) {
    const t = [at(p, i), at(p, i + 3), at(p, i + 6)], y0 = Math.min(t[0][1], t[1][1], t[2][1]), y1 = Math.max(t[0][1], t[1][1], t[2][1]); if (y1 < 0.5 || y0 > 1.5) continue;
    for (const y of [0.55, 1, 1.45]) { if (y < y0 || y > y1) continue; const cut = []; for (let q = 0; q < 3; q++) { const g = t[q], h = t[(q + 1) % 3]; if (g[1] < y !== h[1] < y) { const k = (y - g[1]) / (h[1] - g[1]); cut.push([g[0] + (h[0] - g[0]) * k, g[2] + (h[2] - g[2]) * k]); } } if (cut.length < 2) continue; const [g, h] = cut, n = Math.max(1, Math.ceil(Math.hypot(h[0] - g[0], h[1] - g[1]) / (size * 0.5))); for (let q = 0; q <= n; q++) put(g[0] + ((h[0] - g[0]) * q) / n, g[1] + ((h[1] - g[1]) * q) / n); }
  }
  // only what can be come up to from outside, in rows
  const X0 = Math.floor(b.x0 / size) - 1, X1 = Math.floor(b.x1 / size) + 1, Z0 = Math.floor(b.z0 / size) - 1, Z1 = Math.floor(b.z1 / size) + 1, id = (x, z) => (x + 4096) * 8192 + z + 4096, open = new Set([id(X0, Z0)]), todo = [[X0, Z0]], met = new Set();
  while (todo.length) { const [x, z] = todo.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = x + i, q = z + j, k = id(p, q); if (p < X0 || p > X1 || q < Z0 || q > Z1 || open.has(k)) continue; if (cells.has(k)) { met.add(k); continue; } open.add(k); todo.push([p, q]); } }
  const walls = []; for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { if (!met.has(id(x, z))) continue; const from = x; while (met.has(id(x + 1, z))) x++; walls.push([(from + 0.5) * size, (z + 0.5) * size, (x + 0.5) * size, (z + 0.5) * size, size / 2]); }
  return { walls, size, has: (x, z) => cells.has(id(Math.floor(x / size), Math.floor(z / size))) };
}
// The building's model with this outside: its parts are called own0, own1, … · near: with all its faces, for close by
export function facadeModel(base, o, f) {
  const M = facadeMatrix(base, o), e = M.elements, N = new THREE.Matrix3().getNormalMatrix(M).elements, b = facadeBounds(M, f), low = f.parts[0].low && !(isPlain() && f.faces < 90000); // (with plain detail nothing gets finer from nearby)
  const shape = (g) => {
    const p = new Float32Array(g.p.length), n = new Float32Array(g.n.length); for (let i = 0; i < p.length; i += 3) { const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2], u = g.n[i], v = g.n[i + 1], w = g.n[i + 2]; p[i] = e[0] * x + e[8] * z + e[12]; p[i + 1] = e[5] * y + e[13]; p[i + 2] = e[2] * x + e[10] * z + e[14]; const X = N[0] * u + N[3] * v + N[6] * w, Y = N[1] * u + N[4] * v + N[7] * w, Z = N[2] * u + N[5] * v + N[8] * w, l = Math.hypot(X, Y, Z) || 1; n[i] = X / l; n[i + 1] = Y / l; n[i + 2] = Z / l; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.BufferAttribute(g.u, 2)); q.setAttribute('color', new THREE.BufferAttribute(g.c, 3)); q.userData.art = g.art; return q;
  };
  const all = (which) => Object.fromEntries(f.parts.map((s, i) => [`own${i}`, shape(which === 'low' ? s.low : s.geo)])), foot = footOf(M, f), front = o.d && frontOf(base, o);
  const doors = (base.walk?.doors || []).map((d) => { // in at its own door, or straight through its walls from the floorplan's
    if (front && d.id === front.id && d.x === front.x && d.z === front.z) { const side = [d.nz, -d.nx], x = d.x + d.nx * ((d.wall || 0.17) + 0.05 + (o.z || 0)) + side[0] * (o.x || 0), z = d.z + d.nz * ((d.wall || 0.17) + 0.05 + (o.z || 0)) + side[1] * (o.x || 0); return { ...d, x, z, wall: 0.1 }; }
    let far = 0; for (let t = 0; t < 40; t += foot.size * 0.5) for (const k of [-0.3, 0, 0.3]) if (foot.has(d.x + d.nx * t - d.nz * k, d.z + d.nz * t + d.nx * k)) far = t + foot.size * 0.5; return far ? { ...d, x: d.x + d.nx * far, z: d.z + d.nz * far, wall: 0.1 } : d;
  });
  const x = Math.max(Math.abs(b.x0), Math.abs(b.x1)), z = Math.max(Math.abs(b.z0), Math.abs(b.z1));
  return { ...base, near: low ? () => ({ geo: { ...base.geo, ...all('geo') } }) : null, geo: { ...base.geo, ...all(low ? 'low' : 'geo') }, outer: { own: true, mats: f.parts.map((s) => s.mat) }, width: x * 2, depth: z * 2, extent: Math.max(x, z) * 2, height: b.top, bounds: b, walk: { ...base.walk, walls: foot.walls, doors } };
}
export const facadeMats = (outer, more = {}) => Object.fromEntries(outer.mats.map((m, i) => { const q = m.clone(); if (more.transparent) Object.assign(q, more, { opacity: more.opacity * m.opacity }); return [`own${i}`, q]; }));
export const isSkin = (k) => ['panes', 'frames', 'core', 'shine'].includes(k) || /^own\d/.test(k); // what a building's shape of its own outside is made of
