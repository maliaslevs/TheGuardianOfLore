import * as THREE from 'three';
import { bonesOf } from './bones';
import { coated, hairy } from './coat';
import { cutBeast } from './cut';
import { moverOf } from './move';
import { riderOf } from './rider';
import { readBeast } from './spec';

// A creature from its spec (see spec.js), standing on the ground with its head to +z, as large as it says, in metres.
//   → { object, move(t, { speed: metres a second, dt, fly }), size: { x, y, z }, down: how far its hips go down when it lies down, in lengths of its back, heavy: its triangles, free() }
const SHEEN = { fur: 0.9, short: 0.62, scales: 0.55, smooth: 0.6, shell: 0.34, feather: 0.82 };
// feathers are paler underneath
const paleBelow = (m, hex) => { m.onBeforeCompile = (q) => { q.uniforms.uBelow = { value: new THREE.Color(hex) }; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBelow;').replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, uBelow, .55) * 1.15;'); }; m.customProgramCacheKey = () => 'plume'; return m; };
const EACH = { position: 3, normal: 3, color: 3, coat: 1, strand: 2, skinWeight: 4, skinIndex: 4 };
// cut: its numbers, if they were worked out before · fine, shells: less of either is made and drawn faster
export function buildBeast(spec, { fine = 1, shells = 14, kits = {}, cut = null } = {}) {
  const s = readBeast(spec), S = bonesOf(s), { at, idx, groups, low } = cut || cutBeast(s, fine), mats = [];
  const K = s.skin, make = (o, X = THREE.MeshStandardMaterial) => new X({ vertexColors: true, ...o }), own = (o) => coated(make(o), K.cover, 1);
  const MATS = { skin: () => own({ roughness: SHEEN[K.cover] - K.shine * 0.3, metalness: K.shine * 0.25 }), coat: () => own({ roughness: 0.6, side: THREE.DoubleSide }), coat2: () => own({ roughness: 0.8, side: THREE.DoubleSide }), hair: () => hairy(make({ roughness: 0.8, alphaToCoverage: true, side: THREE.DoubleSide })), plume: () => paleBelow(make({ roughness: 0.68, side: THREE.DoubleSide }), K.belly), horn: () => make({ roughness: 0.38, side: THREE.DoubleSide }), eye: () => make({ roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, ...(s.eyes.glow ? { emissive: new THREE.Color(s.eyes.iris), emissiveIntensity: s.eyes.glow } : {}) }, THREE.MeshPhysicalMaterial), spark: () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), web: () => make({ roughness: 0.55, side: THREE.DoubleSide }) };
  for (const [,, m] of groups) mats.push(MATS[m]());
  const g = new THREE.BufferGeometry(); for (const [k, n] of Object.entries(EACH)) g.setAttribute(k, new THREE.BufferAttribute(at[k], n)); g.setIndex(new THREE.BufferAttribute(idx, 1)); groups.forEach(([from, n], i) => g.addGroup(from, n, i));
  const bones = S.J.map((j) => { const b = new THREE.Bone(); b.name = j.id; const p = j.parent ? S.by[j.parent].at : [0, 0, 0]; b.position.set(j.at[0] - p[0], j.at[1] - p[1], j.at[2] - p[2]); return b; }); S.J.forEach((j) => j.parent && bones[S.by[j.parent].i].add(bones[j.i]));
  const mesh = new THREE.SkinnedMesh(g, mats), object = new THREE.Group(); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.scale.setScalar(s.size); mats.forEach((m) => { m.userData.size = { value: s.size }; }); object.add(mesh);
  // fur: layers over the skin, each with fewer hairs than the one below it
  const LAYERS = K.cover === 'fur' ? shells : 0, skinOnly = LAYERS ? g.clone() : null;
  const shell = (at) => { const m = coated(make({ roughness: 0.9 }), 'fur', 1, { at, long: 0.027 * K.long }); m.userData.size = { value: s.size }; return m; };
  if (LAYERS) { skinOnly.clearGroups(); skinOnly.setDrawRange(groups[0][0], groups[0][1]); const list = [...mats]; for (let i = 0; i <= LAYERS; i++) { const m = shell(i / LAYERS); if (!i) { mats[0].dispose(); mats[0] = list[0] = m; continue; } const o = new THREE.SkinnedMesh(skinOnly, m); mats.push(m); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; o.receiveShadow = true; o.userData.screenOnly = true; mesh.add(o); } mesh.material = list; }
  g.computeBoundingBox(); const under = low < -0.02 || !S.limbs.some((l) => l.touches) ? low : g.boundingBox.min.y > 0.015 ? g.boundingBox.min.y : 0; if (under) { mesh.position.y = -under * s.size; g.boundingBox.min.y -= under; g.boundingBox.max.y -= under; } // (a belly that hangs lower than the feet lies on the ground, and thin feet come down to it)
  const size = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(s.size), rider = s.rider ? riderOf(s, bones[S.by.waist.i], kits) : null, step = moverOf(s, S, bones), walk = (t, o) => { step(t, o); rider?.move(t, o); };
  return { object, rider: rider?.rig || null, mesh, shell, spec: s, size, box: g.boundingBox, down: step.down, round: step.round * s.size, heavy: idx.length / 3, move: (t, o = {}) => walk(t, { ...o, speed: (o.speed || 0) / s.size }), free() { g.dispose(); skinOnly?.dispose(); mats.forEach((m) => m.dispose()); mesh.skeleton.dispose(); rider?.free(); } };
}
