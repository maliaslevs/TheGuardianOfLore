import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder } from '@/lib/room/builder';
import { ANIMAL_PIECES, chick, hen } from '@/lib/room/decor/animalPieces';
import { FARM_HUES } from '@/lib/farmItems';
import { MORE_BEASTS } from './farmBeasts';
import { HEAD_SHADER, LITTLE, PECKS, gazeOf, heedOf, nearestTo, partOf, withHead } from './beasts';
import { MAT_HUES } from './farmHues';
import { CROPS, youngOf } from './crops';
import { PLANTS, plantMaterial } from './plants';
import { plantName } from './trees';
import { ownField, ownSig } from './ownPlants';
import { isOwnCrop } from '@/lib/food/ownCrops';
import { OWN } from '@/lib/farming';
import { isTree } from '@/lib/life/farm';
import { KINDS, isGrown } from '@/lib/life/herd';
import { atNewDetail, byDetail, isPlain } from '@/lib/detailSetting';

// The fields, paddocks and animals of a town, as they are now. Everything is in metres about the town's middle:
// at(x, y): from a spot on the town's own map to [x, z] there · high(x, z): how high the ground is
const tone = (g, c) => { const { part } = g.userData; const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k); const n = q.attributes.position.count, a = new Float32Array(n * 3), v = new THREE.Color(c); for (let i = 0; i < n; i++) v.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.userData = part ? { part } : {}; return q; };
// a piece of an animal, which knows whether it is an eye or an ear
const flesh = (g, c) => { const q = tone(g, c); q.setAttribute('spot', partOf(q, q.attributes.position.count)); return q; };
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, num = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 99991; return h; };

// ── animals ── each kind as one shape with its colours in it, its middle over 0 and looking towards +x
const shapes = new Map(); atNewDetail(() => { shapes.forEach((g) => g.dispose()); shapes.clear(); });
const PIECE = { cow: ['cow', 2.3], sheep: ['sheep', 1.25], goat: ['goat', 1.24], pig: ['pig', 1.4], horse: ['horse', 2.46] };
export function animalShape(k, look = '') {
  const key = `${k}${look}`; if (shapes.has(key)) return shapes.get(key); const b = new Builder(null), m = new THREE.Matrix4(), other = MORE_BEASTS[k]; let main = 'henplume';
  if (other) other.make(b, look); else if (k === 'hen') { if (look === 'young') chick(b, m); else if (look === 'm') { ANIMAL_PIECES.cockerel.make(b, 0.6, 0.4); main = 'cockplume'; } else hen(b, m, 1); } else { const [piece, w] = PIECE[k]; ({ main } = ANIMAL_PIECES[piece]); ANIMAL_PIECES[piece].make(b, w, 1); }
  const list = Object.entries(b.parts).flatMap(([mat, geos]) => geos.map((g) => flesh(g, other?.looks[look]?.[mat] || other?.hues[mat] || FARM_HUES[mat === 'main' ? main : mat] || MAT_HUES[mat] || '#8a7a66'))), geo = withHead(mergeGeometries(list), (look === 'young' && LITTLE[k]) || k); list.forEach((g) => g.dispose()); geo.computeBoundingSphere(); shapes.set(key, geo); return geo;
}
// the same from further off, out of a few round shapes
export function plainAnimal(k) {
  const key = `~${k}`; if (shapes.has(key)) return shapes.get(key); if (k === 'bees') { const box = (w, h, y, c) => { const g = new THREE.BoxGeometry(w, h, w * 0.92); g.translate(0, y, 0); return flesh(g, c); }, g = withHead(mergeGeometries([box(0.46, 0.6, 0.56, '#e9e2cf'), box(0.54, 0.08, 0.9, '#8d9499'), box(0.4, 0.26, 0.13, '#8a6a44')]), k, { eye: [0, 0] }); shapes.set(key, g); return g; }
  const [body, head, leg] = { cow: ['#f1ece2', '#2c2725', '#e8e2d6'], sheep: ['#efe8d8', '#3a322d', '#3a322d'], goat: ['#c3a684', '#c3a684', '#a98c6b'], pig: ['#e8aa9d', '#e8aa9d', '#d69a8d'], horse: ['#7d4a2a', '#6d3f23', '#3a2a20'], hen: ['#a8562c', '#c9302a', '#e0a52e'], donkey: ['#8f8880', '#8f8880', '#7d766e'], unicorn: ['#f5f1f4', '#f5f1f4', '#e6dfe6'], duck: ['#a08a6c', '#1f6b46', '#d9812e'], goose: ['#f1eee6', '#f1eee6', '#d9812e'] }[k], L = KINDS[k].long, H = { cow: 1.35, sheep: 0.82, goat: 0.8, pig: 0.68, horse: 1.5, hen: 0.36, donkey: 1.1, unicorn: 1.5, duck: 0.3, goose: 0.66 }[k], two = PECKS.has(k), thin = two ? 0.3 : 0.2;
  const ball = (c, x, y, sx, sy, sz) => { const g = new THREE.SphereGeometry(0.5, 9, 7); g.scale(sx, sy, sz); g.translate(x, y, 0); return flesh(g, c); }, list = [ball(body, -L * 0.06, H * 0.68, L * 0.72, H * 0.52, L * 0.3), ball(body, L * 0.27, H * 0.88, L * 0.22, H * 0.42, L * 0.15), ball(head, L * 0.4, H * 1.02, L * 0.24, H * 0.24, L * 0.13)];
  if (k === 'cow') list.push(ball('#2c2725', -L * 0.12, H * 0.74, L * 0.34, H * 0.44, L * 0.305)); for (const [x, z] of two ? [[0, 1], [0, -1]] : [[0.24, 1], [0.24, -1], [-0.32, 1], [-0.32, -1]]) { const g = new THREE.CylinderGeometry(L * thin * 0.12, L * thin * 0.09, H * 0.5, 5); g.translate(x * L, H * 0.25, z * L * 0.09); list.push(flesh(g, leg)); }
  const geo = withHead(mergeGeometries(list), k, { eye: [L * 0.43, H * 1.04] }); shapes.set(key, geo); return geo;
}
// Their legs step: what is low on the body goes forward and back about the hip, the legs across from one another together.
//   gait of each: how far through a pair of steps (radians), how much they step (0–1), how high their hips are, how long they are (below 0: on two legs)
const stepping = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); m.onBeforeCompile = (sh) => { sh.vertexShader = `attribute vec4 gait;\n${HEAD_SHADER.pars}${sh.vertexShader}`.replace('#include <beginnormal_vertex>', HEAD_SHADER.normal).replace('#include <begin_vertex>', `#include <begin_vertex>
  { float two = step(gait.w, 0.0), len = abs(gait.w), low = clamp((gait.z - position.y) / gait.z, 0.0, 1.0), leg = low * low * (3.0 - 2.0 * low) * mix(1.0 - smoothstep(0.38, 0.46, abs(position.x) / len), 1.0, two);
    float across = mix(position.x > -0.04 * len ? 1.0 : -1.0, 1.0, two) * (position.z > 0.0 ? 1.0 : -1.0), p = gait.x + (across > 0.0 ? 0.0 : 3.14159265); transformed.x += sin(p) * gait.y * leg * gait.z * 0.42; transformed.y += max(0.0, cos(p)) * gait.y * leg * gait.z * 0.2; }
  ${HEAD_SHADER.place}`); }; return m; };
const HIP = { cow: 0.62, sheep: 0.36, goat: 0.38, pig: 0.28, horse: 0.78, hen: 0.15, donkey: 0.55, unicorn: 0.78, duck: 0.1, goose: 0.2, bees: 1 };
const LIKE = { tree: 'appletree', bush: 'strawberries', vine: 'grapevine', root: 'carrots', crop: 'cabbages' };
const drawnHigh = (crop) => CROPS[crop]?.high || 4.2 * (CROPS[crop]?.tall || 0.8);

export function createFarmstead({ at, high, turn }) {
  const group = new THREE.Group(), solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), beast = stepping(), went = new Map(), green = plantMaterial(), plots = new Map(), yards = new Map(), herd = new Map();
  const drop = (m, key) => { const q = m.get(key); if (!q) return; group.remove(q.set); q.set.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); m.delete(key); };
  const world = (f, u, v) => { const [x, z] = at(f.x + u, f.y + v); return [x, high(x, z), z]; };
  // the earth, in ridges that follow the ground
  const earth = (f) => { const rows = Math.max(3, Math.round(f.d / 0.8)), nv = rows * 2, nu = 12, p = [], col = [], ix = [], ridge = f.state === 'bare' ? 0.03 : 0.13, base = new THREE.Color(f.state === 'bare' ? '#8a6d4b' : '#5a3d28'), c = new THREE.Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const edge = !i || !j || i === nu || j === nv, [x, y, z] = world(f, (i / nu - 0.5) * f.w, (j / nv - 0.5) * f.d); p.push(x, y + (edge ? -0.1 : 0.1 + (j % 2 ? ridge : 0)), z); c.copy(base).multiplyScalar((j % 2 ? 1.08 : 0.86) * (0.92 + hash(i, j) * 0.16)); col.push(c.r, c.g, c.b); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const field = (f, near) => {
    const set = new THREE.Group(), soil = new THREE.Mesh(earth(f), solid); soil.userData.own = true; soil.receiveShadow = true; set.add(soil);
    const own = isOwnCrop(f.crop) && f.state === 'sown' ? ownField(f, world, hash, num(f.id)) : null, crop = own || !isOwnCrop(f.crop) ? f.crop : LIKE[OWN.get(f.crop)?.what] || 'carrots'; own?.forEach((m) => set.add(m)); // (its model can't be had: something like it)
    if (f.state === 'sown' && !own && CROPS[crop]) {
      const t = CROPS[crop], trees = isTree(crop) || crop === 'beanstalk', { look, size } = youngOf([crop, t.bark, t.leaf], Math.max(0.05, Math.round(f.grown * 10) / 10)), name = plantName(look), geo = PLANTS[name](near && !trees ? 'mid' : false); geo.computeBoundingBox(); const tall = geo.boundingBox.max.y || 1, wide = Math.max(0.1, geo.boundingBox.max.x - geo.boundingBox.min.x), full = look[0] === 'sprouts' ? CROPS.sprouts.high : drawnHigh(crop), s = (full / tall) * size, rows = trees ? Math.max(1, Math.floor(f.d / 4)) : Math.max(3, Math.round(f.d / 0.8)), gap = trees ? 4 : Math.max(0.55, Math.min(1.1, wide * (drawnHigh(crop) / tall) * 0.85)), n = Math.max(1, Math.floor((f.w - 0.8) / gap)), mesh = new THREE.InstancedMesh(geo, green, rows * n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3(); let i = 0;
      for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) { const h = hash(i, num(f.id)), h2 = hash(i * 3.1, 5), [x, y, z] = world(f, ((k + 0.5) / n - 0.5) * (f.w - 0.8) + (h - 0.5) * gap * 0.3, ((j + 0.5) / rows - 0.5) * f.d); M.compose(pos.set(x, y + 0.16, z), q.setFromAxisAngle(Y, t.row ? -turn() : h * 6.28), sc.setScalar(s * (0.86 + h2 * 0.28))); mesh.setMatrixAt(i++, M); }
      mesh.userData.own = true; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; set.add(mesh);
    }
    return set;
  };
  // posts and rails round a paddock, a trough and some hay
  const yard = (f) => {
    const wood = '#8a6a48', list = [], bar = (a, b, r, c = wood) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, 6); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); list.push(tone(g, c)); }, W = f.w / 2, D = f.d / 2, pts = [], side = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2)); for (let i = 0; i < n; i++) pts.push(world(f, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)); };
    side(-W, -D, W, -D); side(W, -D, W, D); side(W, D, -W, D); side(-W, D, -W, -D); pts.forEach(([x, y, z], i) => { const [X, Y, Z] = pts[(i + 1) % pts.length]; bar([x, y - 0.3, z], [x, y + 1.15, z], 0.06, '#77593b'); for (const h of [0.45, 0.95]) bar([x, y + h, z], [X, Y + h, Z], 0.035); });
    const a = -turn(), [x, y, z] = world(f, -W + 2, -D + 0.9), box = (w, h, d, u, v, o, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(u, v, o); g.rotateY(a); g.translate(x, y, z); list.push(tone(g, c)); }; box(1.8, 0.4, 0.6, 0, 0.3, 0, '#7a5b3c'); if (f.feed > 0.15) box(1.6, 0.16, 0.42, 0, 0.5, 0, '#d8b65a');
    const geo = mergeGeometries(list); list.forEach((g) => g.dispose()); const m = new THREE.Mesh(geo, solid); m.userData.own = true; m.castShadow = m.receiveShadow = true; const set = new THREE.Group(); set.add(m); return set;
  };
  // where an animal is at a moment: it grazes for a while, then ambles on
  const spot = (b, p, t, row = 0) => { if (KINDS[b.k].still) return { u: -p.w / 2 + 1.3 + (row % 12) * 1.5, v: p.d / 2 - 1.1 - Math.floor(row / 12) * 1.4, a: -Math.PI / 2 + (hash(row + 1) - 0.5) * 0.3, going: false }; const id = b.num ||= num(b.id) + 1, T = 17 + (id % 9), u = t / T + hash(id) * 9, i = Math.floor(u), f = u - i, k = KINDS[b.k], m = k.long * 0.55 + 0.3, go = (n) => [(hash(id, n) - 0.5) * (p.w - m * 2), (hash(id * 1.7, n) - 0.5) * (p.d - m * 2)], a = go(i), c = go(i + 1), far = Math.hypot(c[0] - a[0], c[1] - a[1]), need = Math.min(0.85, far / 0.55 / T), s = Math.min(1, f / need), e = s * s * (3 - 2 * s), q = go(i - 1), was = Math.atan2(a[1] - q[1], a[0] - q[0]), to = Math.atan2(c[1] - a[1], c[0] - a[0]), d = ((to - was + Math.PI * 3) % (Math.PI * 2)) - Math.PI, w = Math.min(1, f / (need * 0.18)); return { u: a[0] + (c[0] - a[0]) * e, v: a[1] + (c[1] - a[1]) * e, a: was + d * w, going: s < 1 }; };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), pos = new THREE.Vector3(), one = new THREE.Vector3();
  return {
    group,
    // the fields and paddocks as they are now · near: the eye is close · ground: a word that changes with the land · → whether anything was made anew
    lay(life, near, ground) {
      let any = false; const keep = (m, list, sig, make) => { const now = new Set(list.map((f) => f.id)); for (const k of [...m.keys()]) if (!now.has(k)) { drop(m, k); any = true; } for (const f of list) { const s = `${ground}|${f.x}|${f.y}|${f.w}|${f.d}|${sig(f)}`; if (m.get(f.id)?.s === s) continue; drop(m, f.id); const set = make(f); group.add(set); m.set(f.id, { s, set }); any = true; } };
      const fine = near && !isPlain(); keep(plots, life.fields, (f) => `${f.state}|${f.crop}|${Math.round(f.grown * 10)}|${fine}${isOwnCrop(f.crop) ? ownSig(f.crop) : ''}`, (f) => field(f, fine)); keep(yards, life.pens, (f) => f.feed > 0.15, yard); return any;
    },
    // t: seconds · eye: { x, y, z } in metres · shadow(x, y, z, r, long, turn)
    herd(life, t, eye, shadow, seen) {
      for (const h of herd.values()) h.count = 0; const about = life.people ? life.people.filter((o) => !o.act?.in).map((o) => { const [x, z] = at(o.x, o.y); return [x, high(x, z) + 1.5, z]; }) : [], hour = life.env?.hour; about.push([eye.x, eye.y, eye.z]); const lim = byDetail(0, 22, 45); let close = 0; const rows = new Map(); // (hives stand in a row along the fence)
      for (const b of life.beasts) {
        const p = life.pens.find((f) => f.id === b.pen); if (!p) continue; if (KINDS[b.k].still) { b.num ||= num(b.id) + 1; rows.set(p.id, (rows.get(p.id) ?? -1) + 1); } const s = spot(b, p, t, rows.get(p.id)), [x, z] = at(p.x + s.u, p.y + s.v), y = high(x, z) + 0.06, far = Math.hypot(x - eye.x, y - eye.y, z - eye.z), grown = isGrown(b), peck = PECKS.has(b.k), little = peck && !grown, fine = close < 14 && far < lim; if (fine) close++; const key = !fine ? `~${b.k}` : little ? `${b.k}:young` : b.s === 'm' && (b.k === 'hen' || b.k === 'duck') ? `${b.k}:m` : b.k === 'bees' ? `bees:${['', 'two', 'three'][b.num % 3]}` : `${b.k}:`; if (far > 700 || (peck && far > 220)) continue;
        let m = herd.get(key); if (!m) { m = new THREE.InstancedMesh((key[0] === '~' ? plainAnimal(b.k) : animalShape(...key.split(':'))).clone(), beast, 64); m.geometry.setAttribute('gait', new THREE.InstancedBufferAttribute(new Float32Array(256), 4)); m.geometry.setAttribute('gaze', new THREE.InstancedBufferAttribute(new Float32Array(256), 4)); m.frustumCulled = false; m.count = 0; herd.set(key, m); group.add(m); }
        const k = little && fine ? 1 : grown ? 1 : 0.42 + 0.5 * Math.min(1, b.age / KINDS[b.k].grown), a = -(s.a + turn()), bob = s.going ? Math.sin(t * 7 + b.num) * 0.012 * KINDS[b.k].long : 0; M.compose(pos.set(x, y + Math.abs(bob), z), q.setFromEuler(e.set(0, a, s.going ? bob : 0)), one.setScalar(k * (0.94 + hash(b.num, 3) * 0.12))); const long = KINDS[b.k].long; let w = went.get(b.id); if (!w) went.set(b.id, w = { x, z, p: b.num, on: 0 }); const gone = Math.hypot(x - w.x, z - w.z); w.x = x; w.z = z; w.p = (w.p + (Math.min(gone, long * 0.3) / (long * k * (peck ? 0.7 : 0.62))) * Math.PI * 2) % (Math.PI * 200); w.on += ((gone > 1e-4 ? 1 : 0) - w.on) * 0.18;
        if (m.count < 64) { m.geometry.attributes.gait.setXYZW(m.count, w.p, w.on, HIP[b.k], peck ? -long : long); const size = KINDS[b.k].long * k, to = far < 90 ? nearestTo(x + Math.cos(a) * size * 0.4, y + size * 0.6, z - Math.sin(a) * size * 0.4, a, about) : null, g = KINDS[b.k].still ? [0, 0, 0, 0] : gazeOf(w, heedOf(b, { t, going: s.going, to, hour, feed: p.feed > 0.05, grown }), t, peck); m.geometry.attributes.gaze.setXYZW(m.count, ...g); m.setMatrixAt(m.count++, M); } shadow(x, y, z, KINDS[b.k].long * 0.26 * k, 1.9, a); seen?.(b, x, y + KINDS[b.k].long * 0.6, z, far);
      }
      for (const m of herd.values()) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.gait.needsUpdate = m.geometry.attributes.gaze.needsUpdate = true; } if (went.size > 200) went.clear();
    },
    dispose() { for (const k of [...plots.keys()]) drop(plots, k); for (const k of [...yards.keys()]) drop(yards, k); herd.forEach((m) => { m.geometry.dispose(); m.dispose(); }); herd.clear(); solid.dispose(); beast.dispose(); green.dispose(); },
  };
}
