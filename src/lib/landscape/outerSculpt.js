import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { plainModel } from './buildings';
import { outerMats, outerModel, takeCage } from './outerShape';
import { add, addPoint, besideOf, change, clamp, closeUp, copyCage, cross, cutPlanes, dot, ease, edgesOf, facing, far2, flattenPlanes, joinPlanes, len, lerp, meets, middle, packCage, planePoints, planesAt, pokePlanes, raisePlanes, splitPlane, sub, takeCorner, unit } from './outerCage';

// Shaping the outside of a building by hand, in 3D: its planes, edges and corners are pulled about, cut and coloured.
//   host: the element it fills · map: { canvas_data, building_type } · value: the shape it has · onState(what the window shows)
// set({ tool, grab, soft, size, power, rooms }) changes how it is worked; act(name, …) does one thing to what is chosen.
//   tool: 'pull' | 'move' | 'turn' | 'scale' (what is chosen) · 'swell' | 'press' | 'smooth' | 'flat' (brushes) · 'cut' (a line across planes)
const BRUSH = ['swell', 'press', 'smooth', 'flat'], GIZMO = { move: 'translate', turn: 'rotate', scale: 'scale' };
export function createSculptor(host, { map, value, onState }) {
  const base = plainModel(map), start = takeCage(base, value), at = start.at; let style = { ...value }, cage = start.cage, picked = [], set = { tool: 'pull', grab: 'planes', soft: 0, size: Math.max(2, Math.round(cage.n * 3.2) / 2), power: 0.5, rooms: false }, live = true, raf = 0, dirty = 'full', view = true;
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.localClippingEnabled = true; const el = renderer.domElement; el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none'; host.appendChild(el);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#aebfd0'); scene.fog = new THREE.Fog('#aebfd0', at.h * 8 + 120, at.h * 16 + 300); const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 4000), sun = new THREE.DirectionalLight('#fff0d8', 2.5); sun.position.set(30, 45, 40); scene.add(new THREE.HemisphereLight('#dfeaff', '#6b5d48', 1.6), sun, camera);
  const wide = Math.max(at.w, at.d) * 14 + 60, ground = new THREE.Mesh(new THREE.CircleGeometry(wide, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7f8d62', roughness: 1 })), grid = new THREE.GridHelper(Math.ceil(Math.max(at.w, at.d) * 2) * 2, Math.ceil(Math.max(at.w, at.d) * 2), '#5f6b49', '#6f7c55'); ground.position.y = -0.02; grid.position.set(at.cx, 0.005, at.cz); scene.add(ground, grid);
  const person = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.26, 4, 10).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: '#c7623c' })); person.position.set(at.cx + at.w + 2.5, 0, at.cz + at.d + 2.5); scene.add(person); // (someone 1.7 m tall, for size)
  const orbit = new OrbitControls(camera, el); orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; orbit.maxPolarAngle = Math.PI * 0.52; orbit.minDistance = 2; orbit.maxDistance = 900; orbit.addEventListener('change', () => { view = true; });
  const home = () => { const lo = [0, 1, 2].map((q) => Math.min(...cage.v.map((p) => p[q]))), hi = [0, 1, 2].map((q) => Math.max(...cage.v.map((p) => p[q]))), c = middle([lo, hi]), r = len(sub(hi, lo)) / 2 + cage.n * 0.3, d = (r / Math.sin((camera.fov * Math.PI) / 360)) * Math.max(1, 1 / camera.aspect); orbit.target.fromArray(c); camera.position.fromArray(add(c, unit([0.55, 0.24, 0.8]), d)); orbit.update(); view = true; };

  // ── what is seen ──
  const skin = new THREE.Group(), over = new THREE.Group(), insides = new THREE.Group(); scene.add(skin, insides, over); let mats = null, crowns = [];
  const glass = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthTest: false, depthWrite: false }); for (const [k, g] of Object.entries(base.geo)) if (['walls', 'trim', 'roof', 'glass'].includes(k)) { const m = new THREE.Mesh(g, k === 'walls' ? glass : new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.25, depthTest: false, depthWrite: false })); m.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02)]; m.renderOrder = 5; insides.add(m); } insides.visible = false;
  const clear = (g) => { for (const m of [...g.children]) { g.remove(m); m.geometry.dispose(); } };
  const build = (quick) => {
    const m = outerModel(base, style, { held: cage, quick }); clear(skin); if (!mats || mats.of !== JSON.stringify(`${m.outer.light}|${m.outer.made}|${m.outer.see}|${m.outer.shine}`)) { if (mats) Object.values(mats.list).forEach((q) => q.dispose()); mats = { of: JSON.stringify(`${m.outer.light}|${m.outer.made}|${m.outer.see}|${m.outer.shine}`), list: outerMats(m.outer) }; }
    for (const k of ['core', 'frames', 'shine', 'panes']) if (m.geo[k] && mats.list[k]) { const q = new THREE.Mesh(m.geo[k], mats.list[k]); q.name = k; q.frustumCulled = false; skin.add(q); } crowns = m.outer.crowns;
  };
  const hats = (list = cage.f.map((_, k) => k)) => list.flatMap((k) => { const f = cage.f[k], c = crowns[k] || middle(planePoints(cage, f)); return f.v.map((i, q) => [cage.v[i], cage.v[f.v[(q + 1) % f.v.length]], c, k]); }); let tris = [];
  const tint = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.38, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), lines = new THREE.LineBasicMaterial({ color: '#ffd23f', depthTest: false, transparent: true }), thin = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthTest: false }), blob = (size, color) => new THREE.PointsMaterial({ size, color, sizeAttenuation: false, depthTest: false, transparent: true });
  const dot1 = blob(9, '#ffffff'), dot2 = blob(13, '#ffd23f'); const geo = (l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.flat(2), 3)); return g; }, show = (o) => { o.renderOrder = 8; o.frustumCulled = false; over.add(o); return o; };
  const eye = () => camera.position.toArray(), front = (k) => { const P = planePoints(cage, cage.f[k]); return dot(facing(P), sub(eye(), middle(P))) > 0; }; let shown = new Set();
  const corners = () => { if (set.grab === 'planes') return []; if (set.grab === 'corners') return picked; return picked.flatMap((e) => e.split('_').map(Number)); };
  const chosen = () => (set.grab === 'planes' ? [...new Set(picked.flatMap((k) => cage.f[k]?.v || []))] : [...new Set(corners())]);
  const marks = () => { // the ones facing us, and what is chosen
    clear(over); shown = new Set(); cage.f.forEach((f, k) => { if (front(k)) f.v.forEach((i) => shown.add(i)); }); if (BRUSH.includes(set.tool)) { if (brush.at) { const N = brush.n, a = unit(Math.abs(N[1]) > 0.9 ? cross(N, [1, 0, 0]) : cross([0, 1, 0], N)), b = cross(N, a), c = add(brush.at, N, 0.15); show(new THREE.LineLoop(geo(Array.from({ length: 48 }, (_, i) => add(add(c, a, Math.cos(i / 48 * 2 * Math.PI) * set.size), b, Math.sin(i / 48 * 2 * Math.PI) * set.size))), lines)); } return; }
    if (cutting?.to) { show(new THREE.Line(geo([ndc(cutting.from), ndc(cutting.to)].map(([x, y]) => new THREE.Vector3(x, y, 0).unproject(camera).toArray())), lines)); }
    if (set.tool === 'cut') return; if (set.grab === 'planes') { const t = hats(picked.filter((k) => cage.f[k])); if (t.length) { show(new THREE.Mesh(geo(t.map((q) => q.slice(0, 3))), tint)); show(new THREE.LineSegments(geo(t.map((q) => q.slice(0, 2))), lines)); } return; }
    const E = [...edgesOf(cage).keys()].map((k) => k.split('_').map(Number)).filter(([a, b]) => shown.has(a) && shown.has(b)); show(new THREE.LineSegments(geo(E.map(([a, b]) => [cage.v[a], cage.v[b]])), thin));
    if (set.grab === 'corners') { show(new THREE.Points(geo([...shown].map((i) => cage.v[i])), dot1)); if (picked.length) show(new THREE.Points(geo(picked.map((i) => cage.v[i])), dot2)); } else if (picked.length) { const l = picked.map((e) => e.split('_').map((i) => cage.v[Number(i)])); show(new THREE.LineSegments(geo(l), lines)); show(new THREE.Points(geo(l.flat().map((p) => [p])), dot2)); }
  };

  // ── going back ──
  const text = () => packCage({ ...cage, v: cage.v.map((p) => [p[0] - at.cx, p[1], p[2] - at.cz]) }), first = text(), asWas = JSON.stringify(style), past = []; let now = { cage: copyCage(cage), style }, ahead = [];
  const tell = () => { const f = set.grab === 'planes' ? picked.map((k) => cage.f[k]).filter(Boolean) : []; onState?.({ ...set, planes: cage.f.length, picked: picked.length, undo: past.length, redo: ahead.length, style, plane: f[0] ? { c: f[0].c, m: f[0].m, b: f[0].b } : null, changed: past.length > 0 }); };
  const keep = () => { past.push(now); if (past.length > 120) past.shift(); ahead = []; now = { cage: copyCage(cage), style }; dirty = 'full'; tell(); };
  const go = (to) => { now = to; cage = copyCage(to.cage); style = to.style; picked = []; dirty = 'full'; hold(); tell(); };

  // ── the handles, for moving, tilting and resizing what is chosen ──
  const grip = new THREE.Object3D(), gizmo = new TransformControls(camera, el), helper = gizmo.getHelper(); gizmo.setSize(0.85); scene.add(grip, helper); let from = null;
  const hold = () => { const ids = chosen(); if (GIZMO[set.tool] && ids.length) { grip.position.fromArray(middle(ids.map((i) => cage.v[i]))); grip.rotation.set(0, 0, 0); grip.scale.set(1, 1, 1); grip.updateMatrixWorld(); gizmo.setMode(GIZMO[set.tool]); gizmo.attach(grip); } else gizmo.detach(); view = true; };
  // how far each corner goes with the chosen ones: all the way, or less the further off it is
  const follow = (ids) => { const s = new Set(ids), w = []; cage.v.forEach((p, i) => { if (s.has(i)) w.push([i, 1]); else if (set.soft > 0) { let d = Infinity; for (const j of ids) d = Math.min(d, far2(p, cage.v[j])); const k = ease(1 - Math.sqrt(d) / set.soft); if (k > 0.001) w.push([i, k]); } }); return w.map(([i, k]) => [i, k, [...cage.v[i]]]); };
  const put = (i, p, was) => { cage.v[i] = [clamp(p[0], -230, 230), was[1] === 0 ? 0 : clamp(p[1], 0.05, 230), clamp(p[2], -230, 230)]; };
  gizmo.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; if (e.value) from = { list: follow(chosen()), back: grip.matrixWorld.clone().invert() }; else if (from) { from = null; keep(); hold(); } });
  gizmo.addEventListener('change', () => { view = true; }); gizmo.addEventListener('objectChange', () => { if (!from) return; grip.updateMatrixWorld(); const M = grip.matrixWorld.clone().multiply(from.back), v = new THREE.Vector3(); for (const [i, k, was] of from.list) put(i, lerp(was, v.fromArray(was).applyMatrix4(M).toArray(), k), was); dirty = 'quick'; });

  // ── the pointer ──
  const ray = new THREE.Raycaster(), ndc = ([x, y]) => { const r = el.getBoundingClientRect(); return [((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2]; }, aim = (p) => { ray.setFromCamera(new THREE.Vector2(...ndc(p)), camera); return [ray.ray.origin.toArray(), ray.ray.direction.toArray()]; }, onScreen = (p) => { const r = el.getBoundingClientRect(), v = new THREE.Vector3(...p).project(camera); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; };
  const hitAt = (p) => { const [o, d] = aim(p), h = meets(tris, o, d); return h && { k: h.k, p: add(o, d, h.t) }; }, gap = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1), 0, 1); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); };
  const under = (p) => { // the plane, edge or corner there
    const hit = hitAt(p); if (set.grab === 'planes') return hit ? { key: hit.k, p: hit.p } : null; let best = null, near = 18; const list = set.grab === 'corners' ? [...shown].map((i) => [i, Math.hypot(...sub([...onScreen(cage.v[i]), 0], [...p, 0]))]) : [...edgesOf(cage).keys()].filter((k) => k.split('_').every((i) => shown.has(Number(i)))).map((k) => { const [a, b] = k.split('_').map((i) => onScreen(cage.v[Number(i)])); return [k, gap(p, a, b)]; });
    const mine = hit && new Set(cage.f[hit.k].v), ok = (key) => !mine || (set.grab === 'corners' ? mine.has(key) : key.split('_').every((i) => mine.has(Number(i)))); for (const [key, d] of list) { const q = ok(key) ? d : d + 9; if (q < near) { near = q; best = key; } } if (best === null) return null; return { key: best, p: set.grab === 'corners' ? cage.v[best] : middle(best.split('_').map((i) => cage.v[Number(i)])) };
  };
  const brush = { at: null, n: [0, 1, 0], on: false, last: 0 }; let drag = null, cutting = null, press = null, pointer = null;
  const stroke = (dt) => { // one moment of a brush held down
    const c = brush.at, R = set.size; if (!c) return; const near = cage.v.map((p, i) => [i, ease(1 - Math.sqrt(far2(p, c)) / R)]).filter((q) => q[1] > 0.001); if (!near.length) return; const k = dt * (0.4 + set.power * 3.2), beside = set.tool === 'smooth' ? besideOf(cage) : null, mid = middle(near.map(([i]) => cage.v[i])), was = cage.v.map((p) => p);
    for (const [i, w] of near) { const p = was[i]; let q = p; if (set.tool === 'swell') q = add(p, brush.n, k * w * R * 0.16); else if (set.tool === 'press') q = add(p, brush.n, -k * w * R * 0.16); else if (set.tool === 'smooth') { const l = [...beside[i]].map((j) => was[j]).filter((r) => p[1] !== 0 || r[1] === 0); if (l.length) q = lerp(p, middle(l), Math.min(0.9, k * w * 0.9)); } else q = add(p, brush.n, -dot(sub(p, mid), brush.n) * Math.min(0.9, k * w)); put(i, q, p); } dirty = 'quick'; brush.did = true;
  };
  const cut = (a, b) => { // every plane the line goes right across is parted there
    const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), far = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, found = []; cage.f.forEach((f, k) => { if (!front(k)) return; const S = f.v.map((i) => onScreen(cage.v[i])), hits = []; S.forEach((p, i) => { const r = S[(i + 1) % S.length], s = side(p), e = side(r); if (s > 0 === e > 0) return; const t = s / (s - e), m = [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t], u = ((m[0] - a[0]) * (b[0] - a[0]) + (m[1] - a[1]) * (b[1] - a[1])) / far; if (u > -0.02 && u < 1.02) hits.push([f.v[i], f.v[(i + 1) % f.v.length], t, m]); }); if (hits.length === 2) { const m = [(hits[0][3][0] + hits[1][3][0]) / 2, (hits[0][3][1] + hits[1][3][1]) / 2]; if (hitAt(m)?.k === k) found.push([k, hits]); } });
    if (!found.length || cage.f.length + found.length > 320) return false; return !!change(cage, (g) => { const made = new Map(), point = ([p, q, t]) => { const key = p < q ? `${p}_${q}` : `${q}_${p}`, s = p < q ? t : 1 - t, [x, y] = p < q ? [p, q] : [q, p]; if (!made.has(key)) made.set(key, s < 0.06 ? x : s > 0.94 ? y : addPoint(g, x, y, s)); return made.get(key); }, ends = found.map(([k, h]) => [k, point(h[0]), point(h[1])]); const n = ends.filter(([k, p, q]) => splitPlane(g, k, p, q)).length; return n ? [] : null; });
  };
  const down = (e) => {
    el.focus?.(); if (e.button !== 0 || gizmo.axis || !e.isPrimary) { orbit.enabled = !gizmo.axis; return; } const p = [e.clientX, e.clientY]; press = { p, moved: false, more: e.shiftKey || e.metaKey || e.ctrlKey }; orbit.enabled = false; const hit = hitAt(p);
    if (set.tool === 'cut') { if (hit || e.altKey) { cutting = { from: p, to: p }; el.setPointerCapture(e.pointerId); } else orbit.enabled = true; return; }
    if (BRUSH.includes(set.tool)) { if (!hit) { orbit.enabled = true; return; } el.setPointerCapture(e.pointerId); Object.assign(brush, { on: true, did: false, at: hit.p, n: facing(planePoints(cage, cage.f[hit.k])), last: performance.now() }); return; }
    const got = under(p); if (!got) { orbit.enabled = true; press.empty = true; return; } const had = picked.includes(got.key); if (press.more) picked = had ? picked.filter((k) => k !== got.key) : [...picked, got.key]; else if (!had) picked = [got.key]; else press.only = got.key; tell(); hold(); view = true;
    if (set.tool !== 'pull' || press.more) return; const ids = chosen(); let N = null; if (set.grab === 'planes') N = unit(picked.reduce((t, k) => add(t, facing(planePoints(cage, cage.f[k]))), [0, 0, 0])); const look = camera.getWorldDirection(new THREE.Vector3()).toArray(), [, d0] = aim(p); el.setPointerCapture(e.pointerId);
    drag = { list: follow(ids), p: got.p, N, look, side: N && Math.abs(dot(N, d0)) > 0.93, per: (2 * Math.tan((camera.fov * Math.PI) / 360) * len(sub(got.p, eye()))) / el.clientHeight, y: e.clientY };
  };
  const along = (p) => { // how far a pull has gone
    const [o, d] = aim(p); if (!drag.N) { const t = dot(sub(drag.p, o), drag.look) / (dot(d, drag.look) || 1e-6); return sub(add(o, d, t), drag.p); } if (drag.side) return drag.N.map((v) => v * (drag.y - p[1]) * drag.per); const b = dot(d, drag.N), w = sub(drag.p, o), s = 1 - b * b; return drag.N.map((v) => v * clamp((b * dot(d, w) - dot(drag.N, w)) / (s || 1e-6), -200, 200)); };
  const move = (e) => {
    const p = [e.clientX, e.clientY]; pointer = p; if (press && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > 4) press.moved = true;
    if (drag) { if (!press.moved) return; const by = along(p); for (const [i, k, was] of drag.list) put(i, add(was, by, k), was); dirty = 'quick'; } else if (cutting) { cutting.to = p; view = true; } else if (BRUSH.includes(set.tool)) { const h = hitAt(p); brush.at = h?.p || (brush.on ? brush.at : null); if (h && !brush.on) brush.n = facing(planePoints(cage, cage.f[h.k])); else if (h) brush.n = unit(lerp(brush.n, facing(planePoints(cage, cage.f[h.k])), 0.15)); view = true; }
  };
  const up = () => {
    const was = press; press = null; if (drag) { drag = null; if (was?.moved) { keep(); hold(); } else if (was?.only !== undefined && picked.length > 1) { picked = [was.only]; tell(); hold(); } } else if (cutting) { const { from: a, to: b } = cutting; cutting = null; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 8 && cut(a, b)) { picked = []; keep(); } view = true; } else if (brush.on) { brush.on = false; if (brush.did) keep(); } else if (was?.empty && !was.moved && picked.length && !was.more) { picked = []; tell(); hold(); } if (!gizmo.dragging) orbit.enabled = true;
  };
  const out = () => { if (!brush.on) { brush.at = null; view = true; } };
  el.addEventListener('pointerdown', down, true); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', out); const menu = (e) => e.preventDefault(); el.addEventListener('contextmenu', menu);

  // ── drawing it ──
  const fit = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); view = true; }, watch = new ResizeObserver(fit); watch.observe(host); fit(); home();
  const frame = (t) => { if (!live) return; raf = requestAnimationFrame(frame); if (brush.on) { stroke(Math.min(0.05, Math.max(0, (t - brush.last) / 1000))); brush.last = t; } if (dirty) { build(dirty === 'quick'); tris = hats(); dirty = ''; view = true; } if (view) { view = false; insides.visible = set.rooms; marks(); renderer.render(scene, camera); } };
  dirty = 'full'; raf = requestAnimationFrame(frame);

  const turnTo = (list, r) => { if (set.grab === 'planes') picked = (r || []).filter((k) => k >= 0); else picked = []; return !!r; };
  const acts = {
    raise: () => { const h = cage.n * 0.35; const r = change(cage, (g) => raisePlanes(g, picked, h)); return turnTo(picked, r); }, point: () => { const r = change(cage, (g) => pokePlanes(g, picked)); if (r) { set = { ...set, grab: 'corners' }; picked = r; } return !!r; }, halve: () => turnTo(picked, change(cage, (g) => cutPlanes(g, picked))), join: () => turnTo(picked, change(cage, (g) => joinPlanes(g, picked))), flatten: () => { flattenPlanes(cage, picked); return true; },
    remove: () => { if (!picked.length) return false; const ids = chosen(), one = set.grab === 'corners' && ids.length === 1; const r = change(cage, (g) => (one ? takeCorner(g, ids[0]) : closeUp(g, ids))); if (r) picked = []; return !!r; }, middle: () => { if (set.grab !== 'edges') return false; const r = change(cage, (g) => picked.map((e) => addPoint(g, ...e.split('_').map(Number)))); if (r) { set = { ...set, grab: 'corners' }; picked = r; } return !!r; },
    paint: (more) => { const l = picked.length && set.grab === 'planes' ? picked : cage.f.map((_, k) => k); l.forEach((k) => Object.assign(cage.f[k], more)); return true; }, stretch: (axis, k) => { cage.v = cage.v.map((p) => { const q = [...p]; if (axis === 'y') q[1] *= k; else { q[0] = at.cx + (p[0] - at.cx) * k; q[2] = at.cz + (p[2] - at.cz) * k; } return q; }); return true; },
  };
  tell();
  const api = {
    act(name, ...more) { const n = picked.length, did = acts[name]?.(...more); if (did) { keep(); hold(); } else if (n !== picked.length) view = true; return !!did; },
    set(patch) { const grab = patch.grab && patch.grab !== set.grab; set = { ...set, ...patch }; if (grab) picked = []; if (!BRUSH.includes(set.tool)) brush.at = null; hold(); tell(); },
    all() { picked = set.grab === 'planes' ? cage.f.map((_, k) => k) : set.grab === 'corners' ? cage.v.map((_, i) => i) : [...edgesOf(cage).keys()]; hold(); tell(); }, none() { picked = []; hold(); tell(); },
    // something about all of it: frames, light, colours
    look(patch) { style = { ...style, ...patch }; keep(); },
    restart(k) { const next = takeCage(base, { k }); style = { k }; Object.assign(at, next.at); cage = next.cage; picked = []; keep(); hold(); home(); },
    undo() { if (past.length) { ahead.push(now); go(past.pop()); } }, redo() { if (ahead.length) { past.push(now); go(ahead.pop()); } }, home,
    value: () => ({ ...style, q: text() }), changed: () => text() !== first || JSON.stringify(style) !== asWas, peek: () => ({ cage, picked, set, camera, onScreen, crowns, planesAt: (i) => planesAt(cage, i), pointer }),
    end() { live = false; cancelAnimationFrame(raf); watch.disconnect(); gizmo.detach(); gizmo.dispose(); orbit.dispose(); el.removeEventListener('pointerdown', down, true); clear(skin); clear(over); insides.children.forEach((m) => m.material.dispose()); if (mats) Object.values(mats.list).forEach((m) => m.dispose()); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
  };
  if (import.meta.env.DEV) window.__sculpt = api; return api;
}
