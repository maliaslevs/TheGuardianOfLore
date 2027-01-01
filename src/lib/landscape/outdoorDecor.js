import * as THREE from 'three';
import { createDecor, nameOf } from '@/lib/room/decor';
import { createSurfaces } from '@/lib/room/surfaces';
import { GARDEN_DESIGN } from '@/lib/room/design';

// Furniture, plants, pictures and 3D models put down out of doors on the 3D map, with the decorating tools of
// the rooms (see room/decor). What is put down about one spot is kept together as a patch: a pin on the map (see
// isDecorPin) with its pieces in metres from there, each as high as it is above the ground at its own place, so
// they follow the land when it is shaped.
//   The rooms' tools think in metres, and the map is a model on a table. So a patch lives in metres, and is only
//   made small and put in its place while a picture is drawn.
export const OUTDOORS = 'outdoors', THEME = 'garden', REACH = 30, FAR = 60; // the name its paint is kept under · metres from a patch's middle that still belong to it · …and how far one can wander while decorating it
const MOST = 19000; // letters in one field of a record (the server takes 20,000)
const SEEN = 160, CROWD = 170, V = (x, y, z) => new THREE.Vector3(x, y, z), r3 = (v) => Math.round(v * 1000) / 1000;
export const outdoorDesign = (skin) => ({ ...GARDEN_DESIGN, skin: skin && Object.keys(skin).length ? { [OUTDOORS]: skin } : undefined });
/** A pin's look → { items, skin } */
export function openPatch(look) { let v = null; try { v = JSON.parse(look); } catch { /* damaged */ } return { items: Array.isArray(v?.decor) ? v.decor.filter((x) => x && Array.isArray(x.p)) : [], skin: v?.skin && typeof v.skin === 'object' ? v.skin : {} }; }
/** …and back, or null when it is more than can be kept */
export function packPatch(items, skin) { const look = { shell: 'decor', decor: items, ...(skin && Object.keys(skin).length ? { skin } : {}) }; return JSON.stringify(look).length > MOST ? null : look; }

// s: the map's scene (see Map3D)
export function createOutdoors(s) {
  const { scene, camera, renderer } = s, patches = new Map(), ray = new THREE.Raycaster(), at = new THREE.Vector2(); let tool = null, grip = null, drag = null, heldKey = null, land = s.built, seatAt = 0, pickAt = 0, flat = 0;
  const near = () => s.built.near, soon = () => { renderer.shadowMap.needsUpdate = true; s.dirty = Math.max(s.dirty || 0, 2); };

  const makePatch = (key, pin) => {
    const place = new THREE.Group(), o = V(0, 0, 0); let m = 1, items = pin.items, skin = pin.skin, seated = '', around = null; place.name = 'outdoors'; place.matrixAutoUpdate = false; scene.add(place);
    const wx = (x) => o.x + x * m, wz = (z) => o.z + z * m;
    // the land itself (or the bed of the sea), in metres above the patch's own middle
    const level = (X, Z) => { const n = near(), w = n.seaFloor?.at(X, Z); return w ? (w.top * n.flat) / m - w.deep : (n.heightHere(X, Z) * n.flat) / m; }, land1 = (x, z) => level(wx(x), wz(z)) - o.y / m;
    const floorAt = (x, z) => { const n = near(), g = land1(x, z), X = wx(x), Z = wz(z); if (n.seaFloor?.at(X, Z) && !(n.bridge?.(X, Z) > 0)) return g; const on = Math.max(n.standAt(X, Z) ?? -9, n.bridge?.(X, Z) ?? -9); return on > -9 ? Math.max(g, (on * n.flat - o.y) / m) : g; }; // (…and what is paved or built over it)
    const settle = () => { m = near().metre; const q = s.built.onMap(pin.x, pin.y); o.set(q.x, 0, q.z); o.y = level(q.x, q.z) * m; };
    settle();
    const real = (list) => list.map((it) => ({ ...it, p: [it.p[0], r3(it.p[1] + land1(it.p[0], it.p[2])), it.p[2]] })), kept = (list) => list.map((it) => ({ ...it, p: [r3(it.p[0]), r3(it.p[1] - land1(it.p[0], it.p[2])), r3(it.p[2])] }));

    // what pieces can stand on or hang against: the ground about you and the buildings near it, as plain triangles in metres
    const shapes = () => {
      const c = around = me(), list = [], sheet = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N = 120, W = 27, R = REACH, step = (W * 2) / N, pos = new Float32Array((N + 1) * (N + 1) * 3), ix = [];
      for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = c.x - W + i * step, z = c.z - W + j * step; pos[k++] = x; pos[k++] = floorAt(x, z); pos[k++] = z; if (i < N && j < N) { const q = j * (N + 1) + i; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } }
      const ground = new THREE.BufferGeometry(); ground.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ground.setIndex(ix); list.push(new THREE.Mesh(ground, sheet));
      const got = [], a = V(0, 0, 0), M = new THREE.Matrix4(), I = new THREE.Matrix4(), ball = new THREE.Sphere(), here = V(wx(c.x), c.y * m + o.y, wz(c.z)), T = new Float32Array(9);
      for (const mesh of [...near().buildings.meshes(), ...(near().walls?.meshes || [])]) {
        const g = mesh.geometry, p = g?.attributes.position, mat = [].concat(mesh.material)[0]; if (!mesh.isMesh || !p || !mat?.visible || mat.colorWrite === false || (mat.transparent && mat.opacity < 0.2)) continue; if (!g.boundingSphere) g.computeBoundingSphere(); mesh.updateWorldMatrix(true, false);
        for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
          M.copy(mesh.matrixWorld); if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, I); M.multiply(I); } ball.copy(g.boundingSphere).applyMatrix4(M); if (ball.center.distanceTo(here) > ball.radius + R * m) continue;
          for (let i = 0, n = g.index ? g.index.count : p.count; i + 2 < n; i += 3) { let close = false; for (let e = 0; e < 3; e++) { a.fromBufferAttribute(p, g.index ? g.index.getX(i + e) : i + e).applyMatrix4(M); T[e * 3] = (a.x - o.x) / m; T[e * 3 + 1] = (a.y - o.y) / m; T[e * 3 + 2] = (a.z - o.z) / m; } const x0 = Math.min(T[0], T[3], T[6]), x1 = Math.max(T[0], T[3], T[6]), z0 = Math.min(T[2], T[5], T[8]), z1 = Math.max(T[2], T[5], T[8]); close = x1 > c.x - R && x0 < c.x + R && z1 > c.z - R && z0 < c.z + R; if (close) got.push(...T); }
        }
      }
      if (got.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(got), 3)); list.push(new THREE.Mesh(g, sheet)); } return list;
    };
    const me = () => { const w = s.walk, x = ((w?.me.x ?? o.x) - o.x) / m, z = ((w?.me.z ?? o.z) - o.z) / m; const g = floorAt(x, z), f = w?.floor != null ? (w.floor - o.y) / m : g, y = f > g + 1 ? g : f /* (swimming: the bed below) */, up = w ? (camera.position.y - o.y) / m - y - 1.6 : 0; return { x, z, yaw: w?.me.yaw || 0, pitch: w?.me.pitch || 0, y, eye: 1.6, over: up > 1.5 ? up : 0 }; };
    const room = {
      dim: true, open: true, camera, canvas: renderer.domElement, using: { seatFor: () => null, stop() {} }, state: me, get me() { return me(); },
      ship: { group: place, open: true, blocks: [], floorAt, get bodies() { return shapes(); } },
      setTool(t) { tool = t ? { room, t } : null; grip = drag = null; renderer.domElement.style.cursor = s.walk ? 'grab' : ''; },
      cast(x, y) { camera.updateMatrixWorld(); ray.setFromCamera(at.set(x, y), camera); ray.ray.origin.sub(o).divideScalar(m); return ray; },
      project: (v) => v.multiplyScalar(m).add(o).project(camera),
      shadows(own) { soon(); if (!own) room.surfaces?.fresh(); }, stirred: soon,
    };
    const decor = room.decor = createDecor({ room, theme: THEME, look: OUTDOORS, scope: 'world' }); room.surfaces = createSurfaces({ room, look: OUTDOORS, within: decor.root, nameOf: (id) => { const it = decor.item(id); return it && nameOf(it); } });
    const show = () => { const d = outdoorDesign(skin); decor.set(real(items), d); room.surfaces.set(d); room.surfaces.fresh(); soon(); }, spots = () => items.map((it) => land1(it.p[0], it.p[2]).toFixed(2)).join();
    const P = {
      key, pin, decor, room, kept, floorAt, get m() { return m; }, get o() { return o; }, get items() { return items; }, get skin() { return skin; }, get count() { return items.length; },
      real: () => real(items),
      // other pieces than before: as they are kept, or (live) as the tools have them
      put(list, paint, live) { items = live ? kept(list) : list; skin = paint; if (!live) { seated = ''; P.seat(); } else { const d = outdoorDesign(skin); decor.set(list, d); room.surfaces.set(d); room.surfaces.fresh(); soon(); } },
      // onto the ground as it is now (it is drawn finer as one comes closer, and can be shaped)
      seat() { settle(); const now = `${m}|${o.y.toFixed(6)}|${spots()}`; if (now === seated) return; seated = now; show(); },
      shrink() { place.matrix.makeScale(m, m, m).setPosition(o); place.updateMatrixWorld(true); }, grow() { place.matrix.identity(); place.updateMatrixWorld(true); },
      frame(dt, still) { decor.update(dt, still); if (tool?.room === room && around) { const q = me(); if (Math.hypot(q.x - around.x, q.z - around.z) > 9) decor.afresh(); } },
      off: (x, z) => Math.hypot(x - o.x, z - o.z) / m,
      dispose() { if (tool?.room === room) tool = null; room.surfaces.dispose(); decor.dispose(); scene.remove(place); soon(); },
    };
    P.seat(); return P;
  };

  // drawn small, where they stand; the rest of the time in metres
  const was = [scene.onBeforeRender, scene.onAfterRender]; scene.onBeforeRender = (...a) => { patches.forEach((p) => p.shrink()); was[0]?.(...a); }; scene.onAfterRender = (...a) => { patches.forEach((p) => p.grow()); was[1]?.(...a); };

  let pins = new Map(); // key → { x, y, items, skin, look }
  const drop = (key) => { patches.get(key)?.dispose(); patches.delete(key); }, wake = (key) => { if (!patches.has(key)) patches.set(key, makePatch(key, pins.get(key))); return patches.get(key); };
  // the ones close enough to be seen, the nearest first, until there would be too many things
  const choose = () => {
    if (!s.built) return; const w = s.walk, t = w ? w.me : s.controls.target, m = near().metre, up = w ? 0 : camera.position.distanceTo(t) / m, want = new Set(heldKey ? [heldKey] : []); let n = 0;
    if (up < 420) { const list = [...pins].map(([key, p]) => { const q = s.built.onMap(p.x, p.y); return [key, Math.hypot(q.x - t.x, q.z - t.z) / m, p.items.length]; }).filter(([, d]) => d < (patches.size ? SEEN + 20 : SEEN) + up * 0.5).sort((a, b) => a[1] - b[1]); for (const [key, , k] of list) { if (want.size && n + k > CROWD) break; want.add(key); n += k; } }
    for (const key of [...patches.keys()]) if (!want.has(key)) drop(key); for (const key of want) if (!patches.has(key)) { wake(key); return; } // (one at a time, so walking stays smooth)
  };
  const spot = (e) => { const r = renderer.domElement.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }; }, cast = (e) => { const q = spot(e); return [tool.room.cast(q.x, q.y), q]; };
  const inPatch = (x, z, f) => { for (const p of patches.values()) if (p.off(x, z) < FAR + 30) f(p, (x - p.o.x) / p.m, (z - p.o.z) / p.m); };
  const api = {
    get patches() { return patches; }, get busy() { return !!tool; },
    // list: [{ x, y, look }] of the pins of this map. The one being decorated is left alone.
    set(list) {
      const next = new Map(); for (const p of list) { const key = `${p.x}|${p.y}`, had = pins.get(key); next.set(key, had && (had.look === p.look || key === heldKey) ? had : { x: p.x, y: p.y, look: p.look, ...openPatch(p.look) }); }
      if (heldKey && !next.has(heldKey)) next.set(heldKey, pins.get(heldKey)); const old = pins; pins = next; for (const key of [...patches.keys()]) { const p = pins.get(key); if (!p) drop(key); else if (p !== old.get(key)) patches.get(key).put(p.items, p.skin); } pickAt = 0;
    },
    // the patch one stands in, or a new one here → it, kept from now on until let go
    hold(room1) { const w = s.walk.me, m = near().metre; let best = null; pins.forEach((p, key) => { const q = s.built.onMap(p.x, p.y), d = Math.hypot(q.x - w.x, q.z - w.z) / m; if (d < REACH && p.items.length < room1 && (!best || d < best[1])) best = [key, d]; }); let key = best?.[0]; if (!key) { const [x, y] = s.built.fromTable(w.x, w.z).map((v) => Math.round(v * 1e6) / 1e6); key = `${x}|${y}`; pins.set(key, { x, y, look: '', items: [], skin: {} }); } heldKey = key; return wake(key); },
    letGo(look) { const p = patches.get(heldKey), pin = pins.get(heldKey); if (p && pin) { Object.assign(pin, { items: p.items, skin: p.skin, look: look ?? pin.look }); if (!p.items.length) { pins.delete(heldKey); drop(heldKey); } } heldKey = null; },
    frame(dt, now, still) {
      if (!s.built) return; if (land !== s.built) { land = s.built; patches.forEach((p) => p.key !== heldKey && p.seat()); } if (now - pickAt > 500) { pickAt = now; choose(); }
      if (now - seatAt > 700 || Math.abs(near().flat - flat) > flat * 0.01) { seatAt = now; flat = near().flat; patches.forEach((p) => { if (p.key !== heldKey || !tool) p.seat(); }); } patches.forEach((p) => p.frame(dt, still));
    },
    // ── walking about among them ──
    pushed(x, z, up = 0) {
      let out = null; if (up > 1.5) return null; inPatch(x, z, (p, a, b) => { let [u, v] = [a, b]; for (const q of p.room.ship.decorBlocks || []) { const dx = u - q.x, dz = v - q.z; if (q.w === undefined) { const d = Math.hypot(dx, dz), R = q.r + 0.12; if (d < R && d > 1e-6) { u = q.x + (dx / d) * R; v = q.z + (dz / d) * R; } continue; } const c = Math.cos(q.a), n = Math.sin(q.a), W = q.w + 0.12, D = q.d + 0.12; let f = dx * c - dz * n, g = dx * n + dz * c; if (Math.abs(f) >= W || Math.abs(g) >= D) continue; if (W - Math.abs(f) < D - Math.abs(g)) f = Math.sign(f || 1) * W; else g = Math.sign(g || 1) * D; u = q.x + f * c + g * n; v = q.z - f * n + g * c; } if (u !== a || v !== b) { out = { x: p.o.x + u * p.m, z: p.o.z + v * p.m }; } }); return out;
    },
    standAt(x, z) { let y = null; inPatch(x, z, (p, a, b) => { const h = p.decor.raised(a, b); if (h !== null) y = Math.max(y ?? -9, (h * p.m + p.o.y) / near().flat); }); return y; },
    // ── decorating ── these take the pointer while it is on a piece → was it meant for them?
    down(e) { if (!tool || e.button) return false; const [rc, q] = cast(e); if (tool.t.down(rc, q)) { grip = e.pointerId; try { renderer.domElement.setPointerCapture(grip); } catch { /* already gone */ } renderer.domElement.style.cursor = 'grabbing'; return true; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; return false; },
    move(e) { if (!tool) return false; if (grip !== null) { if (grip === e.pointerId) { const [rc, q] = cast(e); tool.t.move(rc, q); s.wake(); } return true; } if (drag?.id === e.pointerId) { drag.far += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return false; } if (e.pointerType !== 'touch') { renderer.domElement.style.cursor = tool.t.over(cast(e)[0]) || 'grab'; s.wake(); } return false; },
    up(e) { if (!tool) return false; if (grip !== null) { if (grip === e.pointerId) { grip = null; tool.t.up?.(); renderer.domElement.style.cursor = 'grab'; s.wake(); } return true; } const d = drag; drag = null; s.walk?.drop(); if (d && d.far < 7 && e.type !== 'pointercancel') { tool.t.click(cast(e)[0]); s.wake(); } return true; },
    // the wheel turns what you hold, or the chosen piece under the pointer
    wheel(e, by) { if (!tool?.t.turn || !(grip !== null || tool.t.turns?.(cast(e)[0]))) return false; const n = by(e); if (n) { tool.t.turn(n); s.wake(); } return true; },
    key(e) { if (!tool?.t.key?.(e)) return false; s.wake(); return true; },
    dispose() { scene.onBeforeRender = was[0]; scene.onAfterRender = was[1]; for (const key of [...patches.keys()]) drop(key); tool = null; },
  };
  return api;
}
