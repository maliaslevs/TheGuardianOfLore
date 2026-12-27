import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createPoser } from '@/lib/character/poser';
import { backdrop, studioLights } from '@/lib/character/studio';
import { still } from '@/lib/motion';
import { OrbitControls } from '@/lib/orbitControls';
import { personIn, ratioOf } from './scene';
import { createTroupe, lookOf, madeOf } from './troupe';

// Shows a scene (see scene.js) in 3D: to pose and place who is in it, or, without `el`, only to take its picture.
//   el: where it is shown · ask(): { mode: 'pose' | 'place' | '', at: the chosen figure, joint, free }
//   onPick(figure, joint) · onPose(figure, pose, done) · onPlace(figure, { at, up, turn }, done) · onView(view) · onState({ waiting, notes: { figure: words }, stiff: { figure: name }, lost: [figures] })
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, UP = V(0, 1, 0), GOLD = '#fbbf24', { max, min, hypot, tan, sin, cos, atan2, abs, round } = Math;
const WAYS = { all: null, front: [0.1, 0.1, 1], left: [1, 0.1, 0.05], right: [-1, 0.1, 0.05], back: [-0.15, 0.1, -1], above: [0.02, 1.3, 1], below: [0.3, -0.32, 1] };
const r3 = (n) => round(n * 1000) / 1000, BALL = new THREE.Spherical(), GOAL = new THREE.Spherical();

export function createStage({ el = null, ask = () => ({}), onPick, onPose, onPlace, onView, onState } = {}) {
  const own = [], keep = (x) => { own.push(x); return x; }, renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), canvas = renderer.domElement;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.85;
  const scene3 = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = keep(pm.fromScene(room, 0.04).texture), camera = new THREE.PerspectiveCamera(30, 0.75, 0.05, 400), key = studioLights(scene3); pm.dispose(); room.dispose?.();
  scene3.environment = env; scene3.add(key.target); const usual = { power: key.intensity, bias: key.shadow.normalBias }, troupe = createTroupe(), nodes = new Map(), old = [];
  let scene = null, known = null, dead = false, dirty = true, aspect = 0.75, waiting = 0, busy = 0, fresh = true, placedAt = '', said = '', heard = [], quiet = false, zoom = 1;
  camera.position.set(1.6, 1.5, 4.2); const target = V(0, 0.95, 0);

  // ── what they stand on and what is behind them ──
  const ground = new THREE.Group(); scene3.add(ground); let paints = [];
  const fade = keep((() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 20, 128, 128, 127); q.addColorStop(0, '#fff'); q.addColorStop(0.45, '#bbb'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })());
  const spread = () => { const on = scene.cast.map((f) => ({ x: f.at[0], z: f.at[1], r: nodes.get(f.i)?.wide ?? 0.4 })); if (!on.length) return { c: V(), r: 0.6 }; const xs = on.flatMap((o) => [o.x - o.r, o.x + o.r]), zs = on.flatMap((o) => [o.z - o.r, o.z + o.r]), c = V((min(...xs) + max(...xs)) / 2, 0, (min(...zs) + max(...zs)) / 2); return { c, r: max(0.6, ...on.map((o) => hypot(o.x - c.x, o.z - c.z) + o.r)) }; };
  const layGround = () => {
    const { kind, c } = scene.floor, { c: mid, r } = spread(), low = min(0, ...scene.cast.map((f) => f.up)), at = `${kind} ${c} ${r3(mid.x)} ${r3(mid.z)} ${r3(r)} ${low}`; if (at === placedAt) return; placedAt = at;
    ground.clear(); paints.forEach((p) => p.dispose()); paints = []; const mine = (x) => { paints.push(x); return x; };
    if (kind === 'stand') { const R = r + 0.12, m = new THREE.Mesh(mine(new THREE.CylinderGeometry(R, R + 0.06, 0.08, 72)), mine(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }))); m.position.set(mid.x, -0.041, mid.z); m.receiveShadow = true; ground.add(m); }
    else if (kind !== 'none') { const R = max(4, r * 3.2), m = new THREE.Mesh(mine(new THREE.CircleGeometry(R, 72)), mine(kind === 'shade' ? new THREE.ShadowMaterial({ opacity: 0.34 }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, alphaMap: fade, transparent: true, depthWrite: false }))); m.rotation.x = -Math.PI / 2; m.position.set(mid.x, -0.002, mid.z); m.receiveShadow = true; m.renderOrder = -1; ground.add(m); }
  };
  const pictures = new Map(); let backAt = '';
  const cover = (t) => { const w = t.image?.width, h = t.image?.height; if (!w || !h) return; const k = (w / h) / aspect; t.repeat.set(min(1, 1 / k), min(1, k)); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); };
  const layBack = () => {
    const { kind, a, b, url } = scene.back; let to = null;
    if (kind === 'dusk') to = backdrop(); else if (kind === 'plain') to = new THREE.Color(a);
    else if (kind === 'fade') { const k = `${a}${b}`; if (!pictures.has(k)) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 4, 256); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; pictures.set(k, t); } to = pictures.get(k); }
    else if (kind === 'picture' && url) {
      if (!pictures.has(url)) { busy += 1; const t = keep(new THREE.TextureLoader().setCrossOrigin('anonymous').load(url, () => { busy -= 1; t.ready = true; backAt = ''; if (!dead) { layBack(); dirty = true; tell(); } }, undefined, () => { busy -= 1; t.bad = true; if (!dead) tell(); })); t.colorSpace = THREE.SRGBColorSpace; pictures.set(url, t); }
      const t = pictures.get(url); if (t.ready) { cover(t); to = t; } else to = new THREE.Color('#6b7280');
    }
    const at = `${kind}${a}${b}${url}${aspect}`; if (at === backAt) return; backAt = at; scene3.background = to; dirty = true;
  };
  const light = () => { const { c, r } = spread(), S = max(1.5, r + 0.7, ...scene.cast.map((f) => (nodes.get(f.i)?.tall || 1.8) * 0.62)), k = max(1, S / 1.6), a = scene.light.from * RAD; key.target.position.set(c.x, S * 0.45, c.z); key.position.set(c.x + sin(a) * 4.17 * k, 3.6 * k, c.z + cos(a) * 4.17 * k); key.intensity = usual.power * scene.light.power; Object.assign(key.shadow.camera, { left: -S * 1.15, right: S * 1.15, top: S * 1.5, bottom: -S, near: 0.1, far: 14 * k }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = usual.bias * k; };

  // ── who is there ──
  const put = (n) => { const { f, holder, man } = n; n.wide = max(0.18, n.w1 * f.size); n.tall = n.t1 * f.size; holder.position.set(f.at[0], f.up, f.at[1]); holder.rotation.y = f.turn * RAD; holder.scale.setScalar(f.size); holder.updateMatrixWorld(true); man?.moved(); };
  const measure = (n) => { const b = n.man?.box(); if (!b || b.isEmpty()) return; n.w1 = max(abs(b.min.x), abs(b.max.x), abs(b.min.z), abs(b.max.z)); n.t1 = b.max.y; put(n); };
  const tell = () => {
    const state = { waiting: waiting + busy, notes: {}, stiff: {}, lost: [] }; for (const f of scene?.cast || []) { const n = nodes.get(f.i); if (!n) continue; if (n.lost) { state.notes[f.i] = n.lost; state.lost.push(f.i); } else if (n.man?.note) state.notes[f.i] = n.man.note; if (n.man && !n.man.rig) state.stiff[f.i] = n.man.stiff || f.n || 'This'; }
    if (scene?.back.kind === 'picture' && pictures.get(scene.back.url)?.bad) state.back = 'The picture behind them could not be loaded.';
    const s = JSON.stringify(state); if (s !== said) { said = s; onState?.(state); } if (!state.waiting && scene) heard.splice(0).forEach((f) => f());
  };
  const drop = (n) => { n.gone = true; scene3.remove(n.holder); if (n.man) old.push(n.man); };
  const arrange = () => { layGround(); light(); layBack(); dirty = true; };
  const make = (n, what) => {
    n.what = what; const turn = (n.turn = (n.turn || 0) + 1), alive = () => !dead && !n.gone && n.turn === turn; n.lost = lookOf(n.f, known)?.lost || ''; waiting += 1;
    troupe.make(n.f, known, alive).then((man) => {
      if (!alive()) { man?.free(); return; } if (n.man) { n.holder.remove(n.man.object); old.push(n.man); } n.man = man; if (man) { n.holder.add(man.object); const a = lookOf(n.f, known)?.a; if (a) man.pose(a, true); } put(n); measure(n); arrange();
    }).catch((err) => { console.error('A figure could not be made', n.f.from, err); if (alive()) { n.lost = 'This could not be made.'; } }).finally(() => {
      waiting -= 1; if (dead) return; if (!waiting && fresh) { fresh = false; if (scene.view) look(scene.view); else fit([0.42, 0.12, 1], true); } else if (n.added && n.man && el && !within(n)) fit(null); n.added = false; tell();
    });
  };

  // ── looking ──
  let controls = null, fly = null;
  const look = ({ p, t }) => { camera.position.set(...p); target.set(...t); controls?.target.copy(target); if (controls) controls.update(); else camera.lookAt(target); dirty = true; };
  const view = () => ({ p: (fly?.p || camera.position).toArray().map(r3), t: (fly?.t || controls?.target || target).toArray().map(r3) }); // (on its way: where it is going)
  const go = (p, t, now) => { if (now || !controls || still()) { fly = null; look({ p: p.toArray(), t: t.toArray() }); if (!now) onView?.(view()); } else fly = { p, t }; };
  // where all of them (or one) are in the picture, seen from a side
  const fit = (way, now = false, only = null) => {
    const box = new THREE.Box3(), one = new THREE.Box3(); for (const n of nodes.values()) if (n.man && (!only || n === only)) box.union(one.copy(n.man.box()).applyMatrix4(n.holder.matrixWorld)); if (box.isEmpty()) box.set(V(-0.4, 0, -0.4), V(0.4, 1.8, 0.4));
    if (scene.floor.kind === 'stand' && !only) box.min.y = min(box.min.y, -0.09); const c = box.getCenter(V()), d = way ? V(...way).normalize() : camera.position.clone().sub(controls?.target || target).normalize(), x = V().crossVectors(abs(d.y) > 0.99 ? V(0, 0, 1) : UP, d).normalize(), y = V().crossVectors(d, x), th = tan((camera.fov * RAD) / 2), tw = th * aspect; let far = 0.3;
    const pts = []; for (let i = 0; i < 8; i++) pts.push(V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c)); for (const q of pts) { const z = q.dot(d); far = max(far, abs(q.dot(x)) / tw + z, abs(q.dot(y)) / th + z); }
    go(c.clone().addScaledVector(d, far * 1.07), c, now);
  };
  const within = (n) => { const b = n.man.box(), p = V(), pad = 0.97; for (let i = 0; i < 8; i++) { p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(n.holder.matrixWorld).project(camera); if (abs(p.x) > pad || abs(p.y) > pad || p.z > 1) return false; } return true; };
  const chosen = () => nodes.get(ask().at);
  const lookFrom = (how) => {
    const n = chosen(); if (how === 'one') { fit(null, false, n?.man ? n : null); return; } const turn = (n?.f.turn || 0) * RAD, spun = (w) => V(...w).applyAxisAngle(UP, turn).toArray(); if (how !== 'face') { fit(WAYS[how] && spun(WAYS[how])); return; }
    const rig = n?.man?.rig; if (!rig) { fit(spun(WAYS.front), false, n); return; } const h = rig.partDims.head.len * (rig.headUp || 1), m = n.holder.matrixWorld, c = rig.at('head').add(V(0, h * 0.5, h * 0.2).applyQuaternion(rig.frame('head'))).applyMatrix4(m), d = V(0.32, 0.03, 1).applyQuaternion(rig.frame('head')).transformDirection(m); go(c.clone().addScaledVector(d, h * n.f.size * 2.9 / min(1, aspect)), c);
  };

  // ── on the page: pulling, turning, choosing ──
  let poser = null, ring = null, raf = 0, awake = 0, off = () => {}, drag = null, box = () => ({ left: 0, top: 0, width: 1, height: 1 });
  const wake = () => { awake = performance.now() + 500; };
  if (el) {
    canvas.style.display = 'block'; el.appendChild(canvas); controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, minDistance: 0.25, maxDistance: 90 }); controls.target.copy(target); box = () => canvas.getBoundingClientRect();
    controls.addEventListener('start', () => { fly = null; }); let later = 0; const moved = () => { clearTimeout(later); later = setTimeout(() => { if (!dead) onView?.(view()); }, 250); }; controls.addEventListener('end', moved);
    poser = createPoser({ scene: scene3, camera, el: canvas, orbit: controls, rig: () => chosen()?.man?.rig, options: () => { const { mode, joint, free } = ask(); return { on: mode === 'pose' && !quiet && !!chosen()?.man?.rig, joint, free }; }, onPick: (id) => onPick?.(ask().at, id), onDrag: (on) => { if (on) chosen()?.man.settle(); }, onPose: (p, done) => { const n = chosen(); if (!n) return; n.man.took(p); onPose?.(n.f.i, p, done); if (done) { measure(n); arrange(); } } });
    // round the feet of whoever is being placed: drag the ring to turn them
    ring = new THREE.Group(); const flat = keep(new THREE.MeshBasicMaterial({ color: GOLD, depthTest: false, depthWrite: false, transparent: true, opacity: 0.9, toneMapped: false })), hoop = new THREE.Mesh(keep(new THREE.TorusGeometry(1, 0.016, 8, 90)), flat), nose = new THREE.Mesh(keep(new THREE.ConeGeometry(0.085, 0.2, 20)), flat); hoop.rotation.x = nose.rotation.x = Math.PI / 2; nose.position.z = 1.1; nose.renderOrder = hoop.renderOrder = 30; ring.add(hoop, nose); ring.visible = false; scene3.add(ring);
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), pt = (e, b = box()) => ({ x: e.clientX - b.left, y: e.clientY - b.top, b }), cast = ({ x, y, b }) => { ray.setFromCamera(mouse.set((x / b.width) * 2 - 1, 1 - (y / b.height) * 2), camera); return ray; };
    // who is under the pointer, and which part of them → { n, joint, far, p }
    const under = (at) => {
      const r = cast(at), a = V(), b = V(), on = V(), seg = V(); let best = null;
      for (const n of nodes.values()) { if (!n.man) continue; const rods = n.man.rods(), m = n.holder.matrixWorld;
        if (rods) for (const q of rods) { a.copy(q.a).applyMatrix4(m); b.copy(q.b).applyMatrix4(m); const R = q.r * n.f.size, d2 = r.ray.distanceSqToSegment(a, b, on, seg); if (d2 > R * R) continue; const far = on.distanceTo(camera.position) - Math.sqrt(R * R - d2); if (!best || far < best.far) best = { n, joint: q.id, far, p: on.clone() }; }
        else for (const h of r.intersectObject(n.man.object, true)) if (h.object.visible) { if (!best || h.distance < best.far) best = { n, joint: null, far: h.distance, p: h.point }; break; }
      } return best;
    };
    const onRing = (at, touch) => { if (!ring.visible) return false; let d = Infinity; const p = V(); for (let i = 0; i < 60; i++) { const t = (i / 60) * Math.PI * 2; p.set(sin(t), 0, cos(t)).applyMatrix4(ring.matrixWorld).project(camera); d = min(d, hypot(((p.x + 1) / 2) * at.b.width - at.x, ((1 - p.y) / 2) * at.b.height - at.y)); } return d < (touch ? 24 : 11); };
    const spinAt = (at, n) => { const p = V(); return cast(at).ray.intersectPlane(new THREE.Plane(UP, -n.f.up), p) ? atan2(p.x - n.f.at[0], p.z - n.f.at[1]) : null; };
    let from = null;
    const down = (e) => {
      if (e.target !== canvas || e.button > 0 || drag || poser.busy()) return; const at = pt(e); from = at; if (ask().mode !== 'place') return; const touch = e.pointerType === 'touch', n0 = chosen(); let n = null, turning = false;
      if (n0 && onRing(at, touch)) { n = n0; turning = true; } else { const hit = under(at); if (!hit) return; n = hit.n; if (n !== n0) onPick?.(n.f.i, null); }
      e.stopPropagation(); e.preventDefault(); controls.enabled = false; canvas.setPointerCapture?.(e.pointerId); fly = null; drag = { n, turning, id: e.pointerId, x: e.clientX, y: e.clientY, at: [...n.f.at], up: n.f.up, turn: n.f.turn, spin: turning ? spinAt(at, n) : 0, far: camera.position.distanceTo(n.holder.position), moved: false, last: null };
    };
    const move = (e) => {
      wake(); if (!drag) { if (e.target === canvas && !e.buttons && ask().mode === 'place') canvas.style.cursor = onRing(pt(e)) ? 'grab' : under(pt(e)) ? 'move' : ''; return; } if (e.pointerId !== drag.id) return; e.stopPropagation(); const dx = e.clientX - drag.x, dy = e.clientY - drag.y, { n } = drag; if (!drag.moved && hypot(dx, dy) < 4) return; drag.moved = true; let patch;
      if (drag.turning) { const a = spinAt(pt(e), n); if (a === null || drag.spin === null) return; let t = drag.turn + (a - drag.spin) / RAD; if (e.shiftKey) t = round(t / 15) * 15; patch = { turn: round(((t + 540) % 360 + 360) % 360 - 180) }; }
      else { // sideways as far as the pointer goes; up and down the picture is away and back, or with Shift off the ground
        const k = (2 * drag.far * tan((camera.fov * RAD) / 2)) / box().height, d = camera.getWorldDirection(V()), ahead = V(d.x, 0, d.z).normalize(), side = V().crossVectors(ahead, UP); if (e.shiftKey) patch = { up: r3(max(-2, drag.up - dy * k)) }; else { const deep = -dy * k / max(0.3, abs(d.y)); patch = { at: [r3(drag.at[0] + side.x * dx * k + ahead.x * deep), r3(drag.at[1] + side.z * dx * k + ahead.z * deep)] }; } }
      drag.last = patch; Object.assign(n.f, patch); put(n); dirty = true; onPlace?.(n.f.i, patch, false);
    };
    const up = (e) => {
      if (drag) { if (e.pointerId !== undefined && e.pointerId !== drag.id) return; const { n, last } = drag; drag = null; from = null; controls.enabled = true; if (last) { arrange(); onPlace?.(n.f.i, last, true); } return; }
      const was = from; from = null; if (!was || e.type === 'pointercancel' || poser.busy()) return; const at = pt(e); if (hypot(at.x - was.x, at.y - was.y) > 4) return; const hit = under(at); if (hit) onPick?.(hit.n.f.i, hit.n.man.rig ? hit.joint : null);
    };
    el.addEventListener('pointerdown', down, true); el.addEventListener('pointermove', move, true); el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true);
    const wheel = (e) => { e.stopPropagation(); wake(); fly = null; moved(); }; el.addEventListener('wheel', wheel); const seenKey = () => { let s = ''; for (const v of camera.position) s += v.toFixed(4); for (const v of camera.quaternion.toArray()) s += v.toFixed(5); return s; };
    const size = () => { const w = max(1, el.clientWidth), h = max(1, el.clientHeight); renderer.setPixelRatio(min((window.devicePixelRatio || 1) * zoom, 2400 / max(w, h))); renderer.setSize(w, h); aspect = w / h; camera.aspect = aspect; camera.updateProjectionMatrix(); controls.rotateSpeed = controls.panSpeed = 1 / zoom; if (scene) layBack(); dirty = true; };
    const watch = new ResizeObserver(size); watch.observe(el); let was = '', drew = 0, last = performance.now();
    const frame = (t) => {
      raf = requestAnimationFrame(frame); const dt = min(0.05, (t - last) / 1000 || 0); last = t; let moving = false, faces = false; for (const n of nodes.values()) if (n.man) { if (n.man.step(dt)) { moving = true; n.stirred = true; } else if (n.stirred) { n.stirred = false; measure(n); arrange(); } faces ||= n.man.faces.length > 0; }
      if (fly) { // (round them, never through them)
        const k = 1 - Math.exp(-dt * 9), a = BALL.setFromVector3(camera.position.clone().sub(controls.target)), b = GOAL.setFromVector3(fly.p.clone().sub(fly.t)), turn = Math.atan2(sin(b.theta - a.theta), cos(b.theta - a.theta)); a.radius += (b.radius - a.radius) * k; a.phi += (b.phi - a.phi) * k; a.theta += turn * k; a.makeSafe(); controls.target.lerp(fly.t, k); camera.position.setFromSpherical(a).add(controls.target);
        if (camera.position.distanceTo(fly.p) < 0.004) { fly = null; onView?.(view()); }
      }
      const n = chosen(), place = ask().mode === 'place' && !!n?.man; if (place !== ring.visible) dirty = true; ring.visible = place; if (place) { ring.position.set(n.f.at[0], n.f.up + 0.012, n.f.at[1]); ring.rotation.y = n.f.turn * RAD; ring.scale.setScalar(max(0.42, n.wide + 0.14)); ring.updateMatrixWorld(true); }
      controls.update(); poser.update(); const now = seenKey(), busy2 = dirty || moving || poser.busy() || t < awake; if (busy2 || now !== was || t - drew > (faces && !still() ? 33 : 1000)) { was = now; drew = t; if (busy2) renderer.shadowMap.needsUpdate = true; dirty = false; renderer.render(scene3, camera); old.splice(0).forEach((m) => m.free()); }
    };
    size(); raf = requestAnimationFrame(frame);
    off = () => { cancelAnimationFrame(raf); clearTimeout(later); watch.disconnect(); el.removeEventListener('pointerdown', down, true); el.removeEventListener('pointermove', move, true); el.removeEventListener('pointerup', up, true); el.removeEventListener('pointercancel', up, true); el.removeEventListener('wheel', wheel); poser.dispose(); controls.dispose(); canvas.remove(); };
    off.size = size;
  }

  const api = {
    // the scene as it is now, and what is known about who is in it (see lookOf)
    show(next, all) {
      scene = { ...next, cast: next.cast.map((f) => ({ ...f, at: [...f.at] })) }; known = all; if (!el) aspect = camera.aspect = ratioOf(scene);
      const ids = new Set(scene.cast.map((f) => f.i)); for (const [i, n] of nodes) if (!ids.has(i)) { drop(n); nodes.delete(i); } let wait = 0;
      for (const f of scene.cast) {
        let n = nodes.get(f.i); if (!n) { n = { holder: new THREE.Group(), f, man: null, w1: 0.35, t1: 1.8, added: !fresh }; nodes.set(f.i, n); scene3.add(n.holder); } n.f = f; const what = madeOf(f, known); if (what === null) { wait += 1; continue; }
        put(n); if (what !== n.what) make(n, what); else if (n.man && !(poser?.busy() && n === chosen())) { const a = lookOf(f, known)?.a; if (a && n.man.pose(a, !el)) { if (el) n.stirred = true; else measure(n); } }
      }
      waiting += wait - (api.held || 0); api.held = wait; arrange(); if (!nodes.size && fresh) { if (scene.view) look(scene.view); else fit([0.42, 0.12, 1], true); } tell();
    },
    // resolves once everyone is there
    ready: () => new Promise((done) => { if (scene && !(waiting + busy)) done(); else heard.push(done); }),
    get there() { return !!scene && !(waiting + busy); },
    look: lookFrom, view, wake() { dirty = true; wake(); }, zoomed(z) { if (z === zoom) return; zoom = z; off.size?.(); },
    // a picture of it as it is seen now, `long` pixels on its long side → a canvas · clear: nothing behind them
    shoot(long = 1000, clear = false) {
      if (fly) { const v = view(); fly = null; look(v); }
      const ratio = ratioOf(scene), w = round(ratio >= 1 ? long : long * ratio), h = round(ratio >= 1 ? long / ratio : long), had = { ratio: renderer.getPixelRatio(), size: renderer.getSize(new THREE.Vector2()), back: scene3.background, ring: ring?.visible }, faces = [...nodes.values()].flatMap((n) => { n.man?.settle(); return n.man?.faces || []; }).map((o) => { const run = o.onBeforeRender; o.onBeforeRender = () => {}; o.userData.express({ shut: o.userData.asleep ? 1 : 0, bright: 0.2 }); return [o, run]; }); // (nobody blinks)
      quiet = true; poser?.update(); if (ring) ring.visible = false; if (clear) scene3.background = null; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = ratio; camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; renderer.render(scene3, camera);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0);
      quiet = false; if (ring) ring.visible = had.ring; scene3.background = had.back; faces.forEach(([o, run]) => { o.onBeforeRender = run; }); if (el) { off.size(); renderer.render(scene3, camera); } else { renderer.setPixelRatio(had.ratio); renderer.setSize(had.size.x, had.size.y, false); } dirty = true; return c;
    },
    dispose() { if (dead) return; dead = true; off(); heard.splice(0).forEach((f) => f()); for (const n of nodes.values()) { n.gone = true; n.man?.free(); } old.splice(0).forEach((m) => m.free()); nodes.clear(); paints.forEach((p) => p.dispose()); own.forEach((o) => o.dispose()); troupe.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
  if (import.meta.env?.DEV && el) window.__stage = { api, nodes, camera, get controls() { return controls; }, get poser() { return poser; }, get ring() { return ring; }, scene3, renderer };
  return api;
}

export const isPerson = (f) => !!personIn(f);
export const toBlob = (canvas, type, quality) => new Promise((done, bad) => { canvas.toBlob((b) => (b ? done(b) : bad(new Error('The picture could not be made.'))), type, quality); });
