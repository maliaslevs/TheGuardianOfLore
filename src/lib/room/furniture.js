import * as THREE from 'three';

// The furniture a room comes with. Each piece is a group of its own, so it can
// be moved, turned, resized, taken out or lent to another room; what it is used
// for (its places), its lamps and the space it takes up go with it.
//   const kit = createFurniture(group, builder);
//   kit.start('desk', 'Desk'); … kit.end();     whatever is added to the group or the builder in between is the desk's
//   kit.on('desk', () => …)                     more of it, later
//   builder.build(mats, tiles, kit); kit.finish(room);
// put: 'stand' | 'wall' | 'hang' | 'flat' (a rug) · face: the way it looks · back: it belongs against a wall
export function createFurniture(group, builder = {}) {
  const all = new Map(), blocks = [], put = THREE.Object3D.prototype.add, M = new THREE.Matrix4(), v = new THREE.Vector3(); let now = null, room = null;
  group.add = (...o) => { if (o.length) put.apply(now ? now.inner : group, o); return group; };
  const to = (f) => { now = f; builder.piece = f ? f.id : null; };
  const hidden = (o) => o.userData.loose || [].concat(o.material)[0]?.visible === false;
  // its size, seen from the front, and the point it is moved by
  const measure = (f) => {
    const F = new THREE.Matrix4().makeRotationY(-f.face), box = new THREE.Box3(), I = new THREE.Matrix4();
    f.inner.traverse((o) => {
      const p = o.isMesh && !hidden(o) && o.geometry.attributes.position; if (!p) return; M.multiplyMatrices(F, o.matrixWorld);
      if (o.isInstancedMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, I); I.premultiply(M); for (let c = 0; c < 8; c++) box.expandByPoint(v.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).applyMatrix4(I)); } }
      else for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(M));
    });
    return box;
  };
  const settle = (f) => {
    const given = f.box, box = given || measure(f); if (box.isEmpty()) { group.remove(f.node); all.delete(f.id); return; }
    const c = given ? new THREE.Vector3(...f.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), -f.face) : box.getCenter(new THREE.Vector3()); if (given); else if (f.put === 'wall') c.z = box.min.z; else c.y = f.put === 'hang' ? box.max.y : box.min.y < 0.05 ? 0 : box.min.y;
    if (!given) f.box = box.translate(c.clone().negate()); const at = c.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(f.face)); f.at = at.toArray();
    f.inner.rotation.y = -f.face; f.inner.position.copy(c).negate(); f.low = f.inner.position.y; f.inner.updateMatrix(); f.node.position.copy(at); f.node.rotation.y = f.face; f.node.updateMatrixWorld(true); f.ready = true;
  };
  const kit = {
    all, blocks, inner: (id) => all.get(id)?.inner || group,
    start(id, name, { put: how = 'stand', face = 0, back = false, at = null, box = null } = {}) { // at, box: for a piece whose shapes come later
      if (!all.has(id)) { const node = new THREE.Group(), inner = new THREE.Group(); node.userData.piece = id; node.add(inner); put.call(group, node); all.set(id, { id, name, put: how, face, back, at, box, node, inner, places: [], blocks: [], off: false, ready: false }); }
      to(all.get(id)); return kit;
    },
    end() { to(null); return kit; },
    make(id, name, opts, f) { const was = now; kit.start(id, name, opts); try { return f(); } finally { to(was); } },
    on(id, f) { const was = now; to(all.get(id) || null); try { return f(); } finally { to(was); } },
    block(x, z, r) { const c = { x, z, r }; blocks.push(c); now?.blocks.push({ c, x, z, r }); return c; },
    // somewhere to use it from: { hit, halo, stand, look, holder … }
    place(id, at) { at.hit.userData.at = at; if (now) now.places.push({ id, at, stand: at.stand.clone(), look: at.look.clone() }); return at; },
    finish(r) { room = r; group.updateMatrixWorld(true); all.forEach((f) => { if (!f.ready) settle(f); }); room.furniture = kit; return room; },
    // what is written on it: `usual`, unless it has been made to open something else (null: blank)
    shows: (id, usual) => { const c = all.get(id)?.content; return c === undefined ? usual : c || { title: ' ', stat: ' ', lines: [] }; },
    usual: (f) => ({ i: `own:${f.id}`, k: 'own', n: f.name, put: f.put, back: f.back, p: [...f.at], r: f.face, s: 1 }),
    // it: { p, r, s, off (taken out), o (it opens something else than usual) }
    set(id, it) {
      const f = all.get(id); if (!f?.ready) return; const off = !!it.off;
      f.node.position.set(...it.p); f.node.rotation.y = it.r || 0; f.node.scale.setScalar(it.s || 1); f.inner.scale.y = it.sy || 1; f.inner.position.y = f.low * (it.sy || 1); f.inner.updateMatrix(); f.node.updateMatrix(); f.node.updateMatrixWorld(true); f.off = off; f.node.visible = !off;
      M.multiplyMatrices(f.node.matrix, f.inner.matrix); const moved = it.p.some((n, i) => Math.abs(n - f.at[i]) > 0.001) || Math.abs((it.r || 0) - f.face) > 0.001 || (it.s || 1) !== 1 || (it.sy || 1) !== 1;
      for (const p of f.places) { p.at.stand.copy(p.stand).applyMatrix4(M).setY(0); p.at.look.copy(p.look).applyMatrix4(M); p.at.moved = moved; p.at.gone = off || it.o !== undefined; p.at.hit.userData.gone = p.at.gone; const s = room.stations.get(p.id), here = s && placesOf(s), left = here?.filter((a) => !a.gone); if (!left) continue; if (!left.length) s.gone = true; else takePlace(s, left.includes(s.at) ? s.at : left[0]); }
      for (const b of f.blocks) { v.set(b.x, 0, b.z).applyMatrix4(M); b.c.x = off ? 999 : v.x; b.c.z = v.z; b.c.r = off ? 0 : b.r * (it.s || 1); }
    },
  };
  return kit;
}

// Something in the library can be used in more than one place (from the shelf,
// or from the papers on the desk): `takePlace` says which one it is now.
export const placesOf = (s) => s.places || [s];
export function takePlace(s, at) {
  if (!s || !at || at === s) return; if (s.halo && s.halo !== at.halo) s.halo.material.opacity = 0;
  Object.assign(s, { at, halo: at.halo, stand: at.stand, look: at.look, holder: at.holder, w: at.w, h: at.h, moved: at.moved, gone: false });
}
export const hitsOf = (stations, content, more = {}) => [...stations].filter(([id]) => content[id]).flatMap(([id, s]) => [...placesOf(s).map((p) => p.hit), ...(more[id] || [])]);

const softly = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.72)'); g.addColorStop(0.4, 'rgba(255,255,255,.21)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
export const glowMaterial = () => new THREE.SpriteMaterial({ map: softly(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });

// What can be used in a room: an unseen box to point at, a glow, somewhere to
// stand, and a pane where its page opens.
//   add(id, { c: middle, size, turn, stand: [x, z], pane: { p, r, w } }, piece of furniture)
export function createStations(group, kit) {
  const stations = new Map(), unseen = new THREE.MeshBasicMaterial({ visible: false }), glow = glowMaterial(), V = (a) => new THREE.Vector3(...a);
  const add = (id, { c, size, turn = 0, stand, pane = null }, piece = null) => kit.on(piece, () => {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), unseen); hit.position.set(...c); hit.rotation.y = turn; hit.userData.station = id;
    const halo = new THREE.Sprite(glow.clone()); halo.position.set(...c); halo.scale.setScalar(Math.max(...size) * 1.6); halo.material.opacity = 0; halo.userData.halo = true; group.add(hit, halo);
    const at = { hit, halo, stand: V([stand[0], 0, stand[1]]), look: V(c) };
    if (pane) { const holder = new THREE.Object3D(); holder.position.set(...pane.p); holder.rotation.set(...(pane.r || [0, 0, 0]), 'YXZ'); group.add(holder); Object.assign(at, { holder, w: pane.w, h: pane.w / 1.68 }); }
    kit.place(id, at); const s = stations.get(id); if (s) s.places.push(at); else stations.set(id, { ...at, at, places: [at] });
  });
  return { stations, add };
}
