import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPiece, buildPlan, createPaints, freeShapes } from './index';
import { PIECES } from './pieces';
import { PLAN, planPiece, planSize } from './planPieces';

// what there is a picture of; furniture of the floorplan maker is 'plan:' and its name
export const THUMBS = [...Object.keys(PIECES).filter((k) => PIECES[k].group), ...Object.keys(PLAN).map((q) => `plan:${q}`)];

// Little pictures of every piece, in the room's own colours. They are drawn a
// few at a time so the room keeps moving; `onDraw(key, url)` gets each one.
//   list: which ones · want(): the ones to draw first, asked for again as it goes
export function drawThumbs(tones, onDraw, list = THUMBS, want = null) {
  let live = true, raf = 0; const S = 144, renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(S, S, false); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), envScene = new RoomEnvironment(), env = pm.fromScene(envScene, 0.04).texture; scene.environment = env; scene.environmentIntensity = 0.55; pm.dispose();
  const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(2, 3, 3); scene.add(sun); const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 50), paints = createPaints(), todo = [...list];
  const end = () => { if (!live) return; live = false; cancelAnimationFrame(raf); freeShapes(); paints.dispose(); env.dispose(); envScene.dispose?.(); renderer.dispose(); renderer.forceContextLoss(); };
  const next = () => {
    if (!live) return;
    for (let i = 0; i < 3 && todo.length; i++) {
      const now = want?.(), first = now ? todo.findIndex((x) => now.includes(x)) : -1, k = todo.splice(Math.max(0, first), 1)[0], q = k.startsWith('plan:') && k.slice(5), it = q && { q, w: planSize(q)[0], d: planSize(q)[1], p: [0, 0, 0] }, P = q ? planPiece(it) : PIECES[k], g = q ? buildPlan(it, { high: 2.7, open: true }, tones, paints) : buildPiece(k, {}, tones, paints); g.children.filter((m) => m.userData.loose).forEach((m) => g.remove(m)); scene.add(g); const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2, wall = P.put === 'wall', d = new THREE.Vector3(wall ? 0.25 : 0.55, P.put === 'flat' ? 1.6 : wall ? 0.1 : 0.42, 1).normalize();
      camera.position.copy(c).addScaledVector(d, (r / Math.sin((13 * Math.PI) / 180)) * 1.02); camera.lookAt(c); renderer.render(scene, camera); onDraw(k, renderer.domElement.toDataURL('image/png')); scene.remove(g);
    }
    if (todo.length) raf = requestAnimationFrame(next); else end();
  };
  raf = requestAnimationFrame(next); return end;
}

// The same for furniture lent by other rooms; those rooms are made one at a time.
// A room nothing has been taken from is let go of again as soon as its pictures are done, so only one is there at a time.
//   next(): the pieces of one room to draw now, [{ from, q, put }], or null when all are done · lenders: see donors.js
export function drawLent(lenders, next, onDraw) {
  let live = true; const S = 144, renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(S, S, false); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), envScene = new RoomEnvironment(), env = pm.fromScene(envScene, 0.04).texture; scene.environment = env; scene.environmentIntensity = 0.6; pm.dispose();
  const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(2, 3, 3); scene.add(sun); const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 80);
  const end = () => { if (!live) return; live = false; env.dispose(); envScene.dispose?.(); renderer.dispose(); renderer.forceContextLoss(); };
  (async () => {
    for (let list = next(); live && list; list = next()) { const { from } = list[0]; try { const e = await lenders.get(from, true); for (const x of list) {
      if (!live) return; const t = e && lenders.twin(e, x.q); if (!t) { onDraw(`${x.from} ${x.q}`, ''); continue; } t.lights.forEach((l) => { l.visible = false; });
      scene.add(t.group); const c = t.box.getCenter(new THREE.Vector3()), r = t.box.getSize(new THREE.Vector3()).length() / 2, wall = x.put === 'wall', d = new THREE.Vector3(wall ? 0.25 : 0.5, x.put === 'flat' ? 1.6 : wall ? 0.1 : 0.36, 1).normalize(); camera.position.copy(c).addScaledVector(d, (r / Math.sin((13 * Math.PI) / 180)) * 1.02); camera.lookAt(c); renderer.render(scene, camera); onDraw(`${x.from} ${x.q}`, renderer.domElement.toDataURL('image/png')); scene.remove(t.group); t.free(); await new Promise((done) => { setTimeout(done, 12); });
    } } finally { lenders.drop(from); } }
    end();
  })().catch((err) => { console.warn('no small pictures', err); end(); });
  return end;
}
