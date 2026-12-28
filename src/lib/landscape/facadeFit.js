import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { addRect, newId } from '@/lib/floorplanGeom';
import { emptyPlan, refreshFloor, serializePlan, wallSamples } from '@/lib/floorplan';
import { plainModel } from './buildings';
import { facadeBounds, facadeMatrix, frontOf, isFacade } from './facade';

// A model of the person's own, being fitted round a building (see facade.js): where it is seen, and where its front door is shown.
//   host: the element it fills · map: { canvas_data, building_type } or null: there is no floorplan yet, only a front door
export const DOORWAY = { width: 0, depth: 0, height: 0, geo: {}, walk: { walls: [], doors: [{ id: 'front', x: 0, z: 0, nx: 0, nz: 1, wide: 1.1, wall: 0 }] } };
export const roomsOf = (map) => (map ? plainModel(map) : DOORWAY);
export function createFitter(host, { map, onDoor }) {
  const base = roomsOf(map); let o = null, f = null, picking = false, dirty = true, live = true, raf = 0, framed = false, down = null;
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping; const el = renderer.domElement; el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none'; host.appendChild(el);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#aebfd0'); const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 4000), sun = new THREE.DirectionalLight('#fff0d8', 2.5); sun.position.set(30, 45, 40); scene.add(new THREE.HemisphereLight('#dfeaff', '#6b5d48', 1.6), sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(600, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7f8d62', roughness: 1 })); ground.position.y = -0.02; scene.add(ground);
  const person = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.26, 4, 10).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: '#c7623c' })); scene.add(person); // (someone 1.7 m tall, for size)
  const skin = new THREE.Group(), over = new THREE.Group(); skin.matrixAutoUpdate = false; scene.add(skin, over);
  // the rooms of the floorplan, on the ground, and the way in by each of its doors
  const lines = []; for (const [ax, az, bx, bz] of base.walk?.walls || []) lines.push(ax, 0.06, az, bx, 0.06, bz); const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); const plan = new THREE.LineSegments(flat, new THREE.LineBasicMaterial({ color: '#ffd23f', depthTest: false, transparent: true })); plan.renderOrder = 8; over.add(plan);
  const ghost = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.16, depthWrite: false, depthTest: false }), rooms = new THREE.Group(); for (const k of ['walls']) if (base.geo[k]) { const m = new THREE.Mesh(base.geo[k], ghost); m.renderOrder = 7; rooms.add(m); } rooms.visible = false; over.add(rooms);
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0.3], [0.75, 1.3], [0.3, 1.3], [0.3, 2.6], [-0.3, 2.6], [-0.3, 1.3], [-0.75, 1.3]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthTest: false, transparent: true })); arrow.renderOrder = 9; over.add(arrow);
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthTest: false, transparent: true })); spot.renderOrder = 9; spot.visible = false; over.add(spot);
  const orbit = new OrbitControls(camera, el); orbit.maxPolarAngle = Math.PI * 0.52; orbit.minDistance = 1.5; orbit.maxDistance = 900; orbit.addEventListener('change', () => { dirty = true; });
  const home = () => { if (!f || !o) return; const b = facadeBounds(facadeMatrix(base, o), f), x0 = Math.min(b.x0, -base.width / 2), x1 = Math.max(b.x1, base.width / 2), z0 = Math.min(b.z0, -base.depth / 2), z1 = Math.max(b.z1, base.depth / 2), r = Math.hypot(x1 - x0, z1 - z0, b.top) / 2 + 0.5, d = (r / Math.sin((camera.fov * Math.PI) / 360)) * Math.max(1, 1 / camera.aspect), n = frontOf(base, o) || { nx: 0, nz: 1 }, way = new THREE.Vector3(n.nx * 0.85 + n.nz * 0.4, 0.3, n.nz * 0.85 - n.nx * 0.4).normalize(); orbit.target.set((x0 + x1) / 2, b.top * 0.45, (z0 + z1) / 2); camera.position.copy(orbit.target).addScaledVector(way, d); orbit.update(); dirty = true; };
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }, watch = new ResizeObserver(size); watch.observe(host); size();
  // where its front door is: the spot clicked, and which way the wall about it faces
  const ray = new THREE.Raycaster(), aim = (e) => { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); return ray.intersectObjects(skin.children, false)[0] || null; };
  const doorAt = (hit) => {
    const M = facadeMatrix(base, o), back = M.clone().invert(), turn = Math.atan2(M.elements[2], M.elements[0]), n = new THREE.Vector3(), one = new THREE.Vector3(), away = hit.point.clone().sub(ray.ray.origin).normalize(), up = new THREE.Vector3(0, 1, 0), right = away.clone().cross(up).normalize(), from = ray.ray.origin.clone();
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { ray.set(from, hit.point.clone().addScaledVector(right, i * 0.22).addScaledVector(up, k * 0.22).sub(from).normalize()); const q = ray.intersectObjects(skin.children, false)[0]; if (!q?.face || q.point.distanceTo(hit.point) > 1.2) continue; one.copy(q.face.normal).transformDirection(q.object.matrixWorld); if (one.dot(away) > 0) one.negate(); one.y = 0; if (one.lengthSq() > 0.05) n.add(one.normalize()); }
    if (n.lengthSq() < 0.01) n.copy(away).negate().setY(0); let a = Math.atan2(n.z, n.x) - turn; const quarter = Math.round(a / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(a - quarter) < 0.3) a = quarter; // (most houses are square, and few walls are perfectly smooth)
    const p = hit.point.clone().applyMatrix4(back); return [p.x, p.z, Math.atan2(Math.sin(a), Math.cos(a)), p.y].map((v) => Math.round(v * 1000) / 1000);
  };
  const ears = [['pointerdown', (e) => { down = [e.clientX, e.clientY]; }], ['pointermove', (e) => { if (!picking || down) return; const hit = aim(e); el.style.cursor = hit ? 'crosshair' : 'default'; spot.visible = !!hit; if (hit) { spot.position.copy(hit.point); spot.lookAt(camera.position); } dirty = true; }], ['pointerup', (e) => { const d = down; down = null; if (!picking || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 6) return; const hit = aim(e); if (hit) onDoor(doorAt(hit)); }], ['pointerleave', () => { spot.visible = false; dirty = true; }]];
  ears.forEach(([k, fn]) => el.addEventListener(k, fn));
  const loop = () => { if (!live) return; raf = requestAnimationFrame(loop); if (!dirty) return; dirty = false; renderer.render(scene, camera); }; loop();
  const free = () => { for (const m of [...skin.children]) { skin.remove(m); m.geometry.dispose(); } };
  return {
    base, home,
    // the model (see loadFacade), and how it stands
    show(value, model) {
      if (model !== f) { f = model; framed = false; free(); for (const { geo: g, mat } of f?.parts || []) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(g.p, 3)); q.setAttribute('normal', new THREE.BufferAttribute(g.n, 3)); q.setAttribute('uv', new THREE.BufferAttribute(g.u, 2)); q.setAttribute('color', new THREE.BufferAttribute(g.c, 3)); skin.add(new THREE.Mesh(q, mat)); } }
      o = value; if (!f || !isFacade(o)) return; skin.matrix.copy(facadeMatrix(base, o)); skin.updateMatrixWorld(true); const b = facadeBounds(skin.matrix, f), d = frontOf(base, o); arrow.visible = !!d;
      if (d) { const out = Math.max(d.wall || 0, d.nx * d.x + d.nz * d.z > 0 || !map ? Math.max(0, Math.min(40, o.d ? 0.2 + (o.z || 0) : (d.nx > 0.5 ? b.x1 : d.nx < -0.5 ? -b.x0 : d.nz < 0 ? -b.z0 : b.z1) - Math.abs(d.nx * d.x + d.nz * d.z))) : 0); arrow.position.set(d.x + d.nx * out, Math.max(0.08, (o.d?.[3] || 0) * o.wd * (o.ht || 1) + (o.y || 0) - 1), d.z + d.nz * out); /* (its door may be up some steps) */ arrow.rotation.y = Math.atan2(d.nx, d.nz); person.position.set(d.x + d.nx * (out + 1.6) + d.nz * 1.8, 0, d.z + d.nz * (out + 1.6) - d.nx * 1.8); }
      if (!framed) { framed = true; home(); } dirty = true;
    },
    pick(on) { picking = on; spot.visible = false; el.style.cursor = on ? 'crosshair' : 'default'; dirty = true; },
    rooms(on) { rooms.visible = on; dirty = true; },
    end() { live = false; cancelAnimationFrame(raf); watch.disconnect(); ears.forEach(([k, fn]) => el.removeEventListener(k, fn)); orbit.dispose(); free(); [flat, plan.material, ghost, arrow.geometry, arrow.material, spot.geometry, spot.material, ground.geometry, ground.material, person.geometry, person.material].forEach((q) => q.dispose()); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
  };
}

// A floorplan to go inside a model that has none: one room as large as it is, whose front door is the model's own.
//   o: as it hangs on DOORWAY → { canvas_data, outer }
export function planInside(o, f) {
  const own = !!o.d, b = facadeBounds(facadeMatrix(DOORWAY, { ...o, x: 0, z: 0 }), f), S = 1.5, half = (v) => Math.round(v * 2) / 2, inn = Math.min(0.35, (b.x1 - b.x0) * 0.05); // (squares of 1.5 m)
  const south = own ? 0 : b.z1 - inn, w = Math.max(1.5, half((b.x1 - b.x0 - inn * 2) / S)), d = Math.max(1.5, half((south - b.z0 - inn) / S)), door = own ? Math.max(0.6, Math.min(w - 0.6, (0 - b.x0 - inn) / S)) : w / 2;
  const p = emptyPlan('house', true), F = p.floors[0]; p.cols = Math.max(p.cols, Math.ceil(w) + 8); p.rows = Math.max(p.rows, Math.ceil(d) + 8); const x0 = Math.floor((p.cols - w) / 2), y0 = Math.floor((p.rows - d) / 2);
  addRect(F, x0, y0, x0 + w, y0 + d); refreshFloor(F, 'wood'); const nodes = new Map(F.nodes.map((n) => [n.id, n])), front = F.walls.map((q) => { const l = wallSamples(q, nodes); return { q, a: l[0], b: l[l.length - 1] }; }).sort((g, h) => h.a[1] + h.b[1] - g.a[1] - g.b[1])[0]; if (F.rooms[0]) F.rooms[0].name = 'Main room';
  front.q.openings = [{ id: newId(), t: (x0 + door - front.a[0]) / (front.b[0] - front.a[0]), width: 0.8, kind: 'door' }]; const { to: _to, ...outer } = o; p.outer = outer; return { canvas_data: serializePlan(p), outer };
}
