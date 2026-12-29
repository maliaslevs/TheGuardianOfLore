import * as THREE from 'three';
import { clone as copyOf } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { landAt, PLACE_LIST } from './visions';

// What a universe shows through its door in the Akashic Records, kept with the universe as text (portal_view):
//   { pic: 'place' | 'cover' | 'own', src } the picture behind · place: { p, s, light, air, hue, sat, lum } the painted place, if it is not simply the theme's
//   (p: which, or else the theme's · s: which version of it, or else the universe's own · light, air: see LIGHTS and AIRS · hue: colours turned, in degrees · sat, lum: how strong and bright) · scene: { m, src, fmt, n, w, t, x, y, z } a 3D model before it
//   (m: its CharacterAsset · w: how wide, in metres · t: turned, in degrees · x, y: moved to the right and up · z: how far behind the door)
const num = (v, lo, hi, usual) => { const n = Number(v); return Number.isFinite(n) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, n)) : usual; }, text = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : '');
export const SCENE = { w: [0.5, 40, 6], t: [-180, 180, 0], x: [-10, 10, 0], y: [-6, 6, 0], z: [0.3, 25, 0.8] };
export const LIGHTS = [['', 'As painted'], ['dawn', 'Dawn'], ['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']], AIRS = [['', 'Nothing more'], ['snow', 'Snow'], ['petals', 'Petals'], ['leaves', 'Leaves'], ['fireflies', 'Fireflies'], ['mist', 'Mist']];
export const PLACE = { hue: [-180, 180, 0], sat: [0, 2, 1], lum: [0.5, 1.5, 1] };
const among = (list, v) => (list.some(([k]) => k && k === v) ? v : '');
/** Only what differs from the theme's own place · null: nothing does */
const parsePlace = (q) => {
  if (!q || typeof q !== 'object') return null; const out = {}, s = Math.round(num(q.s, 0, 9999, 0)), p = among(PLACE_LIST, q.p), light = among(LIGHTS, q.light), air = among(AIRS, q.air); if (p) out.p = p; if (s) out.s = s; if (light) out.light = light; if (air) out.air = air;
  for (const [k, [lo, hi, usual]] of Object.entries(PLACE)) { const v = num(q[k], lo, hi, usual); if (v !== usual) out[k] = v; } return Object.keys(out).length ? out : null;
};
export function parseView(kept) {
  let v = kept; if (typeof v === 'string') try { v = JSON.parse(v); } catch { v = null; } if (!v || typeof v !== 'object') return {};
  const out = {}, s = v.scene; if (v.pic === 'place' || v.pic === 'cover') out.pic = v.pic; else if (v.pic === 'own' && text(v.src, 2000)) Object.assign(out, { pic: 'own', src: text(v.src, 2000) });
  const place = parsePlace(v.place); if (place) out.place = place;
  if (s && typeof s === 'object' && text(s.src, 2000)) out.scene = { m: text(s.m), src: text(s.src, 2000), fmt: text(s.fmt, 8) || 'glb', n: text(s.n, 120), ...Object.fromEntries(Object.entries(SCENE).map(([k, [lo, hi, usual]]) => [k, num(s[k], lo, hi, usual)])) };
  return out;
}
export const viewText = (v) => { const p = parseView(v); return p.pic || p.scene || p.place ? JSON.stringify(p) : ''; };
/** Which picture is behind the door: the one chosen, or else the cover if there is one */
export const pictureOf = (view, u) => (view.pic === 'own' ? view.src : view.pic === 'place' ? '' : u.cover_image || '');

// ── the 3D scenes ── Each is set down behind its door in a world of its own, which only the door looks into: at any time
// the few doors nearest to you are alive, drawn anew with every picture, and the others show the still picture made of them.
const EYE = 3.6, DEEP = 1.25, HIGH = 3.2 * (1 + DEEP * 0.2), STILL = [512, 768]; // from where the still picture is made · how far behind the door it hangs (see `at` in hall.js) · its size
export function createVistas() {
  const scene = new THREE.Scene(), shots = new Set(); let live = null, dead = false;
  const sun = new THREE.DirectionalLight('#fff0dc', 1.5), back = new THREE.DirectionalLight('#a9c0ff', 0.45), sky = new THREE.HemisphereLight('#c4d2ff', '#4a3a34', 0.5); sun.position.set(2.5, 4, 3); back.position.set(-3, 2, -4); const lamps = new THREE.Group(); lamps.add(sun, back, sky, sun.target, back.target); lamps.matrixAutoUpdate = false; scene.add(lamps);
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), black = new THREE.Color(0), kept = new THREE.Color();
  const only = (v) => { scene.children.forEach((o) => { o.visible = o === lamps || o === v.root; }); lamps.matrix.copy(v.door); lamps.matrixWorldNeedsUpdate = true; };
  const draw = (renderer, camera, to, env) => { const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, clears = renderer.autoClear; renderer.getClearColor(kept); renderer.shadowMap.autoUpdate = false; scene.environment = env || null; renderer.setRenderTarget(to); renderer.setClearColor(black, 0); renderer.autoClear = true; renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(was); renderer.setClearColor(kept, alpha); renderer.autoClear = clears; renderer.shadowMap.autoUpdate = auto; };
  const card = new THREE.PlaneGeometry(1, 1), spot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), corner = new THREE.Vector4(); // the shadow under what stands there
  // only the part of the screen where that door is: → its rectangle in a picture of w by h, or all of it when one stands in the door
  const part = (o, camera, w, h) => { let l = 1, r = -1, b = 1, t = -1; for (const x of [-0.95, 0.95]) for (const y of [-0.15, 3.05]) { corner.set(x, y, 0, 1).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix); if (corner.w < 0.1) return [0, 0, w, h]; const X = corner.x / corner.w, Y = corner.y / corner.w; l = Math.min(l, X); r = Math.max(r, X); b = Math.min(b, Y); t = Math.max(t, Y); } const at = (v, n) => Math.max(0, Math.min(n, (v * 0.5 + 0.5) * n)), x = Math.floor(at(l, w)), y = Math.floor(at(b, h)); return [x, y, Math.max(1, Math.ceil(at(r, w)) - x), Math.max(1, Math.ceil(at(t, h)) - y)]; };
  return {
    /** s: a scene (see above) · door: the matrix of its door → { root, place(s), shot, dispose } */
    async open(s, door) {
      const { object } = await loadCharacterMesh({ id: s.m || s.src, file_uri: s.src, format: s.fmt }); const own = copyOf(object), root = new THREE.Group(), box = new THREE.Box3().setFromObject(own), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), base = door.clone(); // (shared with the rest of the app: a copy that uses the same shapes)
      own.traverse((o) => { if (o.isLight) o.visible = false; o.castShadow = o.receiveShadow = false; o.frustumCulled = !o.isSkinnedMesh; }); const wrap = new THREE.Group(); own.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)); wrap.add(own); const shade = new THREE.Mesh(card, new THREE.MeshBasicMaterial({ map: spot, transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.renderOrder = -1; root.add(wrap, shade); root.matrixAutoUpdate = false; root.matrix.copy(base); scene.add(root);
      const v = { root, door: base, shot: target(...STILL), stale: true, far: 99, place(q, lie) { const a = (q.t * Math.PI) / 180, W = size.x * Math.abs(Math.cos(a)) + size.z * Math.abs(Math.sin(a)), D = size.x * Math.abs(Math.sin(a)) + size.z * Math.abs(Math.cos(a)), k = q.w / Math.max(W, D, 0.0001); wrap.scale.setScalar(k); wrap.rotation.y = a; const z = q.z + 0.3 + (D * k) / 2, low = lie ? landAt(lie, z) : 0; wrap.position.set(q.x, low + q.y, -z); v.deep = z; v.back = z + (D * k) / 2; shade.visible = !!lie?.land && q.y < 1.5; shade.position.set(q.x, low + 0.012, -z); shade.scale.set(W * k * 1.3, D * k * 1.3, 1); shade.material.opacity = 0.55 * Math.max(0, 1 - Math.abs(q.y) / 1.5); root.updateMatrixWorld(true); v.stale = true; }, dispose() { scene.remove(root); shade.material.dispose(); v.shot.dispose(); shots.delete(v); } };
      v.place(s); shots.add(v); if (dead) v.dispose(); return v;
    },
    /** The still picture, once after each change */
    still(renderer, v, env) {
      if (!v.stale) return; v.stale = false; const cam = new THREE.PerspectiveCamera(), n = 0.1, h = HIGH, w = h * 0.6667, k = n / (EYE + DEEP), y0 = -DEEP * 0.3 - 1.6; cam.projectionMatrix.makePerspective((-w / 2) * k, (w / 2) * k, (y0 + h) * k, y0 * k, n, 200); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.matrixAutoUpdate = false; cam.matrix.copy(v.door).multiply(new THREE.Matrix4().makeTranslation(0, 1.6, EYE)); cam.updateMatrixWorld(true); only(v); draw(renderer, cam, v.shot, env);
    },
    /** What is seen of it now, from where one stands → the picture, as large as the screen (o: the door, for only there it is drawn) */
    look(renderer, v, camera, env, size, o) { const w = Math.max(64, Math.round(size.x * 0.8)), h = Math.max(64, Math.round(size.y * 0.8)); if (!live) live = target(w, h); else if (live.width !== w || live.height !== h) live.setSize(w, h); live.scissor.set(...part(o, camera, w, h)); live.scissorTest = true; only(v); draw(renderer, camera, live, env); return live.texture; },
    dispose() { dead = true; [...shots].forEach((v) => v.dispose()); card.dispose(); spot.dispose(); live?.dispose(); live = null; },
  };
}
export const STILL_DEEP = DEEP, STILL_EYE = EYE, STILL_HIGH = HIGH;
