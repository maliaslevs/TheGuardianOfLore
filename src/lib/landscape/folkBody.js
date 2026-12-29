import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BONES, baseOf, jointOffset } from '@/lib/character/rig/skeleton';
import { allPartDims } from '@/lib/character/rig/bodyShape';
import { curveOf } from '@/lib/character/body';
import { LEG } from '@/lib/character/rig/gait';
import { FIN_COLOR, TAIL_COLOR, hasTail } from '@/lib/character/merfolk';
import { quatOf } from '@/lib/character/rig/pose';
import { atNewDetail, byDetail } from '@/lib/detailSetting';

// A whole town of people in a handful of draw calls: every part of a body is one shape, drawn once for all of
// them, each with their own size and colours from their character's appearance. The few right by the eye wear
// their true figure instead (see townsfolk.js).
const clean = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; };
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ball = (r, x, y, z, [sx, sy, sz] = [1, 1, 1], n = 10) => { const g = new THREE.SphereGeometry(r, n, Math.max(5, Math.round(n * 0.7))); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
// the shapes, each 1 long and 1 wide, from its joint along the bone (heads from the chin up, facing +z)
let made = null; atNewDetail(() => { made = null; });
const shapes = () => {
  if (made) return made; const n = byDetail(8, 12, 18), h = byDetail(10, 16, 24);
  const down = (pts) => lathe(pts.map(([r, y]) => [r, -y]).reverse(), n), up = (pts) => lathe(pts, n);
  made = {
    limb: down([[0.0001, -0.1], [0.3, -0.075], [0.45, -0.02], [0.5, 0.08], [0.49, 0.3], [0.44, 0.6], [0.38, 0.9], [0.34, 0.99], [0.2, 1.05], [0.0001, 1.07]]),
    calf: down([[0.0001, -0.07], [0.34, -0.05], [0.43, 0.03], [0.5, 0.25], [0.46, 0.45], [0.34, 0.75], [0.3, 0.95], [0.25, 1.03], [0.0001, 1.06]]),
    hand: down([[0.0001, -0.06], [0.32, -0.03], [0.42, 0.12], [0.5, 0.4], [0.46, 0.7], [0.3, 0.93], [0.0001, 1]]),
    foot: (() => { const g = ball(1, 0, 0, 0, [0.52, 0.62, 0.58], n), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.46, p.getY(i)) - 0.5); g.translate(0, 0, 0.36); g.computeVertexNormals(); return g; })(),
    pelvis: up([[0.0001, -0.32], [0.3, -0.26], [0.46, -0.05], [0.5, 0.3], [0.47, 0.75], [0.44, 1.08], [0.0001, 1.12]]),
    stomach: up([[0.0001, -0.12], [0.44, -0.06], [0.48, 0.3], [0.48, 0.75], [0.46, 1.06], [0.0001, 1.1]]),
    chest: up([[0.0001, -0.1], [0.4, -0.05], [0.46, 0.3], [0.5, 0.62], [0.47, 0.82], [0.36, 0.95], [0.18, 1.03], [0.0001, 1.05]]),
    neck: up([[0.0001, -0.25], [0.6, -0.2], [0.5, 0.1], [0.46, 0.9], [0.4, 1.25], [0.0001, 1.3]]),
    head: (() => { const g = new THREE.SphereGeometry(0.5, h, Math.round(h * 0.8)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low = Math.max(0, -y * 2); x *= 1 - low * low * 0.32; z = z * (1 - low * low * 0.16) + low * 0.035; if (y > 0) y *= 0.98; p.setXYZ(i, x * 0.94, y + 0.5, z * 0.96); } const ears = [-1, 1].map((s) => ball(0.075, s * 0.465, 0.47, -0.02, [0.45, 1.05, 0.75], 8)); g.computeVertexNormals(); return mergeGeometries([clean(g), clean(ball(0.062, 0, 0.43, 0.475, [0.85, 0.95, 1], 8)), ...ears.map(clean)]); })(),
    white: eyesOn(0.088, 0.448, [1, 1.16, 0.4], byDetail(8, 10, 14)),
    iris: eyesOn(0.06, 0.476, [1, 1.12, 0.3], 10),
    pupil: eyesOn(0.031, 0.489, [1, 1.12, 0.25], 8),
    mouth: (() => { const g = new THREE.TorusGeometry(0.105, 0.012, 5, 10, Math.PI * 0.7); g.rotateZ(Math.PI * 1.15); g.scale(1, 0.55, 1); g.translate(0, 0.292, 0.44); return clean(g); })(),
    brow: browsAt(0.14), cross: browsAt(-0.38), sorry: browsAt(0.42),
    short: cap(0.36, 0.1, h), long: mergeGeometries([cap(0.36, 0.12, h), clean(ball(0.46, 0, 0.2, -0.2, [1.02, 1.15, 0.62], h))]),
    tied: mergeGeometries([cap(0.34, 0.08, h), clean(ball(0.17, 0, 0.72, -0.56, [1, 1, 1], 10))]), tail: mergeGeometries([cap(0.34, 0.08, h), clean(ball(0.13, 0, 0.62, -0.56, [1, 1, 1], 10)), clean(ball(0.13, 0, 0.32, -0.62, [0.85, 2.3, 0.85], 10))]),
    crest: clean(ball(0.12, 0, 0.92, -0.05, [0.5, 1.5, 3.6], 12)), beard: mergeGeometries([clean(ball(0.27, 0, 0.17, 0.26, [1.05, 0.82, 0.72], 12))]),
    skirt: lathe([[0.4, 0.5], [0.69, 0], [0.725, 0.02], [0.7, 0.14], [0.67, 0.26], [0.64, 0.38], [0.605, 0.5], [0.575, 0.62], [0.54, 0.74], [0.5, 0.86], [0.42, 1.0]], n + 6),
    stool: clean(new THREE.CylinderGeometry(0.17, 0.2, 1, 9).translate(0, 0.5, 0)),
    hoe: mergeGeometries([(() => { const g = new THREE.CylinderGeometry(0.016, 0.018, 1.3, 6); g.translate(0, -0.55, 0); return clean(g); })(), (() => { const g = new THREE.BoxGeometry(0.16, 0.03, 0.14); g.translate(0, -1.2, 0.06); return clean(g); })()]),
    pail: (() => { const g = new THREE.CylinderGeometry(0.13, 0.1, 0.22, 12, 1, true); g.translate(0, -0.26, 0); const r = new THREE.TorusGeometry(0.125, 0.008, 4, 12, Math.PI); r.translate(0, -0.15, 0); const b = new THREE.CircleGeometry(0.115, 12); b.rotateX(-Math.PI / 2); b.translate(0, -0.2, 0); return mergeGeometries([g, r, b].map(clean)); })(),
  };
  made.rod = clean(new THREE.CylinderGeometry(0.016, 0.005, 2.9, 5).translate(0, -1.25, 0)); made.line = clean(new THREE.CylinderGeometry(0.004, 0.004, 1, 4).translate(0, -0.5, 0));
  // a crate of boards with battens at its corners; its shades are its own (see `tinted`)
  { const list = [[[0.38, 0.3, 0.32, 0, 0, 0], 0.4]], add = (b, tone) => list.push([b, tone]);
    for (const q of [-1, 0, 1]) for (const e of [-1, 1]) { const tone = 0.93 + ((q * 3 + e * 2 + 7) % 4) * 0.045; add([0.4, 0.094, 0.018, 0, q * 0.101, e * 0.162], tone); add([0.018, 0.094, 0.32, e * 0.194, q * 0.101, 0], tone - 0.05); add([0.4, 0.018, 0.102, 0, e * 0.15, q * 0.109], tone); }
    for (const x of [-1, 1]) for (const e of [-1, 1]) add([0.045, 0.32, 0.016, x * 0.182, 0, e * 0.178], 0.78); for (const e of [-1, 1]) for (const x of [-1, 1]) add([0.016, 0.32, 0.045, e * 0.21, 0, x * 0.15], 0.74);
    made.crate = mergeGeometries(list.map(([[w, h, d, x, y, z], tone]) => { const g = clean(new THREE.BoxGeometry(w, h, d).translate(x, y, z)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3)); return g; })); }
  for (const k of ['limb', 'calf', 'hand', 'pelvis', 'stomach', 'chest', 'neck', 'skirt']) made[k] = clean(made[k]); made.foot = clean(made.foot); return made;
};
// both brows, leaning by `a`: up by the nose, or down (cross)
const browsAt = (a) => mergeGeometries([-1, 1].map((s) => { const g = new THREE.CapsuleGeometry(0.02, 0.12, 3, 6); g.rotateZ(Math.PI / 2 - s * a); g.rotateY(s * 0.32); g.translate(s * 0.18, 0.685, 0.437); return clean(g); }));
// both eyes, lying on the curve of the face, `far` from the middle of the head
const eyesOn = (r, far, size, n) => mergeGeometries([-1, 1].map((s) => { const g = ball(r, 0, 0, 0, size, n); g.translate(0, 0, far); g.rotateY(s * 0.375); g.translate(0, 0.53, 0); return clean(g); }));
// hair as a cap over the skull, open at the face
function cap(front, thick, n) { const g = new THREE.SphereGeometry(0.5, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const face = Math.max(0, z * 2), low = Math.max(-0.2, Math.min(y, 0.5)), keep = y > front * face * 1.05 - 0.3 * (1 - face), k = keep ? 1 + thick * (1 + 0.35 * Math.sin(x * 23 + z * 17) * 0.3) : 0.86; if (!keep) y = Math.max(y, low); p.setXYZ(i, x * k * 0.95, y * k + 0.5, z * k * 0.97); } g.computeVertexNormals(); return clean(g); }

const HAIR = { short: 'short', wild: 'long', long: 'long', braids: 'long', ponytail: 'tail', swept: 'tail', bun: 'tied', mohawk: 'crest', bob: 'long', wavy: 'long', curly: 'short', coily: 'short', fade: 'short', locs: 'long', box: 'long', pixie: 'short' };
const OVER = { none: 'skin', shirt: 'primary', jacket: 'primary', tunic: 'primary', leather: 'secondary', chainmail: 'metal', plate: 'metal', robe: 'primary' }, ARMS = { ...OVER, leather: 'primary' }, LEGS = { none: 'skin', pants: 'secondary', shorts: 'secondary', skirt: 'skin', armored: 'metal' }, FEET = { bare: 'skin', greaves: 'metal' }, LEATHER = { boots: '#3b2a1f', shoes: '#6b4630' };
const SHAPE = { pelvis: 'pelvis', stomach: 'stomach', chest: 'chest', neck: 'neck', head: 'head', upperArm: 'limb', lowerArm: 'limb', hand: 'hand', upperLeg: 'limb', lowerLeg: 'calf', foot: 'foot' };

// What somebody looks like from here, worked out once: a: their appearance (see character/catalog.js) · small: they are a child
export function lookFor(a, small = false) {
  const dims = allPartDims(a), of = (k, or = 'skin') => new THREE.Color(a[k] || a[or]), part = (id) => { const own = a.shape.parts[id]?.color; if (own) return new THREE.Color(own); const b = baseOf(id); if (b === 'chest' && a.torso === 'none' && curveOf(a) > 0.4) return of('primary'); return of(b === 'chest' || b === 'stomach' ? OVER[a.torso] : b === 'pelvis' ? (['pants', 'armored', 'shorts'].includes(a.legs) ? LEGS[a.legs] : OVER[a.torso]) : (b === 'lowerArm' && a.torso === 'shirt') || (b === 'lowerLeg' && a.legs === 'shorts') ? 'skin' : b === 'upperArm' || b === 'lowerArm' ? ARMS[a.torso] : b === 'upperLeg' || b === 'lowerLeg' ? LEGS[a.legs] : b === 'foot' && LEATHER[a.feet] ? '' : b === 'foot' ? FEET[a.feet] : 'skin'); };
  const colours = Object.fromEntries(BONES.map((b) => [b.id, b.id.startsWith('foot') && LEATHER[a.feet] ? new THREE.Color(LEATHER[a.feet]) : part(b.id)])), k = small ? 0.62 : 1;
  const leg = (dims.upperLeg_L.len + dims.lowerLeg_L.len + dims.foot_L.depth) * k || LEG;
  if (hasTail(a)) { const c = new THREE.Color(a.tailColor || TAIL_COLOR), f = new THREE.Color(a.finColor || FIN_COLOR); for (const s of ['L', 'R']) { colours[`upperLeg_${s}`] = colours[`lowerLeg_${s}`] = c; colours[`foot_${s}`] = f; } colours.pelvis = c; }
  return { fish: hasTail(a), dims, colours, scale: k, leg, headUp: small ? 1.45 : 1.2, hair: HAIR[a.hair] || null, hairColour: new THREE.Color(a.hairColor), eyes: new THREE.Color(a.eyes), beard: a.facialHair !== 'none' && a.facialHair !== 'moustache', skirt: hasTail(a) ? 0 : a.torso === 'robe' ? 0.93 : a.legs === 'skirt' ? 0.62 : 0, skirtColour: new THREE.Color(a.torso === 'robe' ? a.primary : a.secondary), tall: BONES.reduce((n, b) => n + (['upperLeg_L', 'lowerLeg_L', 'pelvis', 'stomach', 'chest', 'neck'].includes(b.id) ? dims[b.id].len : 0), 0) * k + dims.head.len * 1.2 * k };
}

// most: how many people there can be at once
export function createCrowd(most) {
  const group = new THREE.Group(), S = shapes(), skin = new THREE.MeshStandardMaterial({ roughness: 0.78 }), wet = new THREE.MeshStandardMaterial({ roughness: 0.25 }), sets = {}, make = (key, geo, n, mat = skin) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.count = 0; sets[key] = m; group.add(m); return m; };
  for (const [key, each] of [['limb', 6], ['calf', 2], ['hand', 3], ['foot', 2], ['pelvis', 1], ['stomach', 1], ['chest', 1], ['neck', 1], ['head', 1], ['mouth', 1], ['brow', 1], ['cross', 1], ['sorry', 1], ['short', 1], ['long', 1], ['tied', 1], ['tail', 1], ['crest', 1], ['beard', 1], ['skirt', 1], ['stool', 1], ['hoe', 1], ['pail', 1], ['rod', 1], ['line', 1], ['crate', 1]]) make(key, S[key], most * each); for (const key of ['white', 'iris', 'pupil']) make(key, S[key], most, wet); const tinted = skin.clone(); tinted.vertexColors = true; sets.crate.material = tinted;
  // a skirt goes with the legs beneath it: how far the left and the right one are forward or back at its hem and half way down, as shares of its width
  const hem = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), cloth = skin.clone(); S.skirt.setAttribute('legs', hem); cloth.side = THREE.DoubleSide; sets.skirt.material = cloth;
  cloth.onBeforeCompile = (sh) => { sh.vertexShader = `attribute vec4 legs;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    float down = clamp(1.0 - position.y, 0.0, 1.0), kn = smoothstep(-0.12, 0.72, down), ft = smoothstep(0.35, 1.05, down), lf = mix(0.0, legs.x, kn) + (legs.y - legs.x) * ft, rt = mix(0.0, legs.z, kn) + (legs.w - legs.z) * ft;
    float side = smoothstep(-0.45, 0.45, position.x), along = mix(rt, lf, side), front = smoothstep(0.0, 0.5, position.z), rear = smoothstep(0.0, 0.5, -position.z);
    along = mix(along, max(lf, rt), front * 0.8); along = mix(along, min(lf, rt), rear * 0.8); transformed.z += along; transformed.x *= 1.0 - 0.12 * down * min(1.0, abs(lf - rt)); transformed.y += 0.05 * down * abs(along);`); };
  const FIX = { stool: new THREE.Color('#7a5b3c'), hoe: new THREE.Color('#8a6a44'), pail: new THREE.Color('#9aa3a8'), rod: new THREE.Color('#a5814f'), line: new THREE.Color('#dfe3e2'), crate: new THREE.Color('#a47c4c'), white: new THREE.Color('#fbfaf6'), pupil: new THREE.Color('#14100e'), mouth: new THREE.Color('#7a3b35') };
  // a soft shadow on the ground under each
  const dark = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.5, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), most + 80); shade.frustumCulled = false; shade.renderOrder = 2; shade.count = 0; group.add(shade);
  const Q = {}, P = {}, T = {}; for (const b of BONES) { Q[b.id] = new THREE.Quaternion(); P[b.id] = new THREE.Vector3(); T[b.id] = new THREE.Quaternion(); }
  const foot = new THREE.Vector3(), back = new THREE.Quaternion(), knee = new THREE.Vector3();
  const ROUND = new THREE.Quaternion(0, 0, 1, 0); // half a turn: the corners of the mouth down
  const root = new THREE.Quaternion(), YY = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), one = new THREE.Vector3(), rest = (L) => (L.offs ||= Object.fromEntries(BONES.map((b) => [b.id, new THREE.Vector3(...(b.parent ? jointOffset(b, L.dims[b.parent], L.dims[b.id]) : [0, 0, 0]))])));
  const put = (key, colour, p, q, sx, sy, sz) => { const m = sets[key]; if (m.count >= m.instanceMatrix.count) return; M.compose(p, q, one.set(sx, sy, sz)).toArray(m.instanceMatrix.array, m.count * 16); colour.toArray(m.instanceColor.array, m.count * 3); m.count++; };
  // what is in somebody's right hand, which is at `p` · other: where the left hand is, for what is held with both
  const DOWN = new THREE.Vector3(0, -1, 0), tip = new THREE.Vector3();
  const tool = (kind, p, turn, k = 1, other = null) => { if (kind === 'crate') { v.copy(p); if (other) v.add(other).multiplyScalar(0.5); v.x -= Math.sin(turn) * 0.03 * k; v.z -= Math.cos(turn) * 0.03 * k; v.y += 0.2 * k; put(kind, FIX.crate, v, T.pelvis.setFromAxisAngle(YY, turn), k, k, k); return; }
    if (kind === 'rod') { v.set(Math.sin(turn) * 0.84, 0.54, Math.cos(turn) * 0.84); tip.copy(v).multiplyScalar(2.68 * k).add(p); put(kind, FIX.rod, p, T.pelvis.setFromUnitVectors(DOWN, v), k, k, k); put('line', FIX.line, tip, T.pelvis.identity(), 1, 3.6 * k, 1); return; }
    if (kind !== 'hoe') v.set(0, -1, 0); else { if (other) v.copy(other).sub(p); if (!other || v.lengthSq() < 0.01 * k * k || v.y > -0.05 * k) v.set(Math.sin(turn) * 0.62, -1, Math.cos(turn) * 0.62); v.normalize(); } put(kind, FIX[kind], p, T.pelvis.setFromUnitVectors(one.set(0, -1, 0), v), k, k, k); };
  const stool = (x, y, z, high, k = 1) => put('stool', FIX.stool, w.set(x, y, z), root.identity(), k, Math.max(0.1, high), k);
  return {
    group, tool, stool, begin() { for (const m of Object.values(sets)) m.count = 0; shade.count = 0; },
    shadow(x, y, z, r, long = 1, turn = 0) { if (shade.count >= shade.instanceMatrix.count) return; M.compose(v.set(x, y + 0.03, z), root.setFromAxisAngle(YY, turn), one.set(r * 2 * long, 1, r * 2)).toArray(shade.instanceMatrix.array, shade.count * 16); shade.count++; },
    // one person: L from lookFor, standing at x, y, z and facing `turn`, posed (see folkPoses.js)
    //   face: what theirs does just now (see lib/expression/mind.js), when they are near enough for it to be seen
    draw(L, pose, x, y, z, turn, face = null) {
      const { dims, colours, scale: k } = L, off = rest(L); root.setFromAxisAngle(YY, turn + (pose.spin || 0)); let low = Infinity;
      for (const b of BONES) { const id = b.id; quatOf(id, pose[id], T[id]); if (b.parent) { P[id].copy(off[id]).multiplyScalar(k).applyQuaternion(Q[b.parent]).add(P[b.parent]); Q[id].copy(Q[b.parent]).multiply(T[id]); } else { P[id].set(0, 0, 0); Q[id].copy(root).multiply(T[id]); } if (id.startsWith('foot')) { const d = dims[id]; for (const q of [-0.13, 0.62, 0.8]) low = Math.min(low, P[id].y + foot.set(0, d.depth * (q > 0.7 ? -0.62 : -0.96), d.len * q).multiplyScalar(k).applyQuaternion(Q[id]).y); } else if (id.startsWith('lowerLeg')) low = Math.min(low, P[id].y - dims[id].width * 0.42 * k); }
      const rise = pose.free ? y + L.leg + (pose.lift || 0) * k : y - low + (pose.lift || 0) * k, aside = (pose.side || 0); foot.set(aside, 0, (pose.ahead || 0) * k).applyQuaternion(root); x += foot.x; z += foot.z;
      for (const b of BONES) {
        const id = b.id, d = dims[id], kind = baseOf(id); P[id].x += x; P[id].y += rise; P[id].z += z; if (L.fish && (kind === 'upperLeg' || kind === 'lowerLeg' || kind === 'foot')) continue; const up = kind === 'head' ? L.headUp : 1;
        if (kind === 'foot') put('foot', colours[id], P[id], Q[id], d.width * k, d.depth * k, d.len * k); else put(SHAPE[kind], colours[id], P[id], Q[id], d.width * up * k, d.len * up * k, d.depth * up * k);
      }
      if (L.fish) { const mid = (id) => w.copy(P[`${id}_L`]).add(P[`${id}_R`]).multiplyScalar(0.5), W = dims.pelvis.width * k, len = (id) => dims[`${id}_L`].len * k; put('limb', colours.upperLeg_L, mid('upperLeg'), Q.upperLeg_L, W * 0.94, len('upperLeg'), W * 0.72); put('calf', colours.lowerLeg_L, mid('lowerLeg'), Q.lowerLeg_L, W * 0.66, len('lowerLeg'), W * 0.5); put('hand', colours.foot_L, mid('foot'), Q.foot_L, W * 2.1, len('lowerLeg') * 0.62, W * 0.09); }
      const h = dims.head, sx = h.width * L.headUp * k, sy = h.len * L.headUp * k, sz = h.depth * L.headUp * k, on = (key, c) => put(key, c, P.head, Q.head, sx, sy, sz); // (moved a little on the head: beside, up, and how high it is drawn about its own middle)
      const off2 = (key, c, dx, dy, tall = 1, mid = 0) => { v.set(dx * sx, (dy + mid * (1 - tall)) * sy, 0).applyQuaternion(Q.head).add(P.head); put(key, c, v, Q.head, sx, sy * tall, sz); };
      if (!face) { on('white', FIX.white); on('iris', L.eyes); on('pupil', FIX.pupil); on('mouth', FIX.mouth); on('brow', L.hairColour); }
      else { const [a, u] = face.look, open = Math.max(0.08, 1 - Math.max(face.shut, -face.lid)); if (face.shut < 0.6) { off2('white', FIX.white, 0, 0, open, 0.53); off2('iris', L.eyes, a * 0.09, u * 0.08, open, 0.53); off2('pupil', FIX.pupil, a * 0.1, u * 0.09, open, 0.53); } const bend = face.smile + 0.35, tall = Math.max(0.15, Math.min(2.2, Math.abs(bend) * 1.6 + 0.4 + face.open * 2.4)); if (bend > -0.12 || face.open > 0.1) off2('mouth', FIX.mouth, 0, 0, tall, 0.262); else { v.set(0, 0.262 * (1 + tall) * sy, 0).applyQuaternion(Q.head).add(P.head); put('mouth', FIX.mouth, v, back.copy(Q.head).multiply(ROUND), sx, sy * tall, sz); } off2(face.inner < -0.45 ? 'cross' : face.inner > 0.45 ? 'sorry' : 'brow', L.hairColour, 0, face.lift * 0.045 + Math.min(0, face.inner) * 0.03); }
      if (L.hair) on(L.hair, L.hairColour); if (L.beard) on('beard', L.hairColour);
      if (L.skirt) { const leg = (dims.upperLeg_L.len + dims.lowerLeg_L.len) * L.skirt * k, wide = dims.pelvis.width * k; w.set(0, dims.pelvis.len * 0.7 * k - leg, 0).applyQuaternion(Q.pelvis).add(P.pelvis); const deep = wide * 1.02, n = sets.skirt.count; back.copy(Q.pelvis).invert();
        if (n < most) for (const [i, s] of [[0, 'L'], [2, 'R']]) { const up = dims[`upperLeg_${s}`].len * k, hang = leg - dims.pelvis.len * 0.7 * k, to = (a, h) => { a.sub(P.pelvis).applyQuaternion(back); return (a.z / Math.max(0.05, -a.y)) * h; }, a = to(knee.copy(P[`lowerLeg_${s}`]), Math.min(up, hang)), ft = foot.copy(P[`foot_${s}`]).sub(P.pelvis).applyQuaternion(back).z, b = hang <= up ? a : a + (ft - a) * Math.min(1, (hang - up) / (dims[`lowerLeg_${s}`].len * k)); hem.array[n * 4 + i] = Math.max(-1.6, Math.min(1.6, a / deep)); hem.array[n * 4 + i + 1] = Math.max(-1.6, Math.min(1.6, b / deep)); }
        put('skirt', L.skirtColour, w, Q.pelvis, wide * 1.12, leg, deep); }
      if (pose.seat) put('stool', FIX.stool, w.set(x, y, z), root, k, Math.max(0.1, P.pelvis.y - y - 0.1 * k), k);
      if (pose.tool) tool(pose.tool, w.set(0, -dims.hand_R.len * 0.45 * k, 0).applyQuaternion(Q.hand_R).add(P.hand_R), turn, k, foot.set(0, -dims.hand_L.len * 0.45 * k, 0).applyQuaternion(Q.hand_L).add(P.hand_L));
      return P.head.y + sy;
    },
    end() { hem.needsUpdate = true; for (const m of [...Object.values(sets), shade]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } },
    dispose() { for (const m of Object.values(sets)) m.dispose(); shade.dispose(); sets.crate.material.dispose(); cloth.dispose(); shade.material.dispose(); flat.dispose(); dark.dispose(); skin.dispose(); wet.dispose(); },
  };
}
