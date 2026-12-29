import * as THREE from 'three';
import { creatureOf } from './creatures';
import { huesOf, loadLife, shapeOf } from './life';
import { creatureOf as settingFor, livingCreature } from '@/lib/creature/living';
import { bodyOf } from './looks';
import { swimming } from './motion';

// One species by itself, to look at: swimming (or walking) where it is.
//   look: { look: a built-in creature's id or 'asset:<id>' of an upload, paint, turn, move, alive: it moves by its joints, long: metres, metre: how long it really is where it is drawn in another size } · assets: the uploads there are
//   → { object, focus: the room it takes up, from: which way to look at it, hues: [{ key, hex, part }], heavy: its triangles, turn, tick(dt), free() }
const FROM = { ray: [0.7, 1.05, 0.75], crab: [0.35, 0.75, 1], hermit: [0.8, 0.4, 0.8], octopus: [0.5, 0.55, 1], snail: [1, 0.3, 0.35], lobster: [0.8, 0.8, 0.5], squid: [1, 0.35, 0.35], turtle: [0.75, 0.85, 0.8], whale: [1, 0.42, 0.55], serpent: [1, 0.3, 0.6], jelly: [0.6, 0.12, 1], seahorse: [1, 0.05, 0.35], star: [0.35, 1, 0.6] };
// one with joints of its own: tick(dt, what it does) → how far it has gone
async function living(asset, { paint, long, metre }) {
  const it = await livingCreature(asset, { set: settingFor(asset), long, metre, paint }), lift = it.size.length() * 0.2, focus = it.box.clone(); return { object: it.object, focus, from: new THREE.Vector3(1, 0.22, 0.5), hues: it.hues, heavy: it.heavy, turn: null, way: 'alive', long, acts: it.acts, still: it.still, tick(dt, act) { const gone = it.step(dt, { act }); it.object.position.y = it.up() * lift; return gone; }, free: it.free };
}
// one from the creature maker (see lib/beasts/) · draft: quickly, while it is still being changed · scale: how large the one before it was drawn
async function beastly({ beast, draft, scale, wanted }) {
  const [{ makeBeast }, { heldAs, mannersOf }] = await Promise.all([import('@/lib/beasts/workshop'), import('@/lib/beasts/living')]), b = await makeBeast(beast, { ...(draft ? { fine: 0.5, shells: 3 } : {}), wanted }); if (!b) return null;
  const n = b.spec.size, focus = b.box.clone(); focus.min.multiplyScalar(n); focus.max.multiplyScalar(n); if (b.rider) { b.object.updateMatrixWorld(true); focus.union(new THREE.Box3().setFromObject(b.rider.group)); }
  const real = focus.getSize(new THREE.Vector3()), k = scale || 1 / Math.max(real.x, real.y, real.z); focus.min.multiplyScalar(k); focus.max.multiplyScalar(k); b.object.scale.setScalar(k); let t = 1, speed = 0, fly = 0, low = 0, down = 0; const held = mannersOf(b, b.object, n * k); b.move(t);
  const { acts } = held, still = () => { b.object.position.y = 0; b.move(1); };
  return { object: b.object, focus, from: new THREE.Vector3(0.9, 0.24, 0.8), hues: [], heavy: b.heavy, turn: null, way: 'alive', scale: k, real: { tall: real.y, long: real.z, at: n }, draft: !!draft, acts, still, free: b.free, tick(dt, act) {
    const ease = (now, to, by) => now + (to - now) * Math.min(1, dt * by); t += dt; speed = ease(speed, act === 'walk' ? 0.7 : act === 'run' ? 1.5 : act === 'fly' ? 0.02 : 0, 3); fly = ease(fly, act === 'fly' ? 1 : 0, 2); if (fly < 0.002) fly = 0; if (speed < 0.002) speed = 0; low = ease(low, act === 'graze' ? 1 : 0, 2.2); down = ease(down, act === 'rest' ? 1 : 0, 1.6); b.move(t, { speed: speed * n, dt, fly, ...heldAs(held, t, low, down) }); b.object.position.y = fly * (0.16 + 0.02 * Math.sin(t * 6)); return speed * n * k * dt + fly * dt * 0.6; } };
}
export async function showOne({ look, beast = null, draft = false, scale = 0, wanted, paint = null, turn = null, move = '', alive = false, long = 0, metre = 0 }, assets = []) {
  if (look === 'beast') return beastly({ beast, draft, scale, wanted });
  const own = String(look).startsWith('asset:'), kind = own ? null : creatureOf(look); let geometry, materials, hues, heavy, way = move, now = null; const made = [];
  if (own) {
    const asset = assets.find((a) => a.id === look.slice(6)); if (!asset) throw new Error('This 3D model is no longer in your library'); if (alive) { const it = await living(asset, { paint, long: long || 1, metre: metre || long || 1 }).catch((err) => { console.warn('It could not be brought to life', err); return null; }); if (it) return it; } way = move || 'fish'; const b = await bodyOf(asset, { turn, paint, move: way });
    geometry = b.geometry.clone(); materials = b.materials.map((m) => { const q = m.clone(); q.map = m.map; made.push(q); return way === 'still' ? q : swimming(q, way); }); hues = b.hues; heavy = b.heavy; now = b.turn;
  } else {
    if (!kind) throw new Error('There is no such creature'); await loadLife(); way = kind.move; geometry = shapeOf(look, true, paint).clone(); const m = swimming(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.02, side: THREE.DoubleSide }), way); made.push(m); materials = [m]; hues = huesOf(look).map((h) => ({ ...h, key: h.hex })); heavy = Math.round((geometry.index?.count || geometry.attributes.position.count) / 3);
  }
  const L = long || kind?.long || 1, thick = kind?.thick || 1, beat = new THREE.InstancedBufferAttribute(new Float32Array([0.9, 0.7, 0, 0.5]), 4); geometry.setAttribute('beat', beat); if (!geometry.boundingBox) geometry.computeBoundingBox();
  const object = new THREE.InstancedMesh(geometry, materials.length === 1 ? materials[0] : materials, 1), size = new THREE.Vector3(L * thick, L * thick, L); object.setMatrixAt(0, new THREE.Matrix4().makeScale(size.x, size.y, size.z)); object.frustumCulled = false;
  const box = geometry.boundingBox, focus = new THREE.Box3(box.min.clone().multiply(size), box.max.clone().multiply(size)); // (a flapping wing or waving arm goes a little further)
  return { object, focus, from: new THREE.Vector3(...(FROM[way] || [1, 0.16, 0.42])), hues, heavy, turn: now, way, long: L, tick(dt) { beat.setX(0, (beat.getX(0) + dt * Math.min(9, 5 / Math.sqrt(Math.max(0.2, L)))) % 6283); beat.needsUpdate = true; }, free() { geometry.dispose(); made.forEach((m) => m.dispose()); object.dispose(); } };
}
