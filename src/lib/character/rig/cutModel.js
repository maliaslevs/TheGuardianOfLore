import * as THREE from 'three';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BONE, BONES, baseOf, sideOf, restJoints } from './skeleton';
import { autoBones } from './autoBones';
import { modelRig, readBones } from './modelRig';
import { DEFAULT_APPEARANCE } from '../catalog';
import { STAND, poseOf } from './pose';

// Body parts out of a whole model, so that a creature can have the arms of one and the legs of another.
// The model stands up straight as our own figure does at rest, and is taken apart at its joints: each part goes with
// the bone that moves it, reaches a little over the seam, and is closed by a ball in the joint so that bending leaves no hole.
// Nothing is changed in the file itself.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { abs, max, min, hypot } = Math, TALL = 1.75, SHARE = 0.28, OVER = 0.018;
const NEXT = { upperArm: 'lowerArm', lowerArm: 'hand', upperLeg: 'lowerLeg', lowerLeg: 'foot' }, TRUNK = ['pelvis', 'stomach', 'chest'], TRUNK_LEN = TRUNK.reduce((n, id) => n + BONE[id].len, 0);
const part = (l, q) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[min(s.length - 1, Math.floor(s.length * q))] : 0; };

// → { boneId: Object3D measured from its joint, at the reference size } or null when it isn't a body we can read
//   each piece's userData.holds: where what hangs from it goes, { boneId: [x, y, z] }
export function cutModel(scene, asset = {}) {
  const holder = new THREE.Group(); holder.add(cloneRig(scene)); holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder), size = box.getSize(V()); if (!(size.y > 0)) return null;
  const s0 = TALL / size.y, mid = box.getCenter(V()); holder.scale.setScalar(s0); holder.position.set(-mid.x * s0, -box.min.y * s0, -mid.z * s0); holder.updateMatrixWorld(true);
  let given = null; if (!readBones(holder).any) { given = autoBones(holder, asset, 'cut'); if (!given?.joints.split) return null; } // (its legs are one with a robe, or it is a single part)
  const rig = modelRig(holder, { hands: false, ...(given && { arms: given.arms ? 'free' : 'close' }) }); if (!rig) return null;
  rig.set({ ...poseOf(DEFAULT_APPEARANCE), joints: {}, stand: STAND }); const k = 1 / rig.dims.H;

  // which part each bone of the model moves
  const known = new Map(); for (const { id } of BONES) if (id !== 'neck' || rig.joints.neck !== rig.joints.head) known.set(rig.joints[id], TRUNK.includes(id) ? 'trunk' : id); const ids = ['trunk', ...BONES.map((b) => b.id).filter((id) => !TRUNK.includes(id))], no = Object.fromEntries(ids.map((id, i) => [id, i]));
  const partOf = (o) => { for (let p = o; p; p = p.parent) if (known.has(p)) return no[known.get(p)]; return 0; };
  const at = Object.fromEntries(BONES.map(({ id }) => [id, rig.at(id)])), low = at.pelvis.y, high = max(low + 0.1, at.neck.y), rise = high - low, cut1 = low + (rise * BONE.pelvis.len) / TRUNK_LEN, cut2 = cut1 + (rise * BONE.stomach.len) / TRUNK_LEN;
  const along = (y) => { const t = min(1, max(0, (y - low) / rise)); return at.pelvis.clone().lerp(at.neck, t).setY(y); }; at.stomach = along(cut1); at.chest = along(cut2);
  const range = { pelvis: [-Infinity, cut1], stomach: [cut1, cut2], chest: [cut2, Infinity] };

  // how much each part is stretched to the reference body: along its bone to our length, across as the whole model
  const scale = {}; for (const { id } of BONES) {
    const base = baseOf(id), side = sideOf(id), to = NEXT[base] && at[`${NEXT[base]}_${side}`]; let y = k; const fair = (v) => min(2.2 * k, max(0.45 * k, v));
    if (TRUNK.includes(id)) y = fair(TRUNK_LEN / rise); else if (to) y = fair(BONE[id].len / max(0.02, at[id].distanceTo(to))); else if (id === 'neck' && known.has(rig.joints.neck)) y = fair((BONE.neck.len * 0.85) / max(0.01, at.head.y - at.neck.y)); else if (base === 'foot') y = min(k * 1.3, max(k * 0.5, BONE[id].depth / max(0.02, at[id].y)));
    scale[id] = V(k, y, k);
  }

  const pieces = {}, sides = new Map(), skip = (id) => given && !given.arms && BONE[id].limb === 'arm', p = V(), n = V(), q = V();
  const matOf = (m) => { if (!sides.has(m)) { const c = m.clone(); c.side = THREE.DoubleSide; sides.set(m, c); } return sides.get(m); };
  rig.group.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const meshes = []; rig.group.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.position) meshes.push(o); });
  for (const m of meshes) {
    const g = m.geometry, count = g.attributes.position.count, P = new Float32Array(count * 3), N = new Float32Array(count * 3), W = new Float32Array(count * ids.length), { skinIndex, skinWeight, normal } = g.attributes; if (!normal) g.computeVertexNormals(); const nrm = g.attributes.normal;
    const own = m.isSkinnedMesh ? m.skeleton.bones.map(partOf) : null, fixed = own ? 0 : partOf(m);
    for (let i = 0; i < count; i++) {
      m.getVertexPosition(i, p); q.fromBufferAttribute(g.attributes.position, i); n.fromBufferAttribute(nrm, i);
      if (own) { const e = 0.001 / max(1e-9, s0); q.addScaledVector(n, e); m.applyBoneTransform(i, q); n.copy(q.applyMatrix4(m.matrixWorld)); p.applyMatrix4(m.matrixWorld); n.sub(p).normalize(); let sum = 0; for (let j = 0; j < 4; j++) { const w = skinWeight.getComponent(i, j); if (w > 0) { W[i * ids.length + own[skinIndex.getComponent(i, j)]] += w; sum += w; } } if (!sum) W[i * ids.length] = 1; }
      else { p.applyMatrix4(m.matrixWorld); n.transformDirection(m.matrixWorld); W[i * ids.length + fixed] = 1; }
      p.toArray(P, i * 3); n.toArray(N, i * 3);
    }
    const ix = g.index, tris = (ix ? ix.count : count) / 3, mats = [].concat(m.material), groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: tris * 3, materialIndex: 0 }];
    for (const gr of groups) {
      const into = {}, end = min(tris * 3, gr.start + gr.count);
      for (let t = gr.start; t + 2 < end; t += 3) {
        const c = [0, 1, 2].map((j) => (ix ? ix.getX(t + j) : t + j)); let best = 0, most = -1; const take = [];
        for (let j = 0; j < ids.length; j++) { const w = max(...c.map((v) => W[v * ids.length + j])), all = c.reduce((sum, v) => sum + W[v * ids.length + j], 0); if (all > most) { most = all; best = j; } if (w >= SHARE) take.push(j); } if (!take.includes(best)) take.push(best);
        for (const j of take) {
          if (j) { (into[ids[j]] ||= []).push(...c); continue; }
          const ys = c.map((v) => P[v * 3 + 1]), lo = min(...ys), hi = max(...ys); for (const id of TRUNK) if (hi >= range[id][0] - OVER && lo <= range[id][1] + OVER) (into[id] ||= []).push(...c);
        }
      }
      for (const [id, list] of Object.entries(into)) {
        if (skip(id)) continue; const map = new Map(), src = []; const index = list.map((v) => { if (!map.has(v)) { map.set(v, src.length); src.push(v); } return map.get(v); });
        const out = new THREE.BufferGeometry(), pos = new Float32Array(src.length * 3), nor = new Float32Array(src.length * 3), s = scale[id], o = at[id];
        src.forEach((v, i) => { pos[i * 3] = (P[v * 3] - o.x) * s.x; pos[i * 3 + 1] = (P[v * 3 + 1] - o.y) * s.y; pos[i * 3 + 2] = (P[v * 3 + 2] - o.z) * s.z; n.set(N[v * 3] / s.x, N[v * 3 + 1] / s.y, N[v * 3 + 2] / s.z).normalize().toArray(nor, i * 3); });
        out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(index);
        for (const key of ['uv', 'uv1', 'color']) { const a = g.attributes[key]; if (!a) continue; const l = new Float32Array(src.length * a.itemSize); src.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) l[i * a.itemSize + j] = a.getComponent(v, j); }); out.setAttribute(key, new THREE.BufferAttribute(l, a.itemSize)); }
        const mesh = new THREE.Mesh(out, matOf(mats[gr.materialIndex || 0] || mats[0])); mesh.name = m.name; (pieces[id] ||= new THREE.Group()).add(mesh);
      }
    }
  }
  for (const [id, g] of Object.entries(pieces)) {
    const cap = !['pelvis', 'neck', 'head'].includes(id) && capFor(g); if (cap) g.add(cap); const holds = {};
    for (const b of BONES) if (b.parent === id) { const v = at[b.id].clone().sub(at[id]).multiply(scale[id]); holds[b.id] = v.toArray(); } g.userData = { holds };
  }
  return Object.keys(pieces).length > 4 ? pieces : null;
}

// a ball in the joint, as thick as the part is there and in the colour it has there
function capFor(g) {
  const near = []; g.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (abs(a.getY(i)) < 0.03) near.push([a.getX(i), a.getZ(i), m, i, a.getY(i)]); }); if (near.length < 8) return null;
  const x = (part(near.map((v) => v[0]), 0.1) + part(near.map((v) => v[0]), 0.9)) / 2, z = (part(near.map((v) => v[1]), 0.1) + part(near.map((v) => v[1]), 0.9)) / 2, rx = part(near.map((v) => abs(v[0] - x)), 0.75) * 0.9, rz = part(near.map((v) => abs(v[1] - z)), 0.75) * 0.9; if (!(rx > 0.004 && rz > 0.004)) return null;
  const [, , m, i] = near.reduce((a, b) => (abs(hypot(b[0] - x, b[1] - z) - max(rx, rz)) + abs(b[4]) < abs(hypot(a[0] - x, a[1] - z) - max(rx, rz)) + abs(a[4]) ? b : a)), ball = new THREE.SphereGeometry(1, 14, 10);
  ball.scale(rx, min(rx, rz), rz); ball.translate(x, 0, z); for (const key of ['uv', 'uv1', 'color']) { const a = m.geometry.attributes[key]; if (!a) { ball.deleteAttribute(key); continue; } const n = ball.attributes.position.count, l = new Float32Array(n * a.itemSize); for (let v = 0; v < n; v++) for (let j = 0; j < a.itemSize; j++) l[v * a.itemSize + j] = a.getComponent(i, j); ball.setAttribute(key, new THREE.BufferAttribute(l, a.itemSize)); }
  const mesh = new THREE.Mesh(ball, m.material); mesh.name = 'joint'; return mesh;
}

// A file that is one part by itself: left where it is when it was made on the reference body, and otherwise turned
// and sized to sit there. → Object3D measured from the joint
export function settlePart(scene, id) {
  const bone = BONE[id], rest = restJoints()[id], dir = bone.axis === 'z+' ? V(0, 0, 1) : V(0, bone.axis === 'y-' ? -1 : 1, 0), long = bone.axis === 'z+' ? 'z' : 'y'; scene.updateMatrixWorld(true);
  const wrap = new THREE.Group(), inner = new THREE.Group(), turn = new THREE.Group(); wrap.add(inner); inner.add(turn); turn.add(scene.clone(true)); const boxOf = () => { wrap.updateMatrixWorld(true); return new THREE.Box3().setFromObject(turn); };
  let box = boxOf(); const size = box.getSize(V()), mid = box.getCenter(V()), want = V(...rest).addScaledVector(dir, bone.len / 2); if (size.length() < 1e-9) return wrap;
  const across = V(...rest).setX(-rest[0]).addScaledVector(dir, bone.len / 2), placed = (o) => mid.distanceTo(o) < 0.13 && size[long] > bone.len * 0.5 && size[long] < bone.len * 1.9;
  if (placed(want)) { inner.position.set(-rest[0], -rest[1], -rest[2]); return wrap; }
  if (placed(across)) { inner.position.set(-rest[0], -rest[1], -rest[2]); turn.scale.x = -1; return wrap; } // (made for the other side)
  // limbs lie along their longest side; a head, a neck or a part of the trunk stands as it was made
  if (bone.limb === 'arm' || bone.limb === 'leg') { const most = ['x', 'y', 'z'].reduce((a, b) => (size[b] > size[a] * 1.15 ? b : a), long); if (most !== long) { if (most === 'x') turn.rotation[long === 'y' ? 'z' : 'y'] = Math.PI / 2; else turn.rotation.x = Math.PI / 2; box = boxOf(); box.getSize(size); } }
  const s = bone.len / max(1e-9, id === 'chest' || id === 'pelvis' || id === 'stomach' ? max(size.y, (size.x / bone.width) * bone.len) : size[long]); inner.scale.setScalar(s); box = boxOf(); box.getCenter(mid);
  inner.position.set(-mid.x, -mid.y, -mid.z).addScaledVector(dir, bone.len / 2); if (long === 'z') { box = boxOf(); inner.position.y -= box.max.y; inner.position.y += bone.depth * 0.2; } return wrap;
}
