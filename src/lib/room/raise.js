import * as THREE from 'three';
import { boxUv, isWall } from './builder';

// Makes a finished room taller: whatever is higher than `cut` goes up by `tall`
// metres and the walls grow in between, so windows get longer and arches keep
// their shape. Furniture stays on the floor; what hangs comes down on a rod.
const LONG = /curtain|drape|pillar|column|post/i;
// `at`: the height of the cut, or [the cut, above what lamps and things on the walls go up too]
export function raiseRoom(room, tall, at) {
  const [cut, above] = [at].flat().length > 1 ? at : [[at].flat()[0], [at].flat()[0]];
  if (!(tall > 0) || !cut) return room; const { group, furniture: kit } = room, M = new THREE.Matrix4(), I = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3(); group.updateMatrixWorld(true);
  const stretch = (m) => {
    M.copy(group.matrixWorld).invert().multiply(m.matrixWorld); I.copy(M).invert(); const p = m.geometry.attributes.position, e = M.elements, high = (i) => e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i) + e[13]; let any = false; for (let i = 0; i < p.count && !any; i++) any = high(i) > cut; if (!any) return;
    const up = new THREE.Vector3(I.elements[4], I.elements[5], I.elements[6]).multiplyScalar(tall), map = [m.material].flat()[0]?.map;
    const picture = map && !m.userData.tile && map.wrapS !== THREE.RepeatWrapping, g = picture || m.geometry.groups.length ? pull(m.geometry, high, up) : splice(m.geometry, high, up, !!map && !m.userData.tile);
    g.userData = { ...m.geometry.userData }; g.boundingBox = g.boundingSphere = null; if (m.userData.tile) boxUv(g, m.userData.tile, isWall(m.name)); m.geometry.dispose(); m.geometry = g;
  };
  // a picture is simply pulled longer
  const pull = (from, high, up) => { const g = from.clone(), p = g.attributes.position, was = from.attributes.position; for (let i = 0; i < p.count; i++) if (high(i) > cut) p.setXYZ(i, was.getX(i) + up.x, was.getY(i) + up.y, was.getZ(i) + up.z); p.needsUpdate = true; return g; };
  // Anything else is cut through at `cut`, and what is above it goes up on a straight piece in between: curves
  // above and below keep their shape, and nothing folds across an opening. `flow`: its pattern carries on upwards
  const splice = (from, high, up, flow) => {
    const names = Object.keys(from.attributes), src = names.map((n) => from.attributes[n]), size = src.map((a) => a.itemSize), at = names.map((_, k) => size.slice(0, k).reduce((q, n) => q + n, 0)), wide = size.reduce((q, n) => q + n, 0), P = at[names.indexOf('position')], N = names.includes('normal') ? at[names.indexOf('normal')] : -1, T = flow && names.includes('uv') ? at[names.indexOf('uv')] : -1, L = up.length(), dir = up.clone().normalize();
    const out = [], n = from.index ? from.index.count : src[0].count, idx = (i) => (from.index ? from.index.getX(i) : i), read = (i) => { const r = []; src.forEach((a) => { for (let c = 0; c < a.itemSize; c++) r.push(a.getComponent(i, c)); }); return r; }, mix = (a, b, t) => a.map((x, c) => x + (b[c] - x) * t), put = (...rows) => { for (const r of rows) for (const x of r) out.push(x); };
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const id = [idx(i), idx(i + 1), idx(i + 2)], h = id.map(high), r = id.map(read), above = h.map((y) => y > cut), many = above.filter(Boolean).length; if (!many) { put(...r); continue; }
      let du = 0, dv = 0; // how the pattern runs upwards here
      if (T >= 0) { const pt = (q, o) => o.set(q[P], q[P + 1], q[P + 2]); pt(r[1], e1).sub(pt(r[0], w)); pt(r[2], e2).sub(pt(r[0], w)); nn.crossVectors(e1, e2); const area = nn.lengthSq(); if (area > 1e-14) { w.copy(dir).addScaledVector(nn, -dir.dot(nn) / area); const steep = w.length(); if (steep > 0.3) { w.divideScalar(steep * steep); const d = nn.clone().cross(e1), f = e2.clone().cross(nn), b = w.dot(f) / area, c = w.dot(d) / area; du = (b * (r[1][T] - r[0][T]) + c * (r[2][T] - r[0][T])) * L; dv = (b * (r[1][T + 1] - r[0][T + 1]) + c * (r[2][T + 1] - r[0][T + 1])) * L; } } }
      const lift = (q) => { const o = [...q]; o[P] += up.x; o[P + 1] += up.y; o[P + 2] += up.z; if (T >= 0) { o[T] += du; o[T + 1] += dv; } return o; }; if (many === 3) { put(...r.map(lift)); continue; }
      const k = above.indexOf(many === 1), a = r[k], b = r[(k + 1) % 3], c = r[(k + 2) % 3], x = mix(a, b, (cut - h[k]) / (h[(k + 1) % 3] - h[k])), y = mix(a, c, (cut - h[k]) / (h[(k + 2) % 3] - h[k])), X = lift(x), Y = lift(y), one = many === 1; // a: alone on its side of the cut
      if (one) { put(lift(a), X, Y); put(x, b, c, x, c, y); } else { put(a, x, y); const B = lift(b), C = lift(c); put(X, B, C, X, C, Y); }
      const mid = (q) => { if (N < 0) return q; const o = [...q]; w.set(o[N], o[N + 1], o[N + 2]); w.addScaledVector(dir, -w.dot(dir)); if (w.length() > 0.05) { w.normalize(); o[N] = w.x; o[N + 1] = w.y; o[N + 2] = w.z; } return o; }, [lo0, lo1, hi0, hi1] = [x, y, X, Y].map(mid); if (one) put(lo0, lo1, hi1, lo0, hi1, hi0); else put(lo0, hi0, hi1, lo0, hi1, lo1);
    }
    const g = new THREE.BufferGeometry(), count = out.length / wide; names.forEach((name, k) => { const a = new Float32Array(count * size[k]); for (let q = 0; q < count; q++) for (let c = 0; c < size[k]; c++) a[q * size[k] + c] = out[q * wide + at[k] + c]; g.setAttribute(name, new THREE.BufferAttribute(a, size[k])); }); return g;
  };
  // a lamp further away still lights the floor
  const lamp = (l, by) => { l.position.y += by; if (l.distance) l.distance += by * 1.6; const was = Math.max(1.3, l.position.y - by - 0.6); l.decay *= Math.log(was + 0.6) / Math.log(was + 0.6 + by); };
  const walk = (o) => {
    if (o.userData.piece || o.userData.station || o.isSprite || o.isPoints || o.isDirectionalLight || o.isHemisphereLight) return;
    if (o.isLight) { if (o.position.y > above) lamp(o, tall); return; }
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (M.elements[13] > cut) { M.elements[13] += tall; o.setMatrixAt(i, M); } } o.instanceMatrix.needsUpdate = true; o.boundingBox = o.boundingSphere = null; return; }
    if (o.isMesh || o.children.length) { box.setFromObject(o); if (!box.isEmpty() && box.min.y > cut - 0.02 && o.parent === group) { o.position.y += tall; return; } }
    if (o.isMesh) stretch(o); [...o.children].forEach(walk);
  };
  [...group.children].forEach(walk);
  kit?.all.forEach((f) => {
    if (!f.ready || !f.box) return; const top = f.at[1] + f.box.max.y, low = f.at[1] + f.box.min.y, up = (by) => { f.at[1] += by; f.node.position.y += by; };
    if (f.put === 'hang') {
      let lit = false; f.inner.traverse((o) => { lit ||= o.isLight; }); up(tall); if (!lit && f.box.max.x - f.box.min.x > 1.2) return;
      const by = tall * 0.6, rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, by, 6), new THREE.MeshStandardMaterial({ color: '#2c2622', roughness: 0.5, metalness: 0.6 })); rod.position.set(f.at[0], top + by / 2, f.at[2]); rod.name = 'rod'; f.inner.add(rod); f.inner.position.y -= by; f.inner.updateMatrix(); f.box.min.y -= by;
      f.inner.traverse((o) => { if (o.isLight) lamp(o, 0.001); });
    } else if (LONG.test(f.name) && top > cut) { f.inner.traverse((o) => { if (o.isMesh && !o.userData.station) stretch(o); }); f.box.max.y += tall; } else if (f.put === 'wall' && low > above) up(tall);
  });
  group.updateMatrixWorld(true); room.raised = tall; return room;
}
