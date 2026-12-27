import * as THREE from 'three';
import { ROCK_NORMAL, ROCK_PARS, newSeat, rockTile, seatOf } from './rockFace';
import { cavesOf } from './caveList';
import { soft } from './land';

// Caves dug into the side of the rock. The land itself is a sheet of heights, with only one height to a spot, so a cave
// is kept beside it: hollow balls, one after another along the way it was dug, that run into each other.
//   kept with the map: [[x, y, r, h, v], …]  x, y, r (how wide) in map units · h, v: how high its middle lies and how tall it is, as shares of the highest peak
//   drawn: { x, y, z, r, v, p } in table units (before the hills are flattened, see closeUp); p: its own unevenness
// Σ exp(-SHARP · (distance in radii - 1)) is above 1 inside. The same sum is worked out here and by the graphics card,
// which leaves the ground open wherever it runs through a hollow.
const SHARP = 6, REACH = 1.75, MOST_PITS = 128, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// how far a ball bulges in or out towards (a, b, c), in radii
const uneven = (a, b, c, p) => 0.085 * Math.sin(a * 2.7 + p) * Math.sin(b * 3.1 + p * 1.7) + 0.075 * Math.sin(c * 2.9 + p * 2.3) * Math.sin(a * 3.7 - b * 1.9 + p) + 0.03 * Math.sin(a * 7.3 + c * 5.1 + p * 3.1) * Math.sin(b * 6.7 - c * 4.3);
const UNEVEN = `float uneven(vec3 q, float p) { return .085 * sin(q.x * 2.7 + p) * sin(q.y * 3.1 + p * 1.7) + .075 * sin(q.z * 2.9 + p * 2.3) * sin(q.x * 3.7 - q.y * 1.9 + p) + .03 * sin(q.x * 7.3 + q.z * 5.1 + p * 3.1) * sin(q.y * 6.7 - q.z * 4.3); }`;
const part = (b, x, y, z) => { const a = (x - b.x) / b.r, c = (z - b.z) / b.r; if (a > REACH || a < -REACH || c > REACH || c < -REACH) return 0; const h = (y - b.y) / b.v; if (h > REACH || h < -REACH) return 0; const d = Math.sqrt(a * a + h * h + c * c); return d > REACH ? 0 : Math.exp(-SHARP * (d - 1 + uneven(a, h, c, b.p))); };
// how hollow a spot is among these balls: above 1 inside a cave
export const hollow = (balls, x, y, z) => { let n = 0; for (const b of balls) n += part(b, x, y, z); return n; };
export const ballsOver = (balls, x, z) => balls.filter((b) => Math.abs(x - b.x) < b.r * REACH && Math.abs(z - b.z) < b.r * REACH);

// The hollows above and below a spot: [[floor, roof], …] from the bottom up. least: how low a cave may reach
export function hollowsAt(balls, x, z, least = -Infinity) {
  const here = ballsOver(balls, x, z); if (!here.length) return []; let lo = Infinity, hi = -Infinity, fine = Infinity; for (const b of here) { lo = Math.min(lo, b.y - b.v * 1.5); hi = Math.max(hi, b.y + b.v * 1.5); fine = Math.min(fine, b.v); }
  lo = Math.max(lo, least); if (hi <= lo) return []; const n = clamp(Math.ceil((hi - lo) / (fine * 0.2)), 8, 400), step = (hi - lo) / n, out = [], turn = (a, b) => { const was = hollow(here, x, a, z) > 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (hollow(here, x, m, z) > 1 === was) a = m; else b = m; } return (a + b) / 2; };
  let on = hollow(here, x, lo, z) > 1, from = lo; for (let i = 1; i <= n; i++) { const y = lo + i * step, now = hollow(here, x, y, z) > 1; if (now === on) continue; const at = turn(y - step, y); if (now) from = at; else out.push([from, at]); on = now; }
  if (on) out.push([from, hi]); return out;
}

// ── the rock round a cave, as a mesh ──
// The space is cut into cells `c` wide; only blocks of them near the rock are worked out. (surface nets)
//   bed(x, z): [how low it may reach there, whether that is for the sea's sake (then only out in the sea)]
const B = 8, KEY = 1 << 17, SOLID = 'hollow';
function* shell(balls, c, cv, bed) {
  const blocks = new Map(), o = balls[0], ox = o.x, oy = o.y, oz = o.z; let n = 0;
  const layer = (j) => { let m = blocks.get(j); if (!m) blocks.set(j, (m = new Map())); return m; }, flat = (i, k) => (i + 65536) * KEY + k + 65536;
  const beds = new Map(), low = (i, k) => { const id = flat(i, k); let v = beds.get(id); if (v === undefined) beds.set(id, (v = bed(ox + i * c, oz + k * c))); return v; }; // (how low the cave may go in each column)
  const W = B * c, H = B * cv;
  for (const b of balls) {
    const i0 = Math.floor((b.x - ox - b.r * REACH) / W), i1 = Math.floor((b.x - ox + b.r * REACH) / W), j0 = Math.floor((b.y - oy - b.v * REACH) / H), j1 = Math.floor((b.y - oy + b.v * REACH) / H), k0 = Math.floor((b.z - oz - b.r * REACH) / W), k1 = Math.floor((b.z - oz + b.r * REACH) / W);
    for (let j = j0; j <= j1; j++) { const m = layer(j); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const id = flat(i, k), had = m.get(id); if (had === SOLID) continue;
      const ax = ox + i * W - b.x, ay = oy + j * H - b.y, az = oz + k * W - b.z, nx = Math.max(ax, -ax - W, 0) / b.r, ny = Math.max(ay, -ay - H, 0) / b.v, nz = Math.max(az, -az - W, 0) / b.r; if (nx * nx + ny * ny + nz * nz > REACH * REACH) continue;
      const fx = Math.max(Math.abs(ax), Math.abs(ax + W)) / b.r, fy = Math.max(Math.abs(ay), Math.abs(ay + H)) / b.v, fz = Math.max(Math.abs(az), Math.abs(az + W)) / b.r; if (fx * fx + fy * fy + fz * fz < 0.6 && [0, 4, 8].every((p) => [0, 4, 8].every((q) => low(i * B + p, k * B + q) < oy + j * H - cv))) { m.set(id, SOLID); continue; }
      let a = had; if (!a) m.set(id, (a = new Float32Array(B * B * B)));
      for (let y = 0, q = 0; y < B; y++) for (let z = 0; z < B; z++) for (let x = 0; x < B; x++, q++) a[q] += part(b, b.x + ax + x * c, b.y + ay + y * cv, b.z + az + z * c);
      if (++n % 24 === 0) yield;
    } }
  }
  const at = (i, j, k) => { const v = raw(i, j, k), y = oy + j * cv - low(i, k); return y > cv * 2 ? v : Math.min(v, Math.exp((SHARP * 0.3 * y) / cv)); };
  const raw = (i, j, k) => { const a = blocks.get(Math.floor(j / B))?.get(flat(Math.floor(i / B), Math.floor(k / B))); return !a ? 0 : a === SOLID ? 99 : a[((j % B) + B) % B * B * B + (((k % B) + B) % B) * B + (((i % B) + B) % B)]; };
  const how = (v) => clamp(Math.log(Math.max(1e-4, v)) / SHARP, -0.6, 0.6), pos = [], idx = [], cells = new Map();
  const corner = (i, j, k) => { // the one corner of the rock in a cell: in the middle of where it crosses the cell's edges
    let m = cells.get(j); if (!m) cells.set(j, (m = new Map())); const id = flat(i, k), had = m.get(id); if (had !== undefined) return had; const v = []; for (let q = 0; q < 8; q++) v.push(how(at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)))); let x = 0, y = 0, z = 0, w = 0;
    for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) { if (q & e || v[q] > 0 === v[q | e] > 0) continue; const t = v[q] / (v[q] - v[q | e]); x += (q & 1) + (e === 1 ? t : 0); y += ((q >> 1) & 1) + (e === 2 ? t : 0); z += (q >> 2) + (e === 4 ? t : 0); w++; }
    const g = pos.length / 3; pos.push(ox + (i + x / w) * c, oy + (j + y / w) * cv, oz + (k + z / w) * c); m.set(id, g); return g;
  };
  const R = B + 2, box = new Uint8Array(R * R * R), quad = (a, b, c1, d, turn) => { if (turn) idx.push(a, b, c1, a, c1, d); else idx.push(a, c1, b, a, d, c1); };
  let seen = 0; for (const [J, m] of blocks) for (const [id, a] of m) {
    if (a === SOLID) continue; const I = Math.floor(id / KEY) - 65536, K = (id % KEY) - 65536; if (++seen % 12 === 0) yield;
    // which of its spots, and of those just past its near and far sides, are hollow
    let some = 0; for (let y = -1, q = 0; y <= B; y++) for (let z = -1; z <= B; z++) for (let x = -1; x <= B; x++, q++) some += box[q] = at(I * B + x, J * B + y, K * B + z) > 1 ? 1 : 0; if (!some || some === box.length) continue;
    // (edges that start in this block; those that start in a block without a surface cross none, but for its far sides)
    for (let y = -1; y < B; y++) for (let z = -1; z < B; z++) for (let x = -1; x < B; x++) {
      const q = ((y + 1) * R + z + 1) * R + x + 1, s = box[q], a1 = box[q + 1] !== s && y >= 0 && z >= 0, a2 = box[q + R * R] !== s && x >= 0 && z >= 0, a3 = box[q + R] !== s && x >= 0 && y >= 0; if (!a1 && !a2 && !a3) continue;
      if (y < 0 || z < 0 || x < 0) { const p = blocks.get(J + (y < 0 ? -1 : 0))?.get(flat(I + (x < 0 ? -1 : 0), K + (z < 0 ? -1 : 0))); if (p && p !== SOLID) continue; }
      const i = I * B + x, j = J * B + y, k = K * B + z;
      if (a1) quad(corner(i, j - 1, k - 1), corner(i, j, k - 1), corner(i, j, k), corner(i, j - 1, k), !s);
      if (a2) quad(corner(i - 1, j, k - 1), corner(i - 1, j, k), corner(i, j, k), corner(i, j, k - 1), !s);
      if (a3) quad(corner(i - 1, j - 1, k), corner(i, j - 1, k), corner(i, j, k), corner(i - 1, j, k), !s);
    }
  }
  return { pos, idx };
}

// Cut the shell where it comes out of the hill; → corners, triangles, and which of them lie at a mouth.
//   ground(x, z): how high the land is drawn there
function* trim({ pos, idx }, ground) {
  const n0 = pos.length / 3, over = new Float64Array(n0), above = (x, y, z) => y - ground(x, z); for (let i = 0; i < n0; i++) { over[i] = above(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (i % 400 === 399) yield; }
  const mouth = [], between = new Map(), out = [];
  const cut = (a, b) => { // where the edge from a (kept) to b (cut off) comes out: a hair beyond, so that no gap shows
    const id = a * 4194304 + b, had = between.get(id); if (had !== undefined) return had; let lo = 0, hi = 1; const p = (t, q) => pos[a * 3 + q] + (pos[b * 3 + q] - pos[a * 3 + q]) * t; for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (above(p(m, 0), p(m, 1), p(m, 2)) > 0) hi = m; else lo = m; }
    const g = pos.length / 3; pos.push(p(hi, 0), p(hi, 1), p(hi, 2)); between.set(id, g); mouth.push(g); return g;
  };
  for (let i = 0; i < idx.length; i += 3) {
    if (i % 1500 === 0) yield; const tri = [idx[i], idx[i + 1], idx[i + 2]], away = tri.map((g) => over[g] > 0), n = away.filter(Boolean).length; if (n === 3) continue; if (!n) { out.push(...tri); continue; }
    const at = away.findIndex((v) => (n === 1 ? v : !v)), a = tri[at], b = tri[(at + 1) % 3], c = tri[(at + 2) % 3]; if (n === 2) out.push(a, cut(a, b), cut(a, c)); else { const p = cut(b, a), q = cut(c, a); out.push(p, b, c, p, c, q); }
  }
  return { pos, idx: out, mouth };
}

// How far each corner is from the way out, along the rock; and the rock's own roughness, none of it at the mouth.
function* finish({ pos, idx, mouth }, lies, wide, cell) {
  const n = pos.length / 3, far = new Float32Array(n).fill(1e9), next = new Int32Array(idx.length * 2), head = new Int32Array(n).fill(-1), to = new Int32Array(idx.length * 2); let e = 0;
  for (let i = 0; i < idx.length; i += 3) for (let q = 0; q < 3; q++) { const a = idx[i + q], b = idx[i + ((q + 1) % 3)]; to[e] = b; next[e] = head[a]; head[a] = e++; to[e] = a; next[e] = head[b]; head[b] = e++; } yield;
  let ring = mouth.slice(); for (const g of ring) far[g] = 0; for (let turn = 0; ring.length && turn < 4000; turn++) { const then = []; for (const a of ring) for (let k = head[a]; k >= 0; k = next[k]) { const b = to[k], d = far[a] + Math.hypot(pos[a * 3] - pos[b * 3], (pos[a * 3 + 1] - pos[b * 3 + 1]) * lies, pos[a * 3 + 2] - pos[b * 3 + 2]); if (d < far[b] - 1e-12) { if (far[b] - d > cell * 0.02) then.push(b); far[b] = d; } } ring = then; if (turn % 8 === 7) yield; }
  // (used corners only, close together: the graphics card has few digits)
  const as = new Int32Array(n).fill(-1); let m = 0; for (const g of idx) if (as[g] < 0) as[g] = m++; const mid = [0, 0, 0]; for (let g = 0; g < n; g++) if (as[g] >= 0) for (let q = 0; q < 3; q++) mid[q] += pos[g * 3 + q] / m;
  const at = new Float32Array(m * 3), dim = new Float32Array(m), nor = new Float32Array(m * 3), full = new Float64Array(m * 3); for (let g = 0; g < n; g++) { const i = as[g]; if (i < 0) continue; for (let q = 0; q < 3; q++) full[i * 3 + q] = pos[g * 3 + q] - mid[q]; dim[i] = Math.min(1e6, far[g] / wide); }
  const ix = idx.map((g) => as[g]), normals = () => { nor.fill(0); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], ux = full[b] - full[a], uy = full[b + 1] - full[a + 1], uz = full[b + 2] - full[a + 2], vx = full[c] - full[a], vy = full[c + 1] - full[a + 1], vz = full[c + 2] - full[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; } } for (let i = 0; i < m; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let q = 0; q < 3; q++) nor[i * 3 + q] /= l; } };
  normals(); yield; const size = wide * 0.9;
  for (let i = 0; i < m; i++) { const x = (full[i * 3] + mid[0]) / size, y = (full[i * 3 + 1] + mid[1]) * lies / size, z = (full[i * 3 + 2] + mid[2]) / size; const k = clamp(dim[i] * 1.2, 0, 1), r = ((soft(x * 2.1 + y * 1.3, z * 2.1 - y * 1.7) - 0.5) * 0.2 + (soft(x * 5.3 + 7 - y * 3.1, z * 5.3 + y * 4.1) - 0.5) * 0.09) * wide * k; const flat = nor[i * 3 + 1] > 0.6 ? 0.2 : 1; // (a floor one can walk on)
    full[i * 3] += nor[i * 3] * r * flat; full[i * 3 + 1] += (nor[i * 3 + 1] * r * flat) / lies; full[i * 3 + 2] += nor[i * 3 + 2] * r * flat; if (i % 3000 === 2999) yield; }
  normals(); at.set(full); return { at, nor, dim, ix, mid };
}

// ── the hollows, kept up to date with the map ──
//   toTable(kept): a ball where it is drawn, toMap: the other way · ground(x, z): how high the land is drawn · bed(x, z): how low a cave may reach there
const NONE = [];
export function createCaves({ toTable, toMap, ground, bed, lying, group }) {
  let all = [], done = new Map(), age = 0, made = 0; const seat = newSeat(), lamp = { value: 0 }, known = new WeakMap(); let cell = 1, cells = new Map();
  // The rock as it is drawn, by squares seen from above, so that whoever walks there stands on just what can be seen.
  let tiles = null; const TILES = 128;
  const chart = () => {
    const g = mesh.geometry, p = g.attributes.position, ix = g.index.array, n = ix.length / 3, { min, max } = (g.computeBoundingBox(), g.boundingBox), w = Math.max(max.x - min.x, 1e-9) / TILES, d = Math.max(max.z - min.z, 1e-9) / TILES, heads = new Int32Array(TILES * TILES).fill(-1), next = [], face = [], to = (v, l) => clamp(Math.floor(v / l), 0, TILES - 1);
    for (let i = 0; i < n; i++) { const [a, b, c] = [ix[i * 3], ix[i * 3 + 1], ix[i * 3 + 2]], xs = [p.getX(a), p.getX(b), p.getX(c)], zs = [p.getZ(a), p.getZ(b), p.getZ(c)], x1 = to(Math.max(...xs) - min.x, w), z1 = to(Math.max(...zs) - min.z, d); for (let j = to(Math.min(...zs) - min.z, d); j <= z1; j++) for (let k = to(Math.min(...xs) - min.x, w); k <= x1; k++) { next.push(heads[j * TILES + k]); face.push(i); heads[j * TILES + k] = next.length - 1; } }
    return { p, ix, min, max, w, d, heads, next, face, to };
  };
  // → the floors and roofs of what is drawn above and below a spot: [[y, does it face up?], …] from the bottom up
  const crossed = (x0, z0) => {
    tiles ||= chart(); const { p, ix, min, max, w, d, heads, next, face, to } = tiles, x = x0 - mesh.position.x, z = z0 - mesh.position.z, out = []; if (x < min.x || x > max.x || z < min.z || z > max.z) return out;
    for (let q = heads[to(z - min.z, d) * TILES + to(x - min.x, w)]; q >= 0; q = next[q]) {
      const i = face[q] * 3, a = ix[i], b = ix[i + 1], c = ix[i + 2], ax = p.getX(a), az = p.getZ(a), bx = p.getX(b) - ax, bz = p.getZ(b) - az, cx = p.getX(c) - ax, cz = p.getZ(c) - az, area = bz * cx - bx * cz; if (Math.abs(area) < 1e-30) continue;
      const u = ((z - az) * cx - (x - ax) * cz) / area, v = (bz * (x - ax) - bx * (z - az)) / area; if (u < 0 || v < 0 || u + v > 1) continue; out.push([p.getY(a) + (p.getY(b) - p.getY(a)) * u + (p.getY(c) - p.getY(a)) * v + mesh.position.y, area > 0]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  };
  const near = (x, z) => cells.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) || NONE, isHollow = (x, y, z) => { const l = near(x, z); return l.length > 0 && y > bed(x, z) && hollow(l, x, y, z) > 1; };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { crags: { value: rockTile() }, seatWide: seat.wide, seatFine: seat.fine, lying, lamp });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float deep; varying float vDeep; varying vec3 vAt, vLie;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvAt = position; vLie = normal; vDeep = deep;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying float vDeep; uniform float lying, lamp;\n${ROCK_PARS}`)
      .replace('#include <map_fragment>', `vec3 rockAt = vAt * vec3(1., lying, 1.); float light, broad; vec3 flank = normalize(vec3(vLie.x, vLie.y / lying, vLie.z));
vec4 r = rockFace(rockAt, dFdx(rockAt), dFdy(rockAt), flank, length(vViewPosition), light, broad);
float floorBy = smoothstep(.7, .93, flank.y) * smoothstep(-.15, .3, flank.y * .4 - r.w * .5 - light * .4), day = exp(-vDeep * .7); // earth and gravel lie on the floor
diffuseColor.rgb = mix(stoneOf(r.w, light, broad, .1), soilOf(r.w, light) * 1.25, floorBy * .7); rockBy = 1. - floorBy * .6; rockLean = r.xyz * 2.1;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${ROCK_NORMAL}`)
      // the sun reaches in at the mouth, the light of the sky a little further; whoever goes in carries a lamp
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float eyeFar = length(vViewPosition), lit = lamp > 0. ? 1. / (1. + pow(eyeFar / lamp, 2.) * 6.) : 0.; reflectedLight.directDiffuse *= smoothstep(.12, .6, day); reflectedLight.directSpecular *= smoothstep(.12, .6, day);
reflectedLight.indirectDiffuse *= .3 + .7 * day; reflectedLight.indirectSpecular *= day; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.62, .57, .5) * (.18 + .82 * day) * (.55 + .45 * dot(normal, normalize(vViewPosition))); /* (what bounces about in there) */ reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.25, .86, .5) * lit * (.25 + .75 * max(0., dot(normal, normalize(vViewPosition)))) * (1. - day * .8);`);
  };
  mat.customProgramCacheKey = () => 'cave';
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.visible = false; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
  const place = () => { const { x, y, z } = mesh.position; seatOf(x, y * lying.value, z, seat); };
  return {
    get any() { return all.length > 0; }, get shown() { return mesh.visible; }, get balls() { return all; }, mesh, lamp, place, toMap, seen: (q) => known.get(q) || toTable(q),
    read(list) { all = (list || []).map((q) => { let b = known.get(q); if (!b) known.set(q, (b = { ...toTable(q), id: ++made })); return b; });
      cells = new Map(); if (!all.length) return; cell = Math.max(all.reduce((n, b) => n + b.r, 0) / all.length, all.reduce((n, b) => Math.max(n, b.r), 0) / 8) * REACH * 2; // (which balls are about, by squares of the map)
      for (const b of all) for (let j = Math.floor((b.z - b.r * REACH) / cell); j <= Math.floor((b.z + b.r * REACH) / cell); j++) for (let i = Math.floor((b.x - b.r * REACH) / cell); i <= Math.floor((b.x + b.r * REACH) / cell); i++) { const k = `${i},${j}`, l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); }
    },
    // the ground is drawn anew: every mouth has to fit it again
    regrounded() { age++; done.clear(); },
    // is the ground itself open at this spot?
    open: (x, z, y = near(x, z).length ? ground(x, z) : 0) => y > 0.0003 && isHollow(x, y, z),
    // is a spot in the hollow of a cave, under the ground?
    inside: (x, y, z) => isHollow(x, y, z) && y < ground(x, z),
    solid: (x, y, z) => y < ground(x, z) && !isHollow(x, y, z),
    // where one can stand: [[floor, roof], …]; under the open sky the roof is Infinity
    floors(x, z) {
      const top = ground(x, z), out = [], l = near(x, z); let open = false;
      if (l.length && mesh.visible) { open = top > 0.0003 && isHollow(x, top, z); let from = null; for (const [y, up] of crossed(x, z)) { if (up) from ??= y; else if (from !== null) { out.push([from, y]); from = null; } } if (from !== null) out.push([from, open ? Infinity : top]); if (from === null) open = false; }
      else if (l.length) for (const [lo, hi] of hollowsAt(l, x, z, bed(x, z))) { if (lo >= top) continue; if (hi >= top) open = top > 0.0003; out.push([lo, hi >= top && open ? Infinity : Math.min(hi, top)]); }
      if (!open) out.push([top, Infinity]); return out;
    },
    // those of a list that come near enough to the surface to open it
    breaking: (list) => list.filter((b) => { if (b.age !== age) { let lo = Infinity, hi = -Infinity; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const y = ground(b.x + i * b.r * 0.6, b.z + j * b.r * 0.6); lo = Math.min(lo, y); hi = Math.max(hi, y); } b.age = age; b.skin = lo < b.y + b.v * 1.4 && hi > b.y - b.v * 1.4; } return b.skin; }),
    // where somebody at this height stands on coming here, able to step up so far: [floor, roof], or null for no way through
    stand(x, z, foot, climb, tall) { let best = null; for (const f of this.floors(x, z)) if (f[0] <= foot + climb && f[1] - Math.max(f[0], -Infinity) >= tall && (!best || f[0] > best[0])) best = f; return best; },
    // the rock of what can be seen from `dist` away from (x, z), finer the closer it is; → what puts it in place
    *build(x, z, dist, quick = false) {
      const seen = all.filter((b) => b.r > Math.max(dist * 0.6, Math.hypot(b.x - x, b.z - z) - b.r) * 0.004), parts = [], next = new Map(), was = age;
      for (const balls of cavesOf(seen)) {
        const away = Math.max(dist * 0.6, Math.min(...balls.map((b) => Math.hypot(b.x - x, b.z - z) - b.r))), rs = balls.map((b) => b.r).sort((a, b) => a - b), usual = rs[rs.length >> 1], tall = balls.reduce((n, b) => n + b.v / b.r, 0) / balls.length;
        let c = Math.max(rs[Math.floor(rs.length * 0.1)] / (quick ? 4.5 : 6.5), 1.15 ** Math.ceil(Math.log(away / 260) / Math.log(1.15))); const cost = () => balls.reduce((n, b) => n + Math.min(((3.5 * b.r) / c) ** 3, 40 * ((3 * b.r) / c) ** 2), 0); while (cost() > (quick ? 5e5 : 3e6)) c *= 1.15;
        const key = `${c.toPrecision(6)}|${balls.map((b) => b.id).join()}`, had = done.get(key); if (had !== undefined) { next.set(key, had); if (had) parts.push(had); continue; }
        next.set(key, null); const big = balls.filter((b) => b.r > c * 0.9); if (!big.length) continue; const net = yield* shell(big, c, c * tall, bed); if (!net.idx.length) continue; const cutOff = yield* trim(net, ground); if (!cutOff.idx.length || !cutOff.mouth.length) continue; // (with no way in, there is nothing to see)
        const part1 = yield* finish(cutOff, lying.value, usual, c); next.set(key, part1); parts.push(part1);
      }
      if (was === age) done = next; if (!parts.length) return () => { mesh.visible = false; };
      const n = parts.reduce((k, p) => k + p.dim.length, 0), at = new Float32Array(n * 3), nor = new Float32Array(n * 3), deep = new Float32Array(n), ix = new Uint32Array(parts.reduce((k, p) => k + p.ix.length, 0)); let o = 0, i0 = 0;
      const { mid } = parts.slice().sort((a, b) => Math.hypot(a.mid[0] - x, a.mid[2] - z) - Math.hypot(b.mid[0] - x, b.mid[2] - z))[0]; // (the nearest is drawn the most exactly)
      for (const p of parts) { for (let i = 0; i < p.dim.length; i++) for (let q = 0; q < 3; q++) at[(o + i) * 3 + q] = p.at[i * 3 + q] + (p.mid[q] - mid[q]); nor.set(p.nor, o * 3); deep.set(p.dim, o); for (const i of p.ix) ix[i0++] = i + o; o += p.dim.length; yield; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
      return () => { mesh.geometry.dispose(); mesh.geometry = geo; tiles = null; mesh.position.set(...mid); mesh.visible = true; place(); };
    },
    dispose() { group.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
  };
}

// ── the openings in a square of ground ── the balls that break through it, for the graphics card
export const PIT_PARS = `uniform highp sampler2D pits; uniform int pitCount; uniform vec4 pitBox; uniform float pitSea; ${UNEVEN}
float hollowAt(vec3 at) { // above 1: open (a hair more is asked for where the ground is cut, so that it reaches past the rock below it)
  if (pitCount == 0 || at.y < pitSea || at.x < pitBox.x || at.z < pitBox.y || at.x > pitBox.z || at.z > pitBox.w) return 0.; float n = 0.;
  for (int i = 0; i < pitCount; i++) { vec4 a = texelFetch(pits, ivec2(0, i), 0), b = texelFetch(pits, ivec2(1, i), 0); vec3 q = (at - a.xyz) * b.xyx; float d = dot(q, q); if (d > ${(REACH * REACH).toFixed(4)}) continue; n += exp(${(-SHARP).toFixed(1)} * (sqrt(d) - 1. + uneven(q, a.w))); } return n;
}`;
export function newPits() {
  const d = new Float32Array(MOST_PITS * 8), tex = new THREE.DataTexture(d, 2, MOST_PITS, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const count = { value: 0 }, box = { value: new THREE.Vector4() }, tile = { value: tex }, tide = { value: -1e9 }; // (tide: level with the sea, where nothing opens)
  return {
    get any() { return count.value > 0; },
    wear(s) { s.uniforms.pits = tile; s.uniforms.pitCount = count; s.uniforms.pitBox = box; s.uniforms.pitSea = tide; }, dispose: () => tex.dispose(),
    // the square lies about (cx, cy, cz) and is S × SZ wide; dist: how far away it is looked at from
    set(balls, cx, cy, cz, S, SZ, dist) {
      const at = balls.filter((b) => b.r > dist * 0.003 && Math.abs(b.x - cx) < S / 2 + b.r * REACH && Math.abs(b.z - cz) < SZ / 2 + b.r * REACH);       if (at.length > MOST_PITS) at.sort((a, b) => b.r - a.r).length = MOST_PITS; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      at.forEach((b, i) => { d.set([b.x - cx, b.y - cy, b.z - cz, b.p, 1 / b.r, 1 / b.v, 0, 0], i * 8); x0 = Math.min(x0, b.x - b.r * REACH - cx); x1 = Math.max(x1, b.x + b.r * REACH - cx); z0 = Math.min(z0, b.z - b.r * REACH - cz); z1 = Math.max(z1, b.z + b.r * REACH - cz); });
      tide.value = 0.0003 - cy; count.value = at.length; box.value.set(x0, z0, x1, z1); if (at.length) tex.needsUpdate = true;
    },
  };
}
// a picture of the shadows that lets the sun in through them
export function pitShade(pits) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { pits.wear(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvAt = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${PIT_PARS}`).replace('#include <map_fragment>', 'if (hollowAt(vAt) > 1.12) discard;\n#include <map_fragment>'); };
  m.customProgramCacheKey = () => 'pitshade'; return m;
}
