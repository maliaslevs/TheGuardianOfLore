import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { feel } from '@/lib/grain/feel';
import { along } from '@/lib/grain/wear';
import { finer, roomLevel } from './finer';

// Collects many small shapes and joins those that share a material into one
// mesh, so a room of hundreds of pieces draws in a handful of calls.
export class Builder {
  constructor(fine = roomLevel()) { this.fine = fine; /* how finely, or null for just as they are given: see finer.js */ this.parts = {}; this.base = new THREE.Matrix4(); this.piece = null; } // piece: the furniture that what is added next belongs to

  // `m`: a Matrix4, or { p: [x,y,z], r: [x,y,z], s: scale }
  add(mat, geo, m) {
    const { part } = geo.userData, M = this.base.clone().multiply(m instanceof THREE.Matrix4 ? m : place(m)); if (this.fine) geo = finer(geo, M, this.fine);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && geo.userData.coloured)) g.deleteAttribute(k); // (coloured: its corners have colours of their own)
    g.applyMatrix4(M); along(g, geo, M);
    g.userData = { ...g.userData, piece: this.piece, ...(part ? { part: { k: part.k, at: new THREE.Vector3(...(part.at || [0, 0, 0])).applyMatrix4(M) } } : {}) }; // (part: an eye or an ear, which move by themselves: see landscape/beasts.js)
    /* (copies of one shape share theirs) */ (this.parts[mat] ||= []).push(g);
    return this;
  }

  box(mat, w, h, d, m, bevel = 0.02) {
    const r = Math.min(bevel, w / 2.1, h / 2.1, d / 2.1);
    const n = this.fine?.room ? (r > 0.07 ? 4 : r > 0.03 ? 3 : r > 0.004 ? 2 : r > 0.0015 ? 1 : 0) : this.fine ? (r > 0.012 ? 4 : r > 0.004 ? 3 : r > 0.0007 ? 1 : 0) : r > 0.004 ? 2 : 0;
    return this.add(mat, n ? new RoundedBoxGeometry(w, h, d, n, r) : new THREE.BoxGeometry(w, h, d), m);
  }

  // → a mesh per material; `tiled` materials get even texture tiling, in metres.
  // With `kit` (see furniture.js) each piece of furniture gets meshes of its own.
  build(materials, tiled = {}, kit = null) {
    const group = new THREE.Group();
    for (const [name, list] of Object.entries(this.parts)) {
      const sets = new Map(); for (const g of list) { const id = (kit?.all.has(g.userData.piece) && g.userData.piece) || ''; if (!sets.has(id)) sets.set(id, []); sets.get(id).push(g); }
      for (const [id, some] of sets) { // all of them, whichever group they are in, are in group.userData.meshes
        const geo = mergeGeometries(some); geo.userData.cuts = cutsOf(some);
        some.forEach((g) => g.dispose());
        if (tiled[name]) boxUv(geo, tiled[name], isWall(name));
        const mesh = new THREE.Mesh(geo, materials[name]);
        mesh.name = name; if (tiled[name]) mesh.userData.tile = tiled[name];
        (id ? kit.inner(id) : group).add(mesh); (group.userData.meshes ||= []).push(mesh);
      }
    }
    this.parts = {};
    return group;
  }
}

// where each shape begins in the mesh they are joined into, so that a door or a lid can be told from the rest (see use/parts.js)
const cutsOf = (list) => { const out = []; let at = 0; for (const g of list) { const n = g.attributes.position.count, own = g.userData.cuts; if (own?.length && own.at(-1) < n) out.push(...own.map((c) => at + c)); else out.push(at); at += n; } return out; };

export function place({ p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const v = Array.isArray(s) ? s : [s, s, s];
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...v));
}

// The walls of a floorplan's rooms, inside and out, whatever they are made of.
export const isWall = (name) => /\|(wall|outside)(~|$)/.test(name || '');

// Texture coordinates from where a face is in the room, not from its shape.
// walls: patterns run along each wall, whichever way it faces or bends.
//   → for those, which way they run at each corner of a triangle: 1 as one reads, -1 back to front, 0 as for anything else
export function boxUv(geo, size, walls = false) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2)); // (some shapes, like the plants, are made without any)
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 3; k++) { nx += n.getX(i + k); ny += n.getY(i + k); nz += n.getZ(i + k); }
    nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz);
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      if (nx > ny && nx > nz) uv.setXY(k, z / size, y / size);
      else if (ny > nz) uv.setXY(k, z / size, x / size);
      else uv.setXY(k, x / size, y / size);
    }
  }
  return walls ? alongWalls(geo, size) : null;
}

// Upright faces are followed from each to the next, as if the wall were rolled out flat, so stones keep their
// size on slanting and round walls and carry on over every bend. It starts afresh at the corners of a room.
function alongWalls(geo, size) {
  const p = geo.attributes.position, uv = geo.attributes.uv, way = new Int8Array(p.count), segs = new Map(), key = (x, z) => `${Math.round(x * 500)},${Math.round(z * 500)}`;
  let upright = 0, uneven = 0; const found = [];
  for (let i = 0; i + 2 < p.count; i += 3) {
    const X = [0, 1, 2].map((k) => p.getX(i + k)), Y = [0, 1, 2].map((k) => p.getY(i + k)), Z = [0, 1, 2].map((k) => p.getZ(i + k));
    const nx = (Y[1] - Y[0]) * (Z[2] - Z[0]) - (Z[1] - Z[0]) * (Y[2] - Y[0]), ny = (Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]), nz = (X[1] - X[0]) * (Y[2] - Y[0]) - (Y[1] - Y[0]) * (X[2] - X[0]), l = Math.hypot(nx, ny, nz), h = Math.hypot(nx, nz); if (l < 1e-9) continue;
    if (Math.abs(ny) > l * 0.01) { if (Math.abs(ny) < l * 0.8) uneven += l; continue; } upright += l;
    const d = [nz / h, -nx / h], t = X.map((x, k) => x * d[0] + Z[k] * d[1]), a = t.indexOf(Math.min(...t)), b = t.indexOf(Math.max(...t)); if (t[b] - t[a] < 1e-5) continue; // d: to the right, as one looks at it
    const from = key(X[a], Z[a]), to = key(X[b], Z[b]), id = `${from}>${to}`; let s = segs.get(id); if (!s) segs.set(id, (s = { from, to, d, at: t[a], long: t[b] - t[a], x: X[a], z: Z[a], u: null })); found.push([i, s]);
  }
  if (uneven > upright * 0.1) return way; // bare rock has no courses to follow
  const starts = new Map(), ends = new Map(); for (const s of segs.values()) { if (!starts.has(s.from)) starts.set(s.from, []); starts.get(s.from).push(s); if (!ends.has(s.to)) ends.set(s.to, []); ends.get(s.to).push(s); }
  const on = (s, list) => (list || []).filter((q) => q !== s && q.u === null && q.d[0] * s.d[0] + q.d[1] * s.d[1] > 0.6).sort((q, r) => r.d[0] * s.d[0] + r.d[1] * s.d[1] - q.d[0] * s.d[0] - q.d[1] * s.d[1]);
  for (const s of [...segs.values()].sort((q, r) => r.long - q.long)) { // the longest pieces lie where they always have
    if (s.u !== null) continue; const flat = Math.abs(s.d[0]) >= Math.abs(s.d[1]), turn = (flat ? s.d[0] : s.d[1]) < 0 ? -1 : 1; s.turn = turn; s.u = (flat ? s.x : s.z) * turn;
    for (const todo = [s]; todo.length;) { const q = todo.pop(); for (const n of on(q, starts.get(q.to))) { n.u = q.u + q.long; n.turn = turn; todo.push(n); } for (const n of on(q, ends.get(q.from))) { n.u = q.u - n.long; n.turn = turn; todo.push(n); } }
  }
  for (const [i, s] of found) for (let k = i; k < i + 3; k++) { uv.setXY(k, ((s.u + p.getX(k) * s.d[0] + p.getZ(k) * s.d[1] - s.at) * s.turn) / size, p.getY(k) / size); way[k] = s.turn; }
  return way;
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Greyscale hull plating: seams, bolts and slightly different plates.
export function platingTexture(seed = 7, cells = 5) {
  const N = 1024, c = document.createElement('canvas'), ctx = c.getContext('2d'), rnd = seeded(seed);
  c.width = c.height = N;
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, 0, N, N);
  const cut = (x, y, w, h, depth) => {
    if (depth > 0 && Math.max(w, h) > N / cells) {
      const t = 0.35 + rnd() * 0.3;
      if (w > h) { cut(x, y, w * t, h, depth - 1); cut(x + w * t, y, w * (1 - t), h, depth - 1); } else { cut(x, y, w, h * t, depth - 1); cut(x, y + h * t, w, h * (1 - t), depth - 1); }
      return;
    }
    const v = 226 + Math.round(rnd() * 26);
    ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(40,44,50,0.75)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.fillStyle = 'rgba(70,75,82,0.8)';
    if (w > 90 && h > 90) for (const [a, b] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) { ctx.beginPath(); ctx.arc(x + a, y + b, 4, 0, 7); ctx.fill(); }
    if (rnd() < 0.22 && w > 120 && h > 90) for (let i = 0; i < 5; i++) ctx.fillRect(x + w * 0.3, y + h * 0.35 + i * 11, w * 0.4, 5);
  };
  cut(0, 0, N, N, 6);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return feel(t, 'metal');
}

// how much there is to see of a shape, once
export function areaOf(geo) {
  if (geo.userData.area !== undefined) return geo.userData.area; const p = geo.attributes.position, ix = geo.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = ix ? ix.count : p?.count || 0; let sum = 0;
  for (let i = 0; i + 2 < n; i += 3) { const [q, r, s] = [i, i + 1, i + 2].map((k) => (ix ? ix.getX(k) : k)); a.fromBufferAttribute(p, q); b.fromBufferAttribute(p, r).sub(a); c.fromBufferAttribute(p, s).sub(a); sum += b.cross(c).length() / 2; } return (geo.userData.area = sum);
}
