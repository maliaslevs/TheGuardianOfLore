import * as THREE from 'three';
import { clone as copyOf } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';

// What a universe shows through its door in the Akashic Records, kept with the universe as text (portal_view):
//   { pic: 'place' | 'cover' | 'own', src } the picture behind · scene: { m, src, fmt, n, w, t, x, y, z } a 3D model before it
//   (m: its CharacterAsset · w: how wide, in metres · t: turned, in degrees · x, y: moved to the right and up · z: how far behind the door)
const num = (v, lo, hi, usual) => { const n = Number(v); return Number.isFinite(n) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, n)) : usual; }, text = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : '');
export const SCENE = { w: [0.5, 40, 6], t: [-180, 180, 0], x: [-10, 10, 0], y: [-6, 6, 0], z: [0.3, 25, 0.8] };
export function parseView(kept) {
  let v = kept; if (typeof v === 'string') try { v = JSON.parse(v); } catch { v = null; } if (!v || typeof v !== 'object') return {};
  const out = {}, s = v.scene; if (v.pic === 'place' || v.pic === 'cover') out.pic = v.pic; else if (v.pic === 'own' && text(v.src, 2000)) Object.assign(out, { pic: 'own', src: text(v.src, 2000) });
  if (s && typeof s === 'object' && text(s.src, 2000)) out.scene = { m: text(s.m), src: text(s.src, 2000), fmt: text(s.fmt, 8) || 'glb', n: text(s.n, 120), ...Object.fromEntries(Object.entries(SCENE).map(([k, [lo, hi, usual]]) => [k, num(s[k], lo, hi, usual)])) };
  return out;
}
export const viewText = (v) => { const p = parseView(v); return p.pic || p.scene ? JSON.stringify(p) : ''; };
/** Which picture is behind the door: the one chosen, or else the cover if there is one */
export const pictureOf = (view, u) => (view.pic === 'own' ? view.src : view.pic === 'place' ? '' : u.cover_image || '');

// ── the 3D scenes ── Each is set down behind its door in a world of its own, which only the door looks into: at any time
// the door nearest to you is alive, drawn anew with every picture, and the others show the still picture made of them.
const EYE = 3.6, DEEP = 1.25, STILL = [512, 768]; // from where the still picture is made · how far behind the door it hangs (see `at` in hall.js) · its size
export function createVistas() {
  const scene = new THREE.Scene(), shots = new Set(); let live = null, dead = false;
  const sun = new THREE.DirectionalLight('#fff0dc', 1.5), back = new THREE.DirectionalLight('#a9c0ff', 0.45), sky = new THREE.HemisphereLight('#c4d2ff', '#4a3a34', 0.5); sun.position.set(2.5, 4, 3); back.position.set(-3, 2, -4); const lamps = new THREE.Group(); lamps.add(sun, back, sky, sun.target, back.target); lamps.matrixAutoUpdate = false; scene.add(lamps);
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), black = new THREE.Color(0), kept = new THREE.Color();
  const only = (v) => { scene.children.forEach((o) => { o.visible = o === lamps || o === v.root; }); lamps.matrix.copy(v.door); lamps.matrixWorldNeedsUpdate = true; };
  const draw = (renderer, camera, to, env) => { const was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, clears = renderer.autoClear; renderer.getClearColor(kept); renderer.shadowMap.autoUpdate = false; scene.environment = env || null; renderer.setRenderTarget(to); renderer.setClearColor(black, 0); renderer.autoClear = true; renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(was); renderer.setClearColor(kept, alpha); renderer.autoClear = clears; renderer.shadowMap.autoUpdate = auto; };
  return {
    /** s: a scene (see above) · door: the matrix of its door → { root, place(s), shot, dispose } */
    async open(s, door) {
      const { object } = await loadCharacterMesh({ id: s.m || s.src, file_uri: s.src, format: s.fmt }); const own = copyOf(object), root = new THREE.Group(), box = new THREE.Box3().setFromObject(own), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), base = door.clone(); // (shared with the rest of the app: a copy that uses the same shapes)
      own.traverse((o) => { if (o.isLight) o.visible = false; o.castShadow = o.receiveShadow = false; o.frustumCulled = !o.isSkinnedMesh; }); const wrap = new THREE.Group(); own.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)); wrap.add(own); root.add(wrap); root.matrixAutoUpdate = false; root.matrix.copy(base); scene.add(root);
      const v = { root, door: base, shot: target(...STILL), stale: true, far: 99, place(q) { const a = (q.t * Math.PI) / 180, W = size.x * Math.abs(Math.cos(a)) + size.z * Math.abs(Math.sin(a)), D = size.x * Math.abs(Math.sin(a)) + size.z * Math.abs(Math.cos(a)), k = q.w / Math.max(W, D, 0.0001); wrap.scale.setScalar(k); wrap.rotation.y = a; wrap.position.set(q.x, q.y, -q.z - 0.3 - (D * k) / 2); root.updateMatrixWorld(true); v.stale = true; }, dispose() { scene.remove(root); v.shot.dispose(); shots.delete(v); } };
      v.place(s); shots.add(v); if (dead) v.dispose(); return v;
    },
    /** The still picture, once after each change */
    still(renderer, v, env) {
      if (!v.stale) return; v.stale = false; const cam = new THREE.PerspectiveCamera(), n = 0.1, h = 3.2 * (1 + DEEP * 0.2), w = h * 0.6667, k = n / (EYE + DEEP), y0 = -DEEP * 0.3 - 1.6; cam.projectionMatrix.makePerspective((-w / 2) * k, (w / 2) * k, (y0 + h) * k, y0 * k, n, 200); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.matrixAutoUpdate = false; cam.matrix.copy(v.door).multiply(new THREE.Matrix4().makeTranslation(0, 1.6, EYE)); cam.updateMatrixWorld(true); only(v); draw(renderer, cam, v.shot, env);
    },
    /** What is seen of it now, from where one stands → the picture, as large as the screen */
    look(renderer, v, camera, env, size) { const w = Math.max(64, Math.round(size.x * 0.8)), h = Math.max(64, Math.round(size.y * 0.8)); if (!live) live = target(w, h); else if (live.width !== w || live.height !== h) live.setSize(w, h); only(v); draw(renderer, camera, live, env); return live.texture; },
    dispose() { dead = true; [...shots].forEach((v) => v.dispose()); live?.dispose(); live = null; },
  };
}
export const STILL_DEEP = DEEP;
