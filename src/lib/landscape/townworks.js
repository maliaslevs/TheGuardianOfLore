import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { atNewDetail } from '@/lib/detailSetting';
import { settlementModel } from './settlement';

// What a town builds by itself as it grows (see lib/life/grow.js): the houses that stand, those still being built, and the cart of
// a merchant on the way out. Everything is in metres about the town's middle, as in farmstead.js.
const tone = (g, c) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k); const n = q.attributes.position.count, a = new Float32Array(n * 3), v = new THREE.Color(c); for (let i = 0; i < n; i++) v.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const box = (w, h, d, x, y, z, c, ry = 0) => tone(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c), one = (list) => { const g = mergeGeometries(list); list.forEach((q) => q.dispose()); return g; };
const WOOD = '#9a7449', DARK = '#6f5133', STONE = '#9c958a';

// a house as the town maps draw it, all by itself, its middle over 0
const shapes = new Map(); atNewDetail(() => { shapes.forEach((g) => g.dispose()); shapes.clear(); });
// a barn: boarded walls, a roof that breaks half way up, and a great door with its white cross, looking towards +z
const PAINT = ['#8f3b2c', '#7d5a3c', '#6f3a30', '#8a7a62'];
export function barn({ w: W, d: D, v = 0 }) {
  const red = PAINT[v % 4], white = '#ece5d6', roof = '#57504a', list = [], H = 3.1, up = [[-D / 2, H], [-D * 0.33, H + 1.75], [0, H + 2.7], [D * 0.33, H + 1.75], [D / 2, H]];
  list.push(box(W + 0.3, 0.5, D + 0.3, 0, 0.1, 0, STONE), box(W, H, D, 0, H / 2 + 0.2, 0, red)); const gable = new THREE.Shape(); up.forEach(([z, y], i) => (i ? gable.lineTo(z, y + 0.15) : gable.moveTo(z, y + 0.15))); gable.closePath();
  const end = (x) => tone(new THREE.ExtrudeGeometry(gable, { depth: 0.12, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x, 0, 0), red); list.push(end(W / 2), end(-W / 2 + 0.12));
  for (let i = 1; i < up.length; i++) { const [az, ay] = up[i - 1], [bz, by] = up[i], l = Math.hypot(bz - az, by - ay) + 0.24, g = new THREE.BoxGeometry(W + 0.9, 0.13, l); g.rotateX(-Math.atan2(by - ay, bz - az)); g.translate(0, (ay + by) / 2 + 0.24, (az + bz) / 2 + (i === 1 ? -0.07 : i === 4 ? 0.07 : 0)); list.push(tone(g, i % 3 === 1 ? roof : '#625a53')); }
  for (let i = 0; i <= Math.round(W / 0.55); i++) { const x = -W / 2 + (i * W) / Math.round(W / 0.55); for (const s of [-1, 1]) list.push(box(0.05, H, 0.05, x, H / 2 + 0.2, s * D / 2, '#5f2a21')); }
  for (const x of [-W / 2, W / 2]) for (const s of [-1, 1]) list.push(box(0.2, H, 0.2, x, H / 2 + 0.2, s * D / 2, white));
  for (const s of [-1, 1]) { const x = s * 0.88; list.push(box(1.7, 2.6, 0.1, x, 1.55, D / 2 + 0.07, '#7a3325')); for (const [a, b2, c, d2] of [[1.7, 0.13, 0, 1.22], [1.7, 0.13, 0, -1.22], [0.13, 2.6, 0.78, 0], [0.13, 2.6, -0.78, 0]]) list.push(box(a, b2, 0.06, x + c, 1.55 + d2, D / 2 + 0.14, white)); for (const t of [1, -1]) list.push(tone(new THREE.BoxGeometry(0.11, 2.8, 0.05).rotateZ(t * 0.57).translate(x, 1.55, D / 2 + 0.13), white)); }
  for (const s of [-1, 1]) { const x = s * (W / 2 + 0.03); list.push(box(0.08, 1.2, 1.3, x, H + 1.1, 0, '#2f2722')); for (const [y, z, h, d2] of [[0.62, 0, 0.12, 1.5], [-0.62, 0, 0.12, 1.5], [0, 0.7, 1.3, 0.12], [0, -0.7, 1.3, 0.12]]) list.push(box(0.12, h, d2, x, H + 1.1 + y, z, white)); list.push(box(0.12, 0.16, 0.16, x + s * 0.6, H + 2.35, 0, DARK), box(1.3, 0.14, 0.14, x + s * 0.2, H + 2.5, 0, DARK)); for (const z of [-2.1, 2.1]) list.push(box(0.08, 0.9, 0.8, x, 1.9, z, '#cfd9da'), box(0.1, 0.08, 1, x, 2.38, z, white), box(0.1, 0.08, 1, x, 1.42, z, white)); }
  for (const x of [-W * 0.34, W * 0.34]) list.push(box(0.9, 0.9, 0.08, x, 1.95, D / 2 + 0.03, '#cfd9da'), box(1.1, 0.09, 0.1, x, 2.44, D / 2 + 0.05, white), box(1.1, 0.09, 0.1, x, 1.46, D / 2 + 0.05, white));
  for (const [x, z, q] of [[W / 2 + 1.1, D * 0.2, 0.1], [W / 2 + 1.1, D * 0.42, 1.5]]) list.push(tone(new THREE.CylinderGeometry(0.55, 0.55, 1, 18).rotateX(Math.PI / 2).rotateY(q).translate(x, 0.55, z), '#d2b15c')); return one(list);
}
function shapeOf(w) {
  const key = `${w.s}|${w.v}|${w.size}`; if (shapes.has(key)) return shapes.get(key); if (w.s === 'barn') { const g = barn(w); g.computeBoundingBox(); shapes.set(key, g); return g; }
  const doc = { v: 2, base: 'grass', seed: key, strokes: [], stamps: [{ id: 1, stampId: w.s, x: 400, y: 300, size: w.size * 4, rot: 0, seed: key, variant: w.v }] };
  const { geo } = settlementModel({ id: key, seed: key, width: 800, height: 600, canvas_data: JSON.stringify(doc) }, 'town', [], null, true), list = Object.values(geo).filter((g) => g?.attributes?.position?.count).map((g) => { const q = new THREE.BufferGeometry(), src = g.index ? g.toNonIndexed() : g; for (const k of ['position', 'normal', 'color']) q.setAttribute(k, src.attributes[k].clone()); return q; });
  const made = one(list); Object.values(geo).forEach((g) => g?.dispose?.()); made.computeBoundingBox(); shapes.set(key, made); return made;
}
// poles, planks and what lies about while something is being built
function scaffold(w, tall) {
  const list = [], W = w.w / 2 + 0.7, D = w.d / 2 + 0.7, n = Math.max(2, Math.round(w.w / 3)), decks = Math.max(1, Math.round(tall / 2.2));
  for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) list.push(box(0.09, tall + 0.9, 0.09, -W + (i * 2 * W) / n, (tall + 0.5) / 2, s * D, DARK)); for (let j = 1; j <= decks; j++) { const y = (j * tall) / decks - 0.4; list.push(box(W * 2, 0.06, 0.5, 0, y, s * (D - 0.2), WOOD), box(W * 2, 0.05, 0.05, 0, y + 0.85, s * D, DARK)); } }
  for (let j = 0; j < 5; j++) list.push(tone(new THREE.CylinderGeometry(0.14, 0.14, 3, 7).rotateZ(Math.PI / 2).translate(-W - 1.9, 0.14 + (j > 2 ? 0.25 : 0), -0.9 + (j > 2 ? j - 3 + 0.5 : j) * 0.3), WOOD)); for (let j = 0; j < 7; j++) list.push(box(0.45, 0.3, 0.32, W + 1 + (j % 3) * 0.5, 0.15 + (j > 5 ? 0.3 : 0), 0.4 + Math.floor((j % 6) / 3) * 0.4, STONE, j * 0.13));
  return one(list);
}
const footing = (w) => one([[w.w, 0.45, 0, w.d / 2], [w.w, 0.45, 0, -w.d / 2], [0.45, w.d, w.w / 2, 0], [0.45, w.d, -w.w / 2, 0]].map(([a, b, x, z]) => box(a, 0.9, b, x, -0.2, z, STONE)));
function cartShape() {
  const list = [box(1.7, 0.08, 1, 0, 0.72, 0, WOOD)]; for (const s of [-1, 1]) { list.push(box(1.7, 0.36, 0.05, 0, 0.92, s * 0.5, DARK), box(0.05, 0.36, 1, s * 0.85, 0.92, 0, DARK), box(1.5, 0.06, 0.06, 1.5, 0.78, s * 0.36, DARK), tone(new THREE.TorusGeometry(0.42, 0.05, 6, 20).translate(-0.1, 0.46, s * 0.62), DARK)); for (let i = 0; i < 3; i++) list.push(tone(new THREE.BoxGeometry(0.8, 0.05, 0.04).rotateZ((i * Math.PI) / 3).translate(-0.1, 0.46, s * 0.62), WOOD)); }
  list.push(tone(new THREE.SphereGeometry(0.33, 10, 8).scale(1, 0.85, 0.9).translate(-0.4, 1.05, 0.12), '#cbb486'), tone(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 0.85, 0.9).translate(0.15, 1.02, -0.15), '#b99d6b'), box(0.45, 0.4, 0.45, 0.5, 0.98, 0.16, '#8a6238', 0.2)); return one(list);
}

// at(x, y): from a spot on the town's own map to [x, z] · high(x, z): the ground there · turn(), scale(): of the whole town
export function createTownworks({ at, high, turn, scale }) {
  const group = new THREE.Group(), solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), up = new Map(); let cart = null; group.name = 'townworks';
  // walls that are only there up to a height
  const rising = () => { const top = { value: 0 }, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uTop = top; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTop; varying float vUp;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vUp > uTop) discard;'); }; m.customProgramCacheKey = () => 'rising'; return { m, top }; };
  const drop = (id) => { const q = up.get(id); if (!q) return; group.remove(q.set); q.own.forEach((o) => o.dispose()); up.delete(id); };
  return {
    group,
    // sig: changes when the ground or the town moved → whether anything was drawn anew
    lay(life, sig) {
      let laid = false; const works = life.works || []; for (const id of [...up.keys()]) if (!works.some((w) => w.id === id)) { drop(id); laid = true; }
      for (const w of works) {
        const done = w.done >= 1, key = `${sig}|${w.x}|${w.y}|${w.turn}|${w.s}|${done}`; let q = up.get(w.id);
        if (q?.key !== key) {
          drop(w.id); const [x, z] = at(w.x, w.y), set = new THREE.Group(), k = scale(), geo = shapeOf(w), tall = geo.boundingBox.max.y; q = { key, set, own: [], tall }; set.position.set(x, high(x, z), z); set.rotation.y = -(w.turn + turn()); set.scale.setScalar(k);
          if (done) set.add(new THREE.Mesh(geo, solid)); else { const r = rising(), poles = scaffold(w, Math.min(tall, 5.5)), foot = footing(w); q.top = r.top; q.own.push(r.m, poles, foot); set.add(new THREE.Mesh(geo, r.m), new THREE.Mesh(poles, solid), new THREE.Mesh(foot, solid)); set.children[0].userData.part = true; }
          set.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.part; o.receiveShadow = true; o.frustumCulled = false; } }); group.add(set); up.set(w.id, q); laid = true;
        }
        if (q.top) q.top.value = w.done < 0.08 ? -9 : q.tall * Math.min(1, (w.done - 0.05) / 0.9);
      } return laid;
    },
    // a merchant sets out, a cart behind them · null: nobody does
    cart(p) { if (!p) { if (cart) cart.visible = false; return; } if (!cart) { cart = new THREE.Mesh(cartShape(), solid); cart.castShadow = true; cart.frustumCulled = false; group.add(cart); } cart.visible = true; cart.position.set(p.x - Math.sin(p.face) * 2, high(p.x - Math.sin(p.face) * 2, p.z - Math.cos(p.face) * 2), p.z - Math.cos(p.face) * 2); cart.rotation.y = p.face - Math.PI / 2; },
    dispose() { [...up.keys()].forEach(drop); cart?.geometry.dispose(); solid.dispose(); },
  };
}
