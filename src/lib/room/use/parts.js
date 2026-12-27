import * as THREE from 'three';

// Taking a door, a lid or a wheel off a piece of furniture to move it, and putting it back.
// A mesh remembers where each of the shapes it was joined from begins (geo.userData.cuts, see builder.js).
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function shapesIn(body) { // → [{ mesh, a, b (its corners), box, name }], in the body's own space
  const out = []; body.children.forEach((mesh) => { const g = mesh.geometry, cuts = g?.userData.cuts; if (!cuts || mesh.userData.loose || mesh.userData.extra) return; if (!g.userData.boxes) { const p = g.attributes.position; g.userData.boxes = cuts.map((a, i) => { const b = cuts[i + 1] ?? p.count, box = new THREE.Box3(), v = V(); for (let j = a; j < b; j++) box.expandByPoint(v.fromBufferAttribute(p, j)); return { a, b, box }; }); } for (const s of g.userData.boxes) out.push({ mesh, ...s, name: mesh.name }); }); return out;
}
// Lift some of them off. at: the point they turn round → { group, undo } or null when there are none
export function liftOff(body, chosen, at) {
  if (!chosen.length) return null; const group = new THREE.Group(), by = new Map(), made = []; group.position.copy(at); group.userData.extra = true; for (const s of chosen) { if (!by.has(s.mesh)) by.set(s.mesh, []); by.get(s.mesh).push(s); }
  const cut = (g, ranges) => { const n = new THREE.BufferGeometry(), total = ranges.reduce((t, [a, b]) => t + b - a, 0); for (const [k, at2] of Object.entries(g.attributes)) { const w = at2.itemSize, arr = new at2.array.constructor(total * w); let o = 0; for (const [a, b] of ranges) { arr.set(at2.array.subarray(a * w, b * w), o); o += (b - a) * w; } n.setAttribute(k, new THREE.BufferAttribute(arr, w, at2.normalized)); } let o = 0; const boxes = []; for (const [a, b] of ranges) { for (const s of g.userData.boxes) if (s.a >= a && s.b <= b) boxes.push({ a: s.a - a + o, b: s.b - a + o, box: s.box }); o += b - a; } n.userData.cuts = boxes.map((s) => s.a); n.userData.boxes = boxes; made.push(n); return n; }; // (so that another part can be lifted off what is left)
  const back = []; for (const [mesh, list] of by) { const g = mesh.geometry, off = list.map((s) => [s.a, s.b]).sort((a, b) => a[0] - b[0]), left = []; let from = 0; for (const [a, b] of off) { if (a > from) left.push([from, a]); from = b; } if (from < g.attributes.position.count) left.push([from, g.attributes.position.count]); const m = new THREE.Mesh(cut(g, off), mesh.material); m.position.copy(at).negate(); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; group.add(m); mesh.geometry = cut(g, left); back.push([mesh, g]); }
  body.add(group); return { group, undo: () => { back.forEach(([m, g]) => { m.geometry = g; }); group.removeFromParent(); made.forEach((g) => g.dispose()); } };
}
export const boxOf = (shapes) => shapes.reduce((b, s) => b.union(s.box), new THREE.Box3());
