import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createBench, lightFor, lookAtIt } from './bench';

// Draws small pictures of 3D models, one after the other so that the page keeps moving.
//   next() → the item to draw now, or null · onDraw(item, url or '' when it can't be drawn, { bones }) · get(): what more there is to know (see bench.js)
const S = 200, pause = () => new Promise((done) => { setTimeout(done, 4); });
export function createArtist({ next, onDraw, get }) {
  let live = true, going = false; const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(S, S, false); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04).texture, camera = new THREE.PerspectiveCamera(26, 1, 0.01, 100), bench = createBench(); pm.dispose(); room.dispose?.(); lightFor(scene, env);
  const close = () => { bench.dispose(); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); };
  const go = async () => {
    if (going) return; going = true;
    for (let x = next(); live && x; x = next()) {
      let url = '', made = null;
      try { made = await bench.make(x, get()); if (live) { scene.add(made.object); lookAtIt(camera, made); const t = x.kind === 'tile'; renderer.toneMapping = t ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = t ? 0.74 : 1; /* (skin as it is in the creator) */ renderer.render(scene, camera); url = renderer.domElement.toDataURL('image/webp', 0.85); } } catch (err) { console.warn('No picture of', x.label, err); }
      if (made) { scene.remove(made.object); made.free(); } if (live) onDraw(x, url, { bones: !!made?.bones }); await pause();
    }
    going = false; if (!live) close();
  };
  return { go, dispose() { live = false; if (!going) close(); } };
}
