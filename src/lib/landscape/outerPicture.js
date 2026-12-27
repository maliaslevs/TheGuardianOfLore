import * as THREE from 'three';
import { createBuildings } from './buildings';

// Pictures of a building as it stands on the 3D map, one for each shape outside:
//   map: { canvas_data, building_type } · list: [{ key, outer }] · onDraw(key, url)
// They are made one at a time, so the page keeps moving. Returns what stops it.
export function drawOutsides(map, list, onDraw, { wide = 176, high = 132 } = {}) {
  let live = true, raf = 0; const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(wide, high, false); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), layer = new THREE.Group(), sun = new THREE.DirectionalLight('#fff0d8', 2.6), camera = new THREE.PerspectiveCamera(30, wide / high, 0.1, 5000); sun.position.set(30, 45, 40); scene.add(new THREE.HemisphereLight('#dfeaff', '#6b5d48', 1.5), sun, layer);
  const buildings = createBuildings({ layer, metre: 1, heightHere: () => 0 }), todo = [...list];
  const end = () => { if (!live) return; live = false; cancelAnimationFrame(raf); buildings.remove('it'); renderer.dispose(); renderer.forceContextLoss(); };
  const next = () => {
    if (!live) return; const { key, outer } = todo.shift() || {};
    if (key !== undefined) try {
      const b = buildings.add('it', { id: 'picture', map_kind: 'floorplan', ...map }, 0, 0, { outer }), h = b.model.height, r = Math.hypot(b.model.width, b.model.depth, h) / 2, d = (r / Math.sin((15 * Math.PI) / 180)) * 0.86;
      buildings.mark([]); camera.position.set(d * 0.55, h * 0.45 + d * 0.2, d * 0.8); camera.lookAt(0, h * 0.46, 0); renderer.render(scene, camera); onDraw(key, renderer.domElement.toDataURL('image/png')); buildings.remove('it');
    } catch (err) { console.error(err); }
    if (todo.length) raf = requestAnimationFrame(next); else end();
  };
  raf = requestAnimationFrame(next); return end;
}
