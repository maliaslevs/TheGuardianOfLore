import * as THREE from 'three';
import { byDetail } from '@/lib/detailSetting';
import { slimBeast } from './spec';
import { ASIDE, TIPS, lightOf } from './light';

// Made creatures by the herd, on the 3D map: each kind has one light body (see light.js) that all of it share, so a hundred cost
// little more than one. What each of them does is told to it from outside, just like those of livingBeast and livingCreature.
//   group: where to draw · near: the map seen close up: { metre, flat } · all lengths are metres on the map
//   → { one(spec, { long, seed }) → a promise of a creature with the workings of a living one, begin(), put(creature, { x, y, z, yaw, lean }, far), end(), keep(specs), dispose() }
const { min, max, sin, cos, sqrt, round, PI } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), soft = (k) => k * k * (3 - 2 * k), ease = (now, to, by) => { const v = now + (to - now) * min(1, by); return v < 0.002 ? 0 : v > 0.998 ? 1 : v; };
const keyOf = (spec) => JSON.stringify(slimBeast(spec)), rowOf = (move, at) => move[0] + at * move[1], swayOf = (t, last) => (1 - cos(t * (PI / last))) / 2;

/** One of a herd: it knows how it is held, and which rows of its kind's movements that is */
function memberOf(b, { long = 0, seed = 0 }) {
  const { kin } = b, k = long ? long / kin.long : 1, S = kin.size * k, pace = sqrt(S), { acts } = kin, big = 0.94 + ((seed * 0.37) % 1) * 0.12;
  let t = 1 + (seed % 50) * 1.7, u = (seed * 0.61) % 1, speed = 0, fly = 0, low = 0, down = 0, settled = 0, since = 0; const gaze = [0, 0, 0, 0], eyes = [0, 0, 0]; // (eyes: how far to its left it looks, how far down, and how much)
  const usual = (act) => ({ walk: 0.95, run: 2.4, fly: 4.4 })[act] * pace || 0;
  const one = {
    body: b, k: k * big, shade: 0.88 + ((seed * 0.73) % 1) * 0.2, bank: 0, S, object: new THREE.Group(), J: {}, acts, usual, long: kin.long * k, hues: [], heavy: kin.levels[1]?.heavy || 0, light: true, size: new THREE.Vector3(kin.wide * k, kin.tall * k, kin.long * k), up: () => fly, dye() {}, tune() {}, grow() {},
    // → how far it has gone. It gets up, or raises its head, before it goes anywhere
    step(dt, { act = 'stand', speed: to = usual(act), turn = 0, look = null } = {}) {
      const air = act === 'fly', goes = air || act === 'walk' || act === 'run', busy = low > 0 || down > 0, eats = act === 'graze', rests = act === 'rest'; t += dt;
      const aim = goes && !air && !busy ? to : 0; speed += (aim - speed) * min(1, dt * 6); if (!aim && speed < 0.02 * S) speed = 0; fly = ease(fly, air && !busy ? 1 : 0, dt * 2.5);
      settled = ease(settled, (eats && low === 1) || (rests && down === 1) ? 1 : 0, dt * 2.5); since = settled ? since + dt : 0; if (settled < 0.05 || eats || rests) { const slow = speed < 0.12 * S; low = eats && slow && !down ? ease(low, 1, dt * 2.2) : max(0, low - dt * (goes ? 2.4 : 1.5)); down = rests && slow && !low ? ease(down, 1, dt * 1.6) : max(0, down - dt * (goes ? 1.6 : 0.9)); }
      if (look) { const by = eyes[2] ? min(1, dt * 3) : 1; eyes[0] += (look[0] - eyes[0]) * by; eyes[1] += (look[1] - eyes[1]) * by; } eyes[2] = ease(eyes[2], look && !low && !down && !air ? 1 : 0, dt * 2.6);
      const gone = (air ? (busy ? 0 : to) : speed) * dt; u = (u + (speed * dt) / (kin.round * k)) % 1; one.bank += ((air ? clamp(-turn * 0.4, -0.45, 0.45) : 0) - one.bank) * min(1, dt * 2); return gone;
    },
    // where it looks, while it stands: two rows, how much of the second, and how much it looks there
    gaze() {
      const much = eyes[2] * (1 - clamp(speed / (0.32 * S), 0, 1)) * (1 - fly); if (much < 0.004) { gaze[3] = 0; return gaze; } const [from, n] = kin.moves.gaze, side = (clamp(eyes[0] / ASIDE, -1, 1) + 1) * 0.5 * (n - 1), last = TIPS.length - 1, tip = clamp((eyes[1] - TIPS[0]) / (TIPS[last] - TIPS[0]), 0, 1) * last, i = min(last - 1, Math.floor(tip));
      gaze[0] = from + i * n + side; gaze[1] = gaze[0] + n; gaze[2] = tip - i; gaze[3] = soft(much) * 0.94; return gaze;
    },
    // the two rows it is between, and how much of the second
    pose() {
      const { idle, walk, fly: wing, eat, nibble, lie, lies } = kin.moves, stand = rowOf([idle[0], idle[1] - 1], swayOf(t, kin.last)), goes = clamp(speed / (0.32 * S), 0, 1);
      if (fly) return [fly < 1 && goes > 0.5 ? rowOf(walk, u) : stand, rowOf(wing, (t * 0.95 * clamp(1.5 / sqrt(S), 0.55, 2)) % 1), soft(fly)];
      if (low && eat) return settled ? [eat[0] + eat[1] - 1, rowOf(nibble, (since / 4) % 1), soft(settled)] : [stand, rowOf([eat[0], eat[1] - 1], low), soft(min(1, low * 3))];
      if (down && lie) return settled ? [lie[0] + lie[1] - 1, rowOf([lies[0], lies[1] - 1], swayOf(since, 8)), soft(settled)] : [stand, rowOf([lie[0], lie[1] - 1], down), soft(min(1, down * 3))];
      return [stand, rowOf(walk, u), soft(goes)];
    },
    still() { speed = fly = low = down = settled = eyes[2] = 0; }, free() { one.object.removeFromParent(); },
  }; return one;
}

export function createHerds({ group, near, most }) {
  const layer = new THREE.Group(), bodies = new Map(); layer.name = 'herds'; layer.visible = false; group.add(layer); let gone = false, list = [], count = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s3 = new THREE.Vector3(), hue = new THREE.Color();
  const sets = (kin) => {
    const gait = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const set = (geometry, material) => { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geometry.attributes)) g.setAttribute(n, a); g.setIndex(geometry.index); geometry.groups.forEach((o) => g.addGroup(o.start, o.count, o.materialIndex)); const a = gait(), z = gait(); g.setAttribute('gait', a); g.setAttribute('gaze', z); const mesh = new THREE.InstancedMesh(g, material, most); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; layer.add(mesh); return { mesh, gait: a, gaze: z, fur: [] }; };
    return kin.levels.map((l, i) => { const own = set(l.geometry, l.materials); if (!i && l.skin) own.fur = kin.shells.map((m) => { const f = set(l.geometry, m).mesh; f.geometry.clearGroups(); f.geometry.setDrawRange(l.skin[0], l.skin[1]); f.instanceMatrix = own.mesh.instanceMatrix; f.instanceColor = own.mesh.instanceColor; f.geometry.setAttribute('gait', own.gait); f.geometry.setAttribute('gaze', own.gaze); return f; }); return own; });
  };
  const bare = (g) => { for (const n of Object.keys(g.attributes)) g.deleteAttribute(n); g.setIndex(null); g.dispose(); }; // (its numbers belong to the kind, which gives them back itself)
  const drop = (key) => { const b = bodies.get(key); if (!b) return; bodies.delete(key); for (const s of b.sets || []) for (const m of [s.mesh, ...s.fur]) { layer.remove(m); m.dispose(); bare(m.geometry); } b.on.letGo(); };
  const bodyFor = (spec) => { const key = keyOf(spec); let b = bodies.get(key); if (b) return b.ready; const on = lightOf(spec); b = { on, kin: null, sets: null }; bodies.set(key, b); b.ready = on.is.then((kin) => { if (gone || bodies.get(key) !== b) throw new Error('no longer wanted'); b.kin = kin; b.sets = sets(kin); return b; }); b.ready.catch(() => { if (bodies.get(key) === b) drop(key); }); return b.ready; };
  const add = (own, c, at, x, z) => { const i = own.mesh.count++, pose = c.pose(); e.set(-at.lean, at.yaw, c.bank); m4.compose(p.set(at.x - x, at.y, at.z - z), q.setFromEuler(e), s3.setScalar(c.k)).toArray(own.mesh.instanceMatrix.array, i * 16); hue.setScalar(c.shade).toArray(own.mesh.instanceColor.array, i * 3); own.gait.setXYZW(i, pose[0], pose[1], pose[2], 0); own.gaze.setXYZW(i, ...c.gaze()); };
  return {
    layer, bodies, get count() { return count; },
    one: (spec, how = {}) => bodyFor(spec).then((b) => memberOf(b, how)),
    // only the bodies of these are still wanted
    keep(specs) { const l = new Set(specs.map(keyOf)); for (const key of [...bodies.keys()]) if (!l.has(key)) drop(key); },
    begin() { list = []; }, put(c, at, far) { list.push([far, c, at]); },
    end() {
      for (const b of bodies.values()) for (const s of b.sets || []) s.mesh.count = 0; count = min(most, list.length); layer.visible = count > 0; if (!count) return; list.sort((a, b) => a[0] - b[0]); list.length = count;
      const M = near.metre, x = round(list[0][2].x / 200) * 200, z = round(list[0][2].z / 200) * 200; layer.position.set(x * M, 0, z * M); layer.scale.set(M, M / near.flat, M); let first = byDetail(4, 8, 14);
      for (const [far, c, at] of list) { const { levels } = c.body.kin; let n = levels.findIndex((l) => far < l.far * max(0.6, c.S)); if (n < 0) n = levels.length - 1; if (!n && first-- <= 0) n = 1; add(c.body.sets[n], c, at, x, z); }
      for (const b of bodies.values()) { if (!b.sets) continue; b.kin.uPer.value = 1 / M; for (const s of b.sets) { const on = s.mesh.count > 0; s.mesh.visible = on; for (const f of s.fur) { f.count = s.mesh.count; f.visible = on; } if (on) s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = s.gait.needsUpdate = s.gaze.needsUpdate = true; } }
    },
    dispose() { gone = true; [...bodies.keys()].forEach(drop); layer.removeFromParent(); },
  };
}
