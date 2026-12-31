import * as THREE from 'three';
import { byDetail } from '@/lib/detailSetting';
import { bonesOf } from './bones';
import { buildBeast } from './build';
import { mannersOf } from './living';
import { slimBeast } from './spec';
import { thinner } from './workshop';

// A creature light enough for a whole herd of it to live on a map: ever thinner bodies for ever further off, and its ways of
// moving worked out once and kept in a small picture, which the graphics card reads for each of them.
//   lightOf(spec) → a promise of { levels: [{ geometry, materials, far: up to how many of its sizes away }], shells, moves, size, tall, long, wide, round: metres in one round of its steps, acts: what it can do }
//   moves: the rows of that picture: { idle: [from, how many], walk, fly, eat: its head goes down, nibble, lie: it lies down, lies: and stays so, gaze: it looks at something: from one side to the other, for each of TIPS }
const IDLE = 72, WALK = 36, FLY = 24, BOWS = 12, BITES = 16, LIES = 16, RESTS = 24, LAST = 16, SIDES = 17; export const ASIDE = 1.2, TIPS = [-0.6, -0.3, 0, 0.3, 0.6]; // (LAST: how many seconds of standing about are kept; they are played there and back)
const JOINTS = ['pelvis', 'stomach', 'chest', 'neck', 'head', 'upperArm_L', 'lowerArm_L', 'hand_L', 'upperArm_R', 'lowerArm_R', 'hand_R'];

// ── the upper half of a person, as plain coloured corners that go with their joints ──
const pixels = new WeakMap(), pictureOf = (map) => { const im = map?.image; if (!im?.width) return null; if (im.data?.length === im.width * im.height * 4) return im; // (painted by numbers, like an eye)
  if (!pixels.has(im)) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(im, 0, 0); pixels.set(im, x.getImageData(0, 0, c.width, c.height)); } catch { pixels.set(im, null); } } return pixels.get(im); };
function personOf(rig, first) {
  const by = new Map(JOINTS.map((k, i) => [rig.joints[k], i])), jointOf = (o) => { for (let p = o; p; p = p.parent) if (by.has(p)) return by.get(p); return 0; }, seen = (o) => { for (let p = o; p && p !== rig.group.parent; p = p.parent) if (!p.visible) return false; return true; };
  const pos = [], nor = [], col = [], si = [], sw = [], idx = [], keen = [], v = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), tint = new THREE.Color();
  rig.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !seen(o)) return; const g = o.geometry, a = g.attributes, m = [o.material].flat()[0], from = pos.length / 3, N = a.position.count; if (!a.normal || (m.transparent && m.opacity < 0.4)) return; const im = pictureOf(m.map), joints = o.isSkinnedMesh ? o.skeleton.bones.map(jointOf) : null, only = jointOf(o); tint.copy(m.color || c.set('#ffffff'));
    for (let i = 0; i < N; i++) {
      o.getVertexPosition(i, v); n.fromBufferAttribute(a.normal, i); if (joints) { w.fromBufferAttribute(a.position, i).addScaledVector(n, 1e-3); o.applyBoneTransform(i, w); w.applyMatrix4(o.matrixWorld); v.applyMatrix4(o.matrixWorld); n.copy(w).sub(v).normalize(); } else { v.applyMatrix4(o.matrixWorld); n.transformDirection(o.matrixWorld); }
      keen.push(im ? 1 : 0); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); c.copy(tint); if (m.vertexColors && a.color) { c.r *= a.color.getX(i); c.g *= a.color.getY(i); c.b *= a.color.getZ(i); }
      if (im && a.uv) { const x = Math.min(im.width - 1, Math.max(0, Math.floor(a.uv.getX(i) * im.width))), y = Math.min(im.height - 1, Math.max(0, Math.floor((m.map.flipY ? 1 - a.uv.getY(i) : a.uv.getY(i)) * im.height))), k = (y * im.width + x) * 4; tint.setRGB(im.data[k] / 255, im.data[k + 1] / 255, im.data[k + 2] / 255, THREE.SRGBColorSpace); c.multiply(tint); tint.copy(m.color); }
      col.push(c.r, c.g, c.b); if (joints) { for (let k = 0; k < 4; k++) { si.push(first + (joints[a.skinIndex.getComponent(i, k)] || 0)); sw.push(a.skinWeight.getComponent(i, k)); } } else { si.push(first + only, 0, 0, 0); sw.push(1, 0, 0, 0); }
    }
    const range = g.drawRange, all = g.index ? g.index.count : N, end = Math.min(all, range.start + (Number.isFinite(range.count) ? range.count : all)); for (let i = range.start; i < end; i++) idx.push(from + (g.index ? g.index.getX(i) : i));
  });
  const N = pos.length / 3; return { at: { position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), coat: new Float32Array(N), strand: new Float32Array(N * 2), skinWeight: new Float32Array(sw), skinIndex: new Uint16Array(si) }, idx: new Uint32Array(idx), groups: [[0, idx.length, 'person']], low: 0, keen: new Uint8Array(keen) };
}
const EACH = { position: 3, normal: 3, color: 3, coat: 1, strand: 2, skinWeight: 4, skinIndex: 4 };
const both = (a, b) => { if (!b) return a; const at = {}, n = a.at.position.length / 3; for (const k of Object.keys(EACH)) { at[k] = new a.at[k].constructor(a.at[k].length + b.at[k].length); at[k].set(a.at[k]); at[k].set(b.at[k], a.at[k].length); } const idx = new Uint32Array(a.idx.length + b.idx.length); idx.set(a.idx); b.idx.forEach((v, i) => { idx[a.idx.length + i] = v + n; }); return { at, idx, groups: [...a.groups, ...b.groups.map(([f, m, k]) => [f + a.idx.length, m, k])] }; };
const bodyOf = (c, parted) => { const g = new THREE.BufferGeometry(); for (const [k, n] of Object.entries(EACH)) g.setAttribute(k, new THREE.BufferAttribute(c.at[k], n)); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); if (parted) c.groups.forEach(([f, n], i) => g.addGroup(f, n, i)); return g; };

// ── what the graphics card does ── each one of a herd has `gait`: the row it stands at, the row it moves at, how much of that, and nothing; and `gaze`: two rows of looking at something, how much of the second, and how much it looks there at all
const PARS = `attribute vec4 skinIndex, skinWeight, gait, gaze; uniform highp sampler2D roamMap; uniform vec2 roamSize;
void roamRows(float row, inout vec4 a, inout vec4 b, inout vec4 c, float much) { float y = (row + .5) / roamSize.y; for (int k = 0; k < 4; k++) { float w = skinWeight[k] * much; if (w <= 0.) continue; float x = skinIndex[k] * 3. + .5; a += w * textureLod(roamMap, vec2(x / roamSize.x, y), 0.); b += w * textureLod(roamMap, vec2((x + 1.) / roamSize.x, y), 0.); c += w * textureLod(roamMap, vec2((x + 2.) / roamSize.x, y), 0.); } }`;
const roams = (m, u) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (s, r) => { was?.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <uv_vertex>', 'vec4 rA = vec4(0.), rB = vec4(0.), rC = vec4(0.); float rG = 1. - gaze.w; if (gait.z < 1.) roamRows(gait.x, rA, rB, rC, (1. - gait.z) * rG); if (gait.z > 0.) roamRows(gait.y, rA, rB, rC, gait.z * rG); if (gaze.w > 0.) { roamRows(gaze.x, rA, rB, rC, (1. - gaze.z) * gaze.w); roamRows(gaze.y, rA, rB, rC, gaze.z * gaze.w); }\n#include <uv_vertex>') // (first of all, as what shines by itself, like glowing eyes, has no slopes to work out)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = vec3(dot(rA.xyz, objectNormal), dot(rB.xyz, objectNormal), dot(rC.xyz, objectNormal));')
    .replace('#include <skinning_vertex>', 'transformed = vec3(dot(rA, vec4(transformed, 1.)), dot(rB, vec4(transformed, 1.)), dot(rC, vec4(transformed, 1.)));');
  // (on a map a metre is so small that the slopes of the coat would be lost in rounding: they are worked out in metres)
  s.fragmentShader = s.fragmentShader.replace('dFdx(vViewPosition)', 'dFdx(vViewPosition) * uPer').replace('dFdy(vViewPosition)', 'dFdy(vViewPosition) * uPer').replace('#include <common>', '#include <common>\nuniform float uPer;'); s.uniforms.uPer = u.uPer; };
  m.customProgramCacheKey = () => `roam${key}`; return m;
};

async function make(spec) {
  const levels = byDetail([9000, 2400, 700], [20000, 7000, 2200, 700], [30000, 12000, 3500, 900]), people = byDetail([5000, 1100, 300], [22000, 5000, 1200, 300], [36000, 9000, 2000, 400]), cuts = await thinner({ spec, fine: 0.9, counts: levels });
  const b = buildBeast(spec, { cut: { ...cuts.levels[0], low: cuts.low }, shells: 0 }), s = b.spec, S = bonesOf(s), bones = b.mesh.skeleton.bones, B = bones.length, joints = b.rider ? JOINTS.map((k) => b.rider.joints[k]) : [], wide = (B + joints.length) * 3, held = mannersOf(b, b.object, s.size), eats = held.acts.includes('graze'), rests = held.acts.includes('rest'), tall = IDLE + WALK + 1 + FLY + 1 + (eats ? BOWS + BITES + 1 : 0) + (rests ? LIES + RESTS : 0) + SIDES * TIPS.length, data = new Uint16Array(wide * tall * 4), M = new THREE.Matrix4(), half = THREE.DataUtils.toHalfFloat;
  b.move(0, {}); b.object.updateMatrixWorld(true); b.rider?.group.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const person = b.rider ? await thinner({ body: personOf(b.rider, B), counts: people }) : null, rest = joints.map((j) => j.matrixWorld.clone().invert()); let row = 0;
  const keep = () => { b.object.updateMatrixWorld(true); const put = (i, m) => { const e = m.elements, o = (row * wide + i * 3) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = half(e[c * 4 + r]); }; bones.forEach((q, i) => put(i, M.multiplyMatrices(q.matrixWorld, b.mesh.skeleton.boneInverses[i]))); joints.forEach((j, i) => put(B + i, M.multiplyMatrices(j.matrixWorld, rest[i]))); row++; };
  const breathe = () => new Promise((r) => { setTimeout(r, 0); });
  for (let i = 0; i < IDLE; i++) { b.move((i / (IDLE - 1)) * LAST, {}); keep(); if (i % 12 === 11) await breathe(); }
  const pace = b.round * 0.5; for (let i = 0; i <= WALK; i++) { b.move(0, { speed: Math.max(pace, s.size * 0.3), dt: i ? b.round / WALK / Math.max(pace, s.size * 0.3) : 0, beat: (i / WALK) * Math.PI * 2 }); keep(); if (i % 12 === 11) await breathe(); }
  for (let i = 0; i <= FLY; i++) { b.move(0, { fly: 1, ahead: 1, flap: (i / FLY) * Math.PI * 2 }); keep(); }
  const moves = { idle: [0, IDLE], walk: [IDLE, WALK], fly: [IDLE + WALK + 1, FLY] }; await breathe();
  if (eats) { moves.eat = [row, BOWS]; for (let i = 0; i < BOWS; i++) { const k = i / (BOWS - 1); b.move(0, { bow: held.bow * k, nod: held.nod * k * 0.96 }); keep(); } moves.nibble = [row, BITES]; for (let i = 0; i <= BITES; i++) { const k = i / BITES; b.move(0, { bow: held.bow, nod: held.nod * (0.96 + 0.04 * Math.sin(k * Math.PI * 6) * Math.sin(k * Math.PI) ** 2) }); keep(); } await breathe(); }
  if (rests) { moves.lie = [row, LIES]; for (let i = 0; i < LIES; i++) { const k = i / (LIES - 1); b.move(0, { lie: k * k * (3 - 2 * k), tail: held.tail }); keep(); } moves.lies = [row, RESTS]; for (let i = 0; i < RESTS; i++) { b.move((i / (RESTS - 1)) * 8, { lie: 1, tail: held.tail }); keep(); } }
  await breathe(); moves.gaze = [row, SIDES]; for (const tip of TIPS) { for (let i = 0; i < SIDES; i++) { b.move(0, { gaze: [((i / (SIDES - 1)) * 2 - 1) * ASIDE, tip, 1] }); keep(); } await breathe(); }
  const map = new THREE.DataTexture(data, wide, tall, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const u = { roamMap: { value: map }, roamSize: { value: new THREE.Vector2(wide, tall) }, uPer: { value: 1 } }, made = [], mat = (o) => { const m = roams(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, ...o }), u); made.push(m); return m; }, plain = mat({});
  const first = [b.mesh.material].flat(), named = Object.fromEntries(cuts.levels[0].groups.map(([,, k], i) => [k, first[i]])); Object.values(named).forEach((m) => { roams(m, u); made.push(m); if (m.alphaToCoverage) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); }); // (thin hair leaves the picture as solid as it was, or the page would show through it)
  named.person = mat({ roughness: 0.72 });
  const FAR = byDetail([14, 55, 1e9], [13, 38, 120, 1e9], [18, 60, 170, 1e9]);
  const out = cuts.levels.map((c, i) => { const parted = FAR[i] < 60, q = both(c, person?.levels[i]), geometry = bodyOf(q, parted); return { geometry, far: FAR[i], materials: parted ? q.groups.map(([,, k]) => named[k] || plain) : plain, skin: parted ? q.groups.find(([,, k]) => k === 'skin') : null, heavy: q.idx.length / 3 }; });
  // fur one can see the depth of, for those right by the eye
  const shells = s.skin.cover === 'fur' ? Array.from({ length: byDetail(0, 5, 8) }, (_, i, l = byDetail(0, 5, 8)) => { const m = roams(b.shell((i + 1) / l), u); made.push(m); return m; }) : [];
  const box = b.box, kin = { levels: out, shells, moves, acts: held.acts, last: LAST, map, uPer: u.uPer, size: s.size, tall: (box.max.y - box.min.y) * s.size + (b.rider ? 0.9 : 0), long: (box.max.z - box.min.z) * s.size, wide: Math.min(box.max.x - box.min.x, 1.2) * s.size, mid: ((box.max.z + box.min.z) / 2) * s.size, round: b.round, wings: !!S.wing, plan: S.plan || '', free() { map.dispose(); made.forEach((m) => m.dispose()); out.forEach((l) => l.geometry.dispose()); b.free(); } };
  return kin;
}
const kept = new Map();
export function lightOf(spec) { const key = `${byDetail(0, 1, 2)}${JSON.stringify(slimBeast(spec))}`; let k = kept.get(key); if (!k) { k = { is: make(spec), users: 0 }; kept.set(key, k); k.is.catch(() => kept.delete(key)); } k.users++; let mine = true; return { is: k.is, letGo() { if (!mine) return; mine = false; if (!--k.users) { kept.delete(key); k.is.then((q) => q.free(), () => {}); } } }; }
