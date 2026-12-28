import * as THREE from 'three';

// The separate pieces of an uploaded character: a rose that floats beside it, a sword that lies next to it.
//   findPieces(object) → [{ name, tris: Map(mesh number → its triangles), size: [w, h, d], apart, sure }]
//       apart: it touches nothing of the body · sure: nothing about it says that it might be a part of the body after all
//   packTris / cutPieces: what was taken off is kept as numbers with the model, whose file stays as it is
//   liftPiece(object, piece) → that piece by itself, as it is shown, around its own middle
// "Mesh number": its place among the meshes of the file, in the order they are walked through.
const NEAR = 0.02;     // of the model's size: things closer together than about this much touch
const LEAST = 0.05;    // smaller than this is a crumb, not a piece
const MOST_RUNS = 4000;
const THINGS = new Set('sword blade dagger knife axe mace hammer staff stave wand scepter sceptre bow quiver arrow spear lance polearm halberd scythe trident shield gun rifle pistol weapon prop lantern torch umbrella parasol basket bag backpack satchel accessory accessories gear hat helmet crown tiara mask glasses goggles rose bouquet'.split(' '));
const PLAIN = /^(object|mesh|node|group|material|default|geometry|primitive|polysurface|polygon|cube|sphere|cylinder|plane|root|scene|model|sketchfab|gltf|armature|skeleton|tripo|part|lambert|phong|standard|initialshading|shading|group|mat|sg|obj|low|high|lod|geo|body|character|mesh0)?$/i;
const wordsOf = (s) => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z]+/).filter(Boolean);
const thingIn = (s) => wordsOf(s).map((w) => w.toLowerCase()).some((w) => THINGS.has(w) || THINGS.has(w.replace(/s$/, '')));
// a name that says something, or ''
const goodName = (s) => { const w = wordsOf(s).filter((x) => x.length > 2 && !PLAIN.test(x) && !/^[a-f]+$/i.test(x)); return w.length && w.length < 5 ? w.join(' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : ''; };
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const matsOf = (m) => (Array.isArray(m.material) ? m.material : [m.material]).filter(Boolean);
export const meshesIn = (object) => { const l = []; object.traverse((o) => { if (o.isMesh) l.push(o); }); return l; };
const triangles = (g) => Math.floor((g.index ? g.index.count : g.attributes.position?.count || 0) / 3);

// where every corner is, as shown: with its bones and its shape
function placed(mesh) {
  const n = mesh.geometry.attributes.position?.count || 0, out = new Float32Array(n * 3), v = new THREE.Vector3(); if (mesh.isSkinnedMesh) mesh.skeleton.update();
  for (let i = 0; i < n; i++) mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(out, i * 3); return out;
}

export function findPieces(object) {
  object.updateMatrixWorld(true); const meshes = meshesIn(object), all = new THREE.Box3(), v = new THREE.Vector3();
  const list = meshes.map((mesh, m) => { if (!shown(mesh) || mesh.isInstancedMesh || !triangles(mesh.geometry)) return null; const at = placed(mesh); for (let i = 0; i < at.length; i += 3) all.expandByPoint(v.fromArray(at, i)); return { mesh, m, at, ix: mesh.geometry.index?.array, n: triangles(mesh.geometry) }; }).filter(Boolean);
  if (!list.length || all.isEmpty()) return []; const size = all.getSize(new THREE.Vector3()), tall = Math.max(size.x, size.y, size.z); if (!(tall > 0)) return [];

  // the surface as small boxes; those next to each other belong together
  const cell = tall * NEAR, W = Math.ceil(1 / NEAR) + 4, cellOf = (x, y, z) => (Math.floor((x - all.min.x) / cell) + 1) + W * ((Math.floor((y - all.min.y) / cell) + 1) + W * (Math.floor((z - all.min.z) / cell) + 1));
  const up = new Int32Array(W * W * W).fill(-1), top = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, join = (a, b) => { a = top(a); b = top(b); if (a !== b) up[b] = a; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const each = (l, f) => { for (let t = 0; t < l.n; t++) { const k = (j) => (l.ix ? l.ix[t * 3 + j] : t * 3 + j) * 3; a.fromArray(l.at, k(0)); b.fromArray(l.at, k(1)); c.fromArray(l.at, k(2)); f(t); } };
  const put = (x, y, z) => { const i = cellOf(x, y, z); if (up[i] < 0) up[i] = i; return i; };
  for (const l of list) each(l, () => {
    const first = put(a.x, a.y, a.z), n = Math.min(80, Math.ceil((Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / cell) * 1.5)); join(first, put(b.x, b.y, b.z)); join(first, put(c.x, c.y, c.z)); // (one triangle is one thing)
    for (let i = 0; i <= n && n > 1; i++) for (let j = 0; j <= n - i; j++) { const p = i / n, q = j / n, r = 1 - p - q; join(first, put(a.x * p + b.x * q + c.x * r, a.y * p + b.y * q + c.y * r, a.z * p + b.z * q + c.z * r)); }
  });
  for (let i = 0; i < up.length; i++) if (up[i] >= 0) for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const j = i + x + W * (y + W * z); if (j > i && up[j] >= 0) join(i, j); }

  // what belongs together
  let lumps = new Map(); const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  for (const l of list) each(l, (t) => {
    const id = top(cellOf(a.x, a.y, a.z)); let u = lumps.get(id); if (!u) lumps.set(id, u = { area: 0, box: new THREE.Box3(), tris: new Map() });
    u.area += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2; u.box.expandByPoint(a).expandByPoint(b).expandByPoint(c); const got = u.tris.get(l.m); if (got) got.push(t); else u.tris.set(l.m, [t]);
  });
  lumps = [...lumps.values()].sort((p, q) => q.area - p.area); const body = lumps.shift();
  // (a petal beside its rose is of the rose)
  for (let again = true; again;) { again = false; for (let i = 0; i < lumps.length && !again; i++) for (let j = i + 1; j < lumps.length; j++) if (lumps[i].box.clone().expandByScalar(tall * 0.03).intersectsBox(lumps[j].box)) { const [p, q] = [lumps[i], lumps.splice(j, 1)[0]]; p.area += q.area; p.box.union(q.box); for (const [m, t] of q.tris) p.tris.set(m, (p.tris.get(m) || []).concat(t)); again = true; break; } }
  const high = body.box.getSize(new THREE.Vector3()), bodyMost = Math.max(high.x, high.y, high.z), dims = (box) => box.getSize(new THREE.Vector3()).toArray(), mid = body.box.getCenter(new THREE.Vector3());
  // its name: that of the mesh, of what it hangs on or of its colours, if it says anything
  const nameOf = (tris) => { const own = [...tris].filter(([m, t]) => t.length > triangles(meshes[m].geometry) * 0.98).sort((p, q) => q[1].length - p[1].length).map(([m]) => meshes[m]); for (const m of own) { const s = goodName(m.name) || (m.parent?.children.length < 4 && goodName(m.parent.name)) || goodName(matsOf(m)[0]?.name); if (s) return s; } return ''; };
  const hasHead = (tris) => [...tris.keys()].some((m) => { const s = meshes[m]; return s.isSkinnedMesh && !body.tris.has(m) && wordsOf(s.name).some((w) => /^(face|head|hair|eyes?|body)$/i.test(w)); });
  const loose = lumps.map((u) => ({ ...u, size: dims(u.box) })).filter((u) => Math.max(...u.size) > bodyMost * LEAST);
  // two of a size, left and right of the middle, may well be hands or wings
  const twin = (u) => { const p = u.box.getCenter(new THREE.Vector3()); return loose.some((o) => { if (o === u) return false; const q = o.box.getCenter(new THREE.Vector3()); return Math.abs(p.x - mid.x + q.x - mid.x) < tall * 0.04 && Math.abs(p.y - q.y) < tall * 0.04 && Math.abs(p.z - q.z) < tall * 0.06 && u.size.every((s, i) => Math.abs(s - o.size[i]) < tall * 0.03); }); };
  const out = loose.map((u) => ({ name: nameOf(u.tris), tris: u.tris, size: u.size, part: Math.max(...u.size) / bodyMost, apart: true, sure: loose.length <= 6 && !twin(u) && !hasHead(u.tris) && u.area < body.area * 0.6 }));

  // what touches the body, but is called a thing
  const taken = new Set(out.flatMap((u) => [...u.tris.keys()])), named = new Map();
  for (const l of list) {
    if (taken.has(l.m)) continue; let from = null; for (let p = l.mesh, i = 0; p && p !== object && i < 3 && !p.isBone; p = p.parent, i++) if (thingIn(p.name)) from = p; if (!from && matsOf(l.mesh).length === 1 && thingIn(matsOf(l.mesh)[0].name)) from = l.mesh; if (!from) continue;
    const g = named.get(from) || { name: goodName(from.name) || goodName(matsOf(l.mesh)[0]?.name), tris: new Map(), box: new THREE.Box3() }; g.tris.set(l.m, Array.from({ length: l.n }, (_, t) => t)); for (let i = 0; i < l.at.length; i += 3) g.box.expandByPoint(v.fromArray(l.at, i)); named.set(from, g);
  }
  if ([...named.values()].reduce((n, g) => n + g.tris.size, 0) < list.length) for (const g of named.values()) { const s = dims(g.box); if (Math.max(...s) > bodyMost * LEAST) out.push({ name: g.name, tris: g.tris, size: s, part: Math.max(...s) / bodyMost, apart: false, sure: false }); }
  return out.sort((p, q) => q.apart - p.apart || q.part - p.part).slice(0, 12);
}

// { mesh number: '*' for all of it, or runs of triangles [gap, how many, gap, how many …] } · null: too scattered to write down
export function packTris(object, tris) {
  const meshes = meshesIn(object), out = {}; let n = 0;
  for (const [m, list] of tris) { if (list.length >= triangles(meshes[m].geometry)) { out[m] = '*'; continue; } const l = [...list].sort((a, b) => a - b), r = []; let end = 0; for (let i = 0; i < l.length;) { let j = i; while (j + 1 < l.length && l[j + 1] === l[j] + 1) j++; r.push(l[i] - end, j - i + 1); end = l[j] + 1; i = j + 1; } n += r.length; out[m] = r; }
  return n > MOST_RUNS * 2 ? null : out;
}

// Some triangles of a shape, with only the corners they use
function only(g, keep, corner = null) {
  const ix = g.index?.array, was = new Map(), from = [], index = []; for (const t of keep) for (let j = 0; j < 3; j++) { const i = ix ? ix[t * 3 + j] : t * 3 + j; let k = was.get(i); if (k === undefined) { was.set(i, k = from.length); from.push(i); } index.push(k); }
  const out = new THREE.BufferGeometry(), pick = (at) => { const A = at.isInterleavedBufferAttribute ? at.data.array.constructor : at.array.constructor, n = at.itemSize, arr = new A(from.length * n), src = at.isInterleavedBufferAttribute ? at.data.array : at.array, step = at.isInterleavedBufferAttribute ? at.data.stride : n, off = at.isInterleavedBufferAttribute ? at.offset : 0; from.forEach((i, k) => { for (let c = 0; c < n; c++) arr[k * n + c] = src[i * step + off + c]; }); return new THREE.BufferAttribute(arr, n, at.normalized); };
  for (const [k, at] of Object.entries(g.attributes)) if (!corner || corner(k)) out.setAttribute(k, pick(at));
  if (!corner) { for (const [k, l] of Object.entries(g.morphAttributes)) out.morphAttributes[k] = l.map(pick); out.morphTargetsRelative = g.morphTargetsRelative; }
  out.setIndex(index); return { g: out, from };
}
const groupOf = (g, t) => { const at = t * 3; return g.groups.find((q) => at >= q.start && at < q.start + q.count)?.materialIndex ?? 0; };

// Takes pieces off a model that was just read. off: [{ tris: see packTris }]
export function cutPieces(object, off) {
  const meshes = meshesIn(object), gone = new Map();
  for (const { tris } of off || []) for (const [m, r] of Object.entries(tris || {})) { if (!meshes[m]) continue; if (r === '*') { gone.set(+m, '*'); continue; } if (gone.get(+m) === '*') continue; const s = gone.get(+m) || new Set(); let at = 0; for (let i = 0; i < r.length; i += 2) { at += r[i]; for (let k = 0; k < r[i + 1]; k++) s.add(at++); } gone.set(+m, s); }
  for (const [m, s] of gone) {
    const mesh = meshes[m], g = mesh.geometry, keep = []; if (s !== '*') for (let t = 0, n = triangles(g); t < n; t++) if (!s.has(t)) keep.push(t);
    if (!keep.length) { if (!mesh.children.length) mesh.removeFromParent(); else { const o = new THREE.Group(); o.name = mesh.name; o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); mesh.parent.add(o); while (mesh.children.length) o.add(mesh.children[0]); mesh.removeFromParent(); } continue; }
    const multi = Array.isArray(mesh.material) && g.groups.length; if (multi) keep.sort((p, q) => groupOf(g, p) - groupOf(g, q) || p - q);
    const made = only(g, keep).g; if (multi) { let start = 0; keep.forEach((t, i) => { const k = groupOf(g, t); if (i + 1 === keep.length || groupOf(g, keep[i + 1]) !== k) { made.addGroup(start * 3, (i + 1 - start) * 3, k); start = i + 1; } }); }
    made.name = g.name; mesh.geometry = made; if (mesh.isSkinnedMesh) { mesh.boundingBox = null; mesh.boundingSphere = null; }
  }
  return object;
}

// One piece as a thing of its own, still and in the size it has there
export function liftPiece(object, piece) {
  object.updateMatrixWorld(true); const meshes = meshesIn(object), out = new THREE.Group(), box = new THREE.Box3(), p = new THREE.Vector3(), q = new THREE.Vector3(), turn = new THREE.Matrix3(); out.name = piece.name || 'Gear';
  for (const [m, list] of piece.tris) {
    const mesh = meshes[m], g = mesh.geometry, at = placed(mesh), by = new Map(), flip = mesh.matrixWorld.determinant() < 0; turn.getNormalMatrix(mesh.matrixWorld);
    for (const t of list) { const k = Array.isArray(mesh.material) ? groupOf(g, t) : 0; if (by.has(k)) by.get(k).push(t); else by.set(k, [t]); }
    for (const [k, l] of by) {
      const { g: made, from } = only(g, l, (n) => /^(uv\d?|color)$/.test(n)), pos = new Float32Array(from.length * 3), nor = g.attributes.normal && new Float32Array(from.length * 3);
      from.forEach((i, j) => {
        p.fromArray(at, i * 3).toArray(pos, j * 3); box.expandByPoint(p); if (!nor) return; q.fromBufferAttribute(g.attributes.normal, i);
        if (mesh.isSkinnedMesh) { const a = mesh.applyBoneTransform(i, new THREE.Vector3().fromBufferAttribute(g.attributes.position, i)); q.add(p.fromBufferAttribute(g.attributes.position, i)); mesh.applyBoneTransform(i, q).sub(a); } q.applyMatrix3(turn).normalize().toArray(nor, j * 3);
      });
      made.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (nor) made.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (flip) { const x = made.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; } if (!nor) made.computeVertexNormals();
      const one = new THREE.Mesh(made, Array.isArray(mesh.material) ? mesh.material[k] : mesh.material); one.name = mesh.name; out.add(one);
    }
  }
  const c = box.getCenter(new THREE.Vector3()); out.children.forEach((o) => o.geometry.translate(-c.x, -c.y, -c.z)); return out;
}
