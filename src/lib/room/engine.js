import { byDetail, isPlain } from '@/lib/detailSetting';
import wheelTurn, { isZoom, wheelOn } from '@/lib/wheelTurn';
import * as THREE from 'three';
import { softRoom } from './softRoom';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import './softLight';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createEyes } from '@/lib/ray/eyes';
import { createRays } from '@/lib/ray/rays';
import { createWear } from '@/lib/grain/wear';
import { createReflect } from '@/lib/grain/reflect';
import { eyeNow } from './eye';
import { placesOf, takePlace } from './furniture';
import { setPanes } from '@/lib/grain/glass';
import { setGrime } from '@/lib/grain/grime';

const SIZE = new THREE.Vector3(), MID = new THREE.Vector3();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Runs a room: drawing, looking around, walking, and pointing at things.
//   room: what makes one (see ship.js, office.js) · outside: what the windows look onto
//   onHeavy(): it is slow here even without that; nothing is changed, unless plain is chosen already
//   onSlow(): ray tracing was more than this computer can do, and has been turned off
//   onHover({ station, at?, doc? } | { piece, doc? } | { world } | { toggle } | { afar } | null), onPick(same), onMove()
//   at: which of the places it can be used from · piece: decor or furniture that opens something
const spotName = (s) => (s?.place ? s.place.id : s?.room ? s.room.id : s ? (s.dry ? 'land' : 'sea') : '');
//   onMenu(what was pointed at, { x, y }): a right click, or a finger held still on it (without this a right click is like any other)
export function startRoom(canvas, { room: ship, outside: space, onHover, onPick, onMenu, onMove, onSlow, onHeavy, still = false, start = null }) {
  const HOME = { x: 0, z: 5.2, yaw: 0, pitch: -0.045, ...ship.home }, FRONT = { x: 0, z: -6.4, yaw: 0, pitch: 0.03, ...ship.front };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  let pmrem = new THREE.PMREMGenerator(renderer); const envScene = softRoom(); let airK = 1; // (nothing in it that would show on a ceiling as a lamp that isn't there)
  let env = pmrem.fromScene(envScene, 0.03).texture; scene.environment = env; scene.environmentIntensity = ship.shine ?? 0.3; pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, space.far || 900); camera.rotation.order = 'YXZ';
  scene.add(ship.group, space.group, camera); // (your hands belong to the camera: see use/hands.js)

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.45, 1.05);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  if (ship.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
  if (space.fog) scene.fog = space.fog;
  const me = { ...HOME };
  const rays = createRays({ renderer, camera, scene, root: ship.group, sky: () => space.air?.() }); const eyes = rays && createEyes(renderer); const shine = createReflect({ renderer, scene, from: () => { const b = ship.bounds, p = room.clear(0, b ? (b.z0 + b.z1) / 2 : HOME.z); return [p.x, Math.min(1.6 + floorAt(p.x, p.z), (topAt(p.x, p.z) || 9) - 0.3), p.z]; }, hide: () => { camera.visible = false; ship.setPolish(false); return () => { camera.visible = true; ship.setPolish(quality > 0); }; } }), grain = createWear({ renderer, root: ship.group, shine }); let sharp = 0, eased = 0; // ray tracing, when it is wanted (see lib/ray)
  const s0 = start && ship.stations.get(start);
  let raised = null; // how high the floor is, once there is furniture
  const topAt = (x, z) => (ship.top ? ship.top(x, z) : ship.high || 9), eyeAt = (x, z) => Math.max(0.3, ship.open ? eyeNow() : Math.min(eyeNow(), (topAt(x, z) || 9) - 0.2)); // how high you see from: someone tall stoops under a low ceiling
  const facing = (s) => { const d = s.look.clone().sub(new THREE.Vector3(s.stand.x, eyeAt(s.stand.x, s.stand.z) + (raised ? raised(s.stand.x, s.stand.z) : 0), s.stand.z)); return { x: s.stand.x, z: s.stand.z, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  let trip = null, quality = isPlain() ? 1 : 2, w = 1, h = 1, raf = 0, dead = false, last = performance.now(), hover = '', slow = 0, frames = 0;

  // 2 = everything, 1 = fewer pixels, 0 = no mirror or glow (older computers and phones)
  // Sitting at a screen: the camera moves until the screen fills the view.
  let seat = null; // { k, to, pos, turn, w, h, dist, done }
  const seatView = (s) => {
    s.holder.updateMatrixWorld(true);
    const tan = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(s.h / 2 / (0.93 * tan), s.w / 2 / (0.95 * tan * camera.aspect));
    const turn = s.holder.getWorldQuaternion(new THREE.Quaternion()), pos = s.holder.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, d).applyQuaternion(turn));
    return { pos, turn, d };
  };
  const seatRect = () => { const { d } = seatView(seat.s), tall = 2 * d * Math.tan((camera.fov * Math.PI) / 360), px = h / tall; return { left: (w - seat.s.w * px) / 2, top: (h - seat.s.h * px) / 2, width: seat.s.w * px, height: seat.s.h * px }; };
  const setQuality = (q) => { quality = q; ship.setPolish(q > 0); grain?.quiet(!q); resize(true); };
  const resize = (force) => {
    const nw = canvas.clientWidth || 1, nh = canvas.clientHeight || 1;
    if (!force && nw === w && nh === h) return;
    w = nw; h = nh;
    const pr = dots();
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = Math.min(camera.aspect < 0.9 ? 84 : camera.aspect < 1.4 ? 70 : 60, (2 * Math.atan(Math.tan(Math.PI / 4) / camera.aspect) * 180) / Math.PI); camera.userData.fov = camera.fov; camera.updateProjectionMatrix(); // a little wider than a photo, without stretching the edges
  };

  const keep = () => {
    const b = ship.bounds;
    for (const c of ship.decorBlocks?.length && !ship.storey ? [...ship.blocks, ...ship.decorBlocks] : ship.blocks) { const dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz); if (c.w) { const C = Math.cos(c.a), S = Math.sin(c.a), u = dx * C - dz * S, v = dx * S + dz * C, eu = c.w - Math.abs(u), ev = c.d - Math.abs(v); if (eu > 0 && ev > 0) { const [p, q] = eu < ev ? [Math.sign(u || 1) * c.w, v] : [u, Math.sign(v || 1) * c.d]; me.x = c.x + p * C + q * S; me.z = c.z - p * S + q * C; } continue; } if (d < c.r) { const k = c.r / (d || 1); me.x = c.x + (d ? dx * k : c.r); me.z = c.z + dz * k; } }
    me.x = Math.max(-b.x, Math.min(b.x, me.x)); me.z = Math.max(b.z0, Math.min(b.z1, me.z));
    ship.keep?.(me); // rooms that aren't square
  };
  // where you stand to use something; in the open, if it has been moved against a wall
  const stood = (s) => { const f = facing(s); if (!s.moved) return f; const was = { ...me }; Object.assign(me, f); keep(); const at = new THREE.Vector3(me.x, 0, me.z); Object.assign(me, was); return facing({ stand: at, look: s.look }); };
  if (s0 && !s0.gone) Object.assign(me, stood(s0), { pitch: -0.04 });
  // a little at a time, so that a ledge or a railing in between stops you; you slide along it
  const step = (fwd, side) => {
    if ((fwd || side) && room.using?.stir()) return; // you get up from a chair before you walk
    const dx = -Math.sin(me.yaw) * fwd + Math.cos(me.yaw) * side, dz = -Math.cos(me.yaw) * fwd - Math.sin(me.yaw) * side, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)), can = room.decor?.canStep;
    for (let i = 0; i < n; i++) { const was = { x: me.x, z: me.z }; let ok = false; for (const [a, b] of [[1, 1], [1, 0], [0, 1]]) { me.x = was.x + (dx * a) / n; me.z = was.z + (dz * b) / n; keep(); if (!can || can(was, me)) { ok = true; break; } } if (!ok) { Object.assign(me, was); return; } }
  };
  let rise = 0; const floorAt = (x, z) => Math.min(room.decor?.ground?.(x, z) || ship.ground?.(x, z) || 0, Math.max(0, topAt(x, z) - eyeAt(x, z) - 0.2)); // how high you stand: on a raised floor, or on something that lifts you
  const go = (to, ms = 1100) => new Promise((done) => {
    setHover(null);
    if (trip) trip.done(false);
    const { path, even, ...end } = to; if (still) { Object.assign(me, end, path?.(1)); trip = null; done(true); return; } // (path: k → where one is on the way there, when that is not a straight line · even: at the same speed all the way)
    trip = { from: { ...me }, to: { ...me, ...end, yaw: turnTo(me.yaw, end.yaw ?? me.yaw) }, t: 0, ms, done, path, even };
  });

  // pointing
  const ray = new THREE.Raycaster(), at = new THREE.Vector2();
  const aim = (e) => { const r = canvas.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); return ray; };
  // something that stands on or in something else is what you mean when you point at both
  const bulk = (o) => { o.geometry.boundingBox || o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(SIZE); return SIZE.x * SIZE.y * SIZE.z * Math.abs(o.matrixWorld.determinant()); };
  const within = (a, b) => bulk(a) < bulk(b) * 0.7 && b.geometry.boundingBox.containsPoint(b.worldToLocal(a.geometry.boundingBox.getCenter(MID).applyMatrix4(a.matrixWorld)));
  const stationOf = (id) => (id === 'piece' ? room.decor?.station : ship.stations.get(id));
  let greet = false; // somebody to walk as has just come
  // from a place with a wall at one's back, where whoever one walks as can't be seen: a few steps on → where, or null
  const inward = (from) => {
    const clear = room.decor?.clearWay || ship.clearWay; if (!clear) return null; const was = { ...me }, back = new THREE.Vector3(), eye = new THREE.Vector3(), free = () => { back.set(Math.sin(me.yaw), 0, Math.cos(me.yaw)); eye.set(me.x, eyeAt(me.x, me.z) + floorAt(me.x, me.z), me.z); return clear(eye, back, 2.6); };
    Object.assign(me, from); let to = null; if (free() < 1.4) { for (let i = 0; i < 26 && free() < 2.5; i++) { const x = me.x, z = me.z; step(0.1, 0); if (Math.hypot(me.x - x, me.z - z) < 0.02) break; } if (Math.hypot(me.x - from.x, me.z - from.z) > 0.2) to = { ...from, x: me.x, z: me.z }; }
    Object.assign(me, was); return to;
  };
  let walker = null, following = true, steps = 0; // who you walk about as, seen from behind (see character/walker.js)
  let tool = null, gripped = null; // decorating: the tool takes the pointer whenever it is on a piece
  // The reach of something big and open, like a staircase, may be all round you or stand before a door: it is only meant when it is truly pointed at
  const around = (x, hits) => {
    const o = x.object, id = o.userData.decor; if (!id || !room.decor?.meets) return false;
    o.geometry.boundingBox || o.geometry.computeBoundingBox(); const inside = o.geometry.boundingBox.containsPoint(o.worldToLocal(MID.copy(camera.position)));
    return (inside || (bulk(o) > 4 && hits.some((h) => h !== x && h.distance > x.distance))) && !room.decor.meets(id, ray);
  };
  const boxOf = (o) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
  const point = (e) => {
    aim(e); if (tool) return null; const who = room.folk?.touched(ray); if (who && who.d < 14 && (!room.decor || room.decor.clearWay(ray.ray.origin, ray.ray.direction, who.d) > who.d - 0.06)) return { person: who.id }; // somebody of the town, with nothing before them
    const hits = ray.intersectObjects([...ship.targets().filter((o) => !o.userData.gone), ...(room.decor?.hits() || [])], false), world = hits.find((x) => x.object.userData.world); if (world) return { world: world.object.userData.world }; // planets sit inside the table's reach, so they win
    const book = hits.find((x) => x.object.userData.book), page = hits.find((x) => x.object.userData.sheet), boxes = hits.filter((x) => !x.object.userData.book && !x.object.userData.sheet && !around(x, hits)); let hit = boxes[0]; for (const x of boxes.slice(1)) if (within(x.object, hit.object)) hit = x;
    const u = hit?.object.userData || {}, case_ = book?.object.userData.decor; // a book stands inside its shelf's reach
    if (book && (!hit || (case_ ? u.decor === case_ : u.station === 'documents'))) return { station: 'documents', doc: book.object.userData.book(book), ...(case_ ? { piece: case_ } : { at: u.at }) };
    if (page && (!hit || u.decor === page.object.userData.decor)) return { piece: page.object.userData.decor, sheet: page.object.userData.sheet(page) }; // a map lying on a table
    // furniture that opens nothing can still be sat on, picked up and so on: only where it is truly pointed at
    const near = room.decor?.touched?.(ray); if (near && (!hit || near.d < hit.distance || boxOf(hit.object).containsPoint(hit.object.worldToLocal(MID.copy(near.p))))) { const own = u.decor && room.decor.feel(u.decor, ray.ray.origin, ray.ray.direction); if (!own || near.d < own.d + 0.004) return { piece: near.id, at: near.p, n: near.n, use: true }; }
    if (!hit) { const far = room.afar?.(ray.ray); return far ? { afar: far } : null; } // something in the room beyond
    return u.decor ? { piece: u.decor } : u.toggle ? { toggle: u.toggle } : { station: u.station, at: u.at };
  };
  const setHover = (t) => { const s = t?.at && !t.piece && ship.stations.get(t.station), k = t ? (t.person ? `f:${t.person}` : t.doc ? `d:${t.doc}` : t.afar ? `a:${t.afar}` : t.piece ? `p:${t.piece}${t.sheet ? `:${t.sheet.m}${t.sheet.fl}:${spotName(t.sheet.spot)}` : ''}` : t.station && `${t.station}${s ? placesOf(s).indexOf(t.at) : ''}`) || (t.toggle ? `t:${t.toggle}` : `w:${t.world.id}`) : ''; if (k === hover) return; hover = k; if (s) takePlace(s, t.at); ship.highlight(t?.piece && !t.doc ? null : t?.station, t?.world?.id, t?.toggle, t?.doc); room.decor?.glow(t?.piece && !t.doc && !t.sheet ? t.piece : null); canvas.style.cursor = t ? 'pointer' : 'grab'; onHover(t); };
  let drag = null; const fingers = new Map(); let pinch = 0;
  let pressing = 0; const down = (e) => { if (seat) return; canvas.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, e); if (tool && fingers.size === 1 && e.button === 0 && tool.down(aim(e), at)) { gripped = e.pointerId; cancel(); canvas.style.cursor = 'grabbing'; return; } drag = { x: e.clientX, y: e.clientY, moved: 0 }; pinch = 0; clearTimeout(pressing); if (onMenu && !tool && e.pointerType === 'touch' && fingers.size === 1) { const mine = drag; pressing = setTimeout(() => { if (drag !== mine || mine.moved >= 7 || fingers.size !== 1) return; const t = point(e); if (t && !t.afar) { drag = null; onMenu(t, { x: e.clientX, y: e.clientY }); } }, 520); } };
  const noMenu = (e) => { if (onMenu) e.preventDefault(); };
  const move = (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
    if (gripped !== null) { if (gripped === e.pointerId) tool?.move(aim(e), at); return; }
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) { cancel(); step((d - pinch) * 0.012, 0); } pinch = d; if (drag) drag.moved = 99; return; }
    if (seat) return;
    if (!drag) { if (e.pointerType !== 'touch') { if (tool) canvas.style.cursor = tool.over(aim(e)) || 'grab'; else setHover(point(e)); } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (drag.moved < 7) return;
    cancel(); me.yaw += dx * 0.0032; me.pitch = Math.max(-1, Math.min(0.9, me.pitch + dy * 0.0028)); setHover(null); onMove();
  };
  const up = (e) => {
    fingers.delete(e.pointerId); if (gripped === e.pointerId) { gripped = null; tool?.up(); canvas.style.cursor = 'grab'; return; }
    const d = drag; drag = null;
    clearTimeout(pressing); if (!d || d.moved >= 7 || e.type === 'pointercancel') return;
    if (onMenu && !tool && (e.button === 2 || (e.button === 0 && e.ctrlKey))) { const t = point(e); if (t && !t.afar) onMenu(t, { x: e.clientX, y: e.clientY }); return; } // (Control and a click is a right click on a Mac)
    if (tool?.click(aim(e))) return;
    const t = point(e); if (t) { onPick(t); return; } if (room.using?.stir()) return;
    const low = ray.intersectObject(ship.floor, false)[0], deck = room.decor?.deckAt?.(ray.ray), f = deck && (!low || deck.d < low.distance) ? { point: deck.p } : low; // walk to where the floor was clicked
    if (f) { const was = { ...me }; me.x = f.point.x; me.z = f.point.z; keep(); const to = { ...me }; Object.assign(me, was); go(to, 700); onMove(); }
  };
  const cancel = () => { if (trip) { const t = trip; trip = null; t.done(false); } };
  const turning = wheelTurn(), onPiece = wheelOn();
  const wheel = (e) => { e.preventDefault(); if (seat) return; if (tool?.turn && (gripped !== null || (!isZoom(e) && onPiece(e, () => tool.turns?.(aim(e)))))) { const by = turning(e); if (by) tool.turn(by); return; } /* a piece in your hand turns, or the chosen one under the pointer */ cancel(); const k = e.shiftKey ? RUN : 1; step(k * Math.max(-0.6, Math.min(0.6, -(e.deltaY || e.deltaX) * 0.004)), 0); onMove(); };
  let resting = 0; // (above 0: something is open in front of the room, and it keeps still)
  let fast = false; const RUN = 2.4; // Shift is held: walk faster
  const held = new Set(), KEYS = { w: [1, 0, 0], arrowup: [1, 0, 0], s: [-1, 0, 0], arrowdown: [-1, 0, 0], a: [0, -1, 0], d: [0, 1, 0], arrowleft: [0, 0, 1], arrowright: [0, 0, -1] };
  const typing = (e) => e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]') || e.metaKey || e.ctrlKey || e.altKey;
  const keydown = (e) => { fast = e.shiftKey; if (!seat && tool?.key(e)) { e.preventDefault(); return; } const k = e.key.toLowerCase(); if (seat || resting || typing(e) || !KEYS[k]) return; e.preventDefault(); held.add(k); cancel(); onMove(); };
  const keyup = (e) => { fast = e.shiftKey; held.delete(e.key.toLowerCase()); };
  const letGo = () => { held.clear(); fast = false; };
  const leave = () => { if (!drag) setHover(null); };
  canvas.addEventListener('contextmenu', noMenu); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false }); window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', letGo);

  // The computer took the graphics away for a moment (sleep, another heavy program): the reflections and shadows were drawn once, so draw them again.
  const back = () => { if (dead) return; pmrem = new THREE.PMREMGenerator(renderer); const was = env; env = pmrem.fromScene(envScene, 0.03).texture; scene.environment = env; pmrem.dispose(); was.dispose(); shine.again(); renderer.shadowMap.needsUpdate = true; };
  canvas.addEventListener('webglcontextrestored', back);
  const dots = () => (quality === 2 ? Math.min(window.devicePixelRatio || 1, byDetail(1, 1.5, 2)) : 1);
  // A room goes with the hours: by day its lamps hardly show beside what comes in at the windows, at night they are all it has.
  // (done round each picture, so whoever sets the lamps never has to know)
  let ownLights = [], lookedAt = -1e9; const undo = [];
  const withHours = () => {
    const a = ship.sunless ? null : space.air?.(); undo.length = 0; if (a?.day === undefined) return; const { day } = a, now = performance.now(); if (now - lookedAt > 500) { lookedAt = now; ownLights = []; ship.group.traverse((o) => { if (o.isLight) ownLights.push(o); }); }
    const lamp = 1.06 - day * 0.56, soft = ship.night ? 1 : 0.4 + day * 1.05; for (const l of ownLights) { undo.push(l, l.intensity); l.intensity *= l.isPointLight || l.isSpotLight ? lamp : soft; } scene.environmentIntensity *= 0.45 + day * 0.75;
  };
  const draw = () => { scene.environmentIntensity = (ship.shine ?? 0.3) * airK; withHours(); if (quality > 0) shine.step(); grain?.look(scene.environmentIntensity); if (rays?.on) { scene.updateMatrixWorld(); rays.draw(Math.floor(w * dots()), Math.floor(h * dots())); } renderer.toneMappingExposure = rays?.on && rays.info().size ? eyes.k : 1; if (quality > 0) composer.render(); else renderer.render(scene, camera); for (let i = 0; i < undo.length; i += 2) undo[i].intensity = undo[i + 1]; if (rays?.on && quality > 0 && rays.info().size) eyes.look(composer.writeBuffer.texture, space.air?.().day ?? 0.3); };
  const frame = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (((seat?.k === 1 && seat.to === 1 && seat.rested > 3) || (resting && !seat && !trip && ++resting > 4)) && canvas.clientWidth === w && canvas.clientHeight === h) { last = now; return; } // nothing moves behind a screen in use, or an open book
    const raw = Math.max(0, now - last), dt = Math.min(0.06, raw / 1000); last = now;
    resize();
    if (trip) { const j = trip; j.t += Math.min(250, raw); const n = Math.min(1, j.t / j.ms), k = j.even ? n : ease(n); for (const p of ['x', 'z', 'yaw', 'pitch']) me[p] = j.from[p] + (j.to[p] - j.from[p]) * k; if (j.path) Object.assign(me, j.path(k)); if (j.t >= j.ms) { trip = null; j.done(true); } }
    held.forEach((k) => { const [f, s, t] = KEYS[k]; me.yaw += t * dt * 1.5; const k2 = fast ? RUN : 1; step(f * dt * 2.6 * k2, s * dt * 2.2 * k2); });
    ship.update(dt, still); room.decor?.update(dt, still); room.surfaces?.update(dt); room.folk?.update(dt, still); if (!still && space.update(dt, camera, (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))) === true) sunny(room.daylight || 1);
    const sway = still || rays?.on ? 0 : Math.sin(now * 0.0006) * 0.006;
    const up = floorAt(me.x, me.z); rise = still || Math.abs(up - rise) < 0.002 ? up : rise + (up - rise) * (1 - Math.exp(-dt * 9)); camera.position.set(me.x, eyeAt(me.x, me.z) + rise + sway, me.z); camera.rotation.set(me.pitch, me.yaw, 0);
    if (greet && walker?.there && !trip) { greet = false; const to = following && !held.size && !seat && !tool && !room.using?.active() && inward({ ...me }); if (to) go(to, 900); }
    const wet = (up < 0 && ship.poolAt?.(me.x, me.z)) || 0; walker?.frame(dt, camera, { x: me.x, z: me.z, floor: rise, wet: wet > 0.1, swim: wet > 1.1, shoal: wet, lift: wet > 1.1 ? 0.5 : 0, sill: wet > 1.1 ? 0.1 : null, yaw: me.yaw, pitch: me.pitch, on: following && !seat && !tool && !room.using?.active(), still, clear: room.decor?.clearWay || ship.clearWay }) && ++steps % 2 && (renderer.shadowMap.needsUpdate = true);
    if (seat) {
      seat.k = still ? seat.to : Math.max(0, Math.min(1, seat.k + (seat.to ? 1 : -1) * Math.min(250, raw) / 750));
      const v = seatView(seat.s), e = seat.k * seat.k * (3 - 2 * seat.k); camera.position.lerp(v.pos, e); camera.quaternion.slerp(v.turn, e);
      if (seat.k === seat.to) { const was = seat; seat.rested = (seat.rested || 0) + 1; if (!seat.to) seat = null; if (was.done) { const f = was.done; was.done = null; f(true); } }
    }
    if (!space.fixed) space.group.position.set(me.x * 0.9, 0, me.z * 0.9);
    if (!seat) room.using?.update(dt, still);
    draw();
    // step down when the computer can't keep up (long gaps are a hidden tab, not slowness)
    if (++frames > 25 && raw < 400) {
      slow = slow * 0.96 + raw * 0.04;
      if (rays?.on && frames > (eased ? 60 : 34)) { if (slow > 27 && !rays.busy) { if (!rays.ease(-1) && slow > 45) { rays.set(0); onSlow?.(); } frames = 0; slow = 0; sharp = 0; eased++; } else if (slow < 13.5 && !rays.settled && ++sharp > 90) { rays.ease(1); frames = 0; slow = 0; sharp = -240; } } // finer rays, or fewer
      else if (frames > 100 && slow > 38 && quality > 0) { if (isPlain()) setQuality(quality - 1); else onHeavy?.(); frames = 0; slow = 0; }
    }
  };
  const sunny = (k) => space.group.traverse((o) => { if (!o.isLight) return; const u = o.userData; if (o.intensity !== u.dayNow) u.dayUsual = o.intensity; o.intensity = u.dayNow = u.dayUsual * k; }); // k: how much daylight the room is given
  const room = {
    ship, space, camera, canvas, me, go, fov: () => camera.userData.fov || camera.fov,
    // where someone who goes there ends up, with everything that is in the way · how high their eyes are there
    clear: (x, z) => { const was = { ...me }; me.x = x; me.z = z; keep(); const to = { x: me.x, z: me.z }; Object.assign(me, was); return to; }, eyeOver: (x, z) => eyeAt(x, z) + floorAt(x, z),
    ahead: () => { // what is in the middle of the picture, or else the nearest thing to it that is within reach
      const r = canvas.getBoundingClientRect(), at = (x, y) => { const t = point({ clientX: r.left + r.width / 2 + x * r.height, clientY: r.top + r.height * (0.52 + y) }); return t && (t.piece || t.station || t.person) ? t : null; };
      const mid = at(0, 0); if (mid) return mid; for (const [R, n] of [[0.07, 6], [0.15, 8], [0.25, 10]]) for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI * 2 / n), t = at(Math.cos(a) * R, Math.sin(a) * R); if (t) return t; }
      const f = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), v = new THREE.Vector3(); let best = null; for (const it of room.decor?.all() || []) { const P = room.decor.part(it.i); if (!P || !room.decor.purpose(it.i)) continue; P.box.getCenter(v).applyMatrix4(P.node.matrixWorld).sub(MID.set(me.x, 0, me.z)).setY(0); const d = v.length(), near = d - Math.max(P.size.x, P.size.z) / 2, c = d < 0.05 ? 1 : v.dot(f) / d; if (near > 1.7 || (c < 0.8 && near > 0.25)) continue; const k = near + (1 - c) * 2; if (!best || k < best.k) best = { k, piece: it.i, use: true }; } return best;
    },
    // what the planet's clock says: the sky and the season outside (null: the time of day the room has for itself)
    setMoment(r) { if (!space.setMoment) return; space.setMoment(r); ship.setMoment?.(r); sunny(room.daylight || 1); if (ship.setSeason?.(r?.look.on ? r.look : null, space.climate)) room.surfaces?.fresh(); if (ship.fell) { room.decor?.thinned(); room.shadows(true); } }, // (fell: the trees have lost some leaves, or have them back)
    setDesign(d) { room.daylight = Number(d.daylight) || 1; ship.setDesign(d); space.setColours(d); const k = Number(d.daylight) || 1; sunny(k); airK = 0.5 + k * 0.5; renderer.toneMappingExposure = 1; setPanes(d); setGrime(d); room.surfaces?.set(d); grain?.set(d); room.decor?.switchAll(); rays?.stale(); shine.stale(); },
    // less movement: nothing sways, falls or flashes, and you are at once where you are going
    setStill(v) { if (v === still) return; still = v; space.calm?.(v); if (room.space.setColours && !dead) sunny(room.daylight || 1); renderer.shadowMap.needsUpdate = true; }, get still() { return still; },
    goTo: (id, ms) => { const s = stationOf(id); return s && !s.gone ? go(stood(s), ms) : Promise.resolve(false); },
    home: () => go((walker?.there && following && inward(HOME)) || HOME, 1300),
    // sit down at a screen (resolves once there), where it is on the page, and stand up again
    sit: (id) => new Promise((done) => { const s = stationOf(id); if (!s?.holder || s.gone) { done(false); return; } room.using?.stop(); cancel(); setHover(null); seat = { s, k: seat?.k || 0, to: 1, done }; }),
    seatRect: () => (seat ? seatRect() : null),
    rest(on) { resting = on ? 1 : 0; if (on) { letGo(); setHover(null); } },
    standUp: () => new Promise((done) => { if (!seat) { done(true); return; } seat.to = 0; seat.rested = 0; seat.done = done; }),
    // something new may need painting · own: it doesn't ('sun': only the light has moved)
    shadows: (own) => { shine.stale(own !== 'sun'); if (own !== 'sun') rays?.stale(); if (own !== 'sun' || !rays?.on) renderer.shadowMap.needsUpdate = true; if (!own) room.surfaces?.fresh(); },
    // who you walk as: made with createWalker's settings, or null for your own eyes · seen: from behind, not through their eyes
    walkAs(make) { walker?.drop(); walker = make ? make(scene) : null; greet = !!make; renderer.shadowMap.needsUpdate = true; }, follow(seen) { following = seen; }, get walker() { return walker; },
    // the people of the town who are in here (see indoorFolk.js), or null
    scene, folk: null, setFolk(f) { room.folk?.drop(); room.folk = f; renderer.shadowMap.needsUpdate = true; },
    stirred() { renderer.shadowMap.needsUpdate = true; }, // someone moves
    // 0: none · 1: as fine as the computer can keep up with · 2: finer
    rays, eyes, grain, shine, setRays(k) { if (!rays || k === rays.level) return; rays.set(k); eyes.blink(); slow = 0; frames = 0; sharp = 0; renderer.shadowMap.needsUpdate = true; },
    // open the hatch and float out through it; resolves once outside
    leaveBy: async (id) => { const s = ship.stations.get(id); if (!s?.out || s.gone || still) return true; ship.openHatch(); await new Promise((r) => setTimeout(r, 850)); return dead ? false : go({ ...facing(s), ...s.out }, 900); },
    frontWindow: () => go(FRONT, 1300),
    shot: () => { rays?.finish(Math.floor(w * dots()), Math.floor(h * dots())); draw(); return canvas.toDataURL('image/jpeg', 0.85); }, // what is on screen now
    tick: (ms) => { cancelAnimationFrame(raf); frame(last + ms); }, // one picture, that much later (for testing)
    setQuality, draw, state: () => ({ ...me, y: floorAt(me.x, me.z), eye: eyeAt(me.x, me.z), quality, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    stop() {
      dead = true; rays?.dispose(); grain?.dispose(); shine.dispose(); eyes?.dispose(); room.using?.dispose(); room.folk?.drop(); canvas.removeEventListener('webglcontextrestored', back); cancelAnimationFrame(raf); cancel(); room.surfaces?.dispose(); room.decor?.dispose();
      clearTimeout(pressing); canvas.removeEventListener('contextmenu', noMenu); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', letGo);
      space.dispose(); space.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); ship.dispose(); env.dispose(); envScene.dispose?.(); bloom.dispose(); composer.dispose(); renderer.dispose(); setTimeout(() => { if (!canvas.isConnected) renderer.forceContextLoss(); }, 0); // (browsers only allow a few at once)
    },
    // for decorating: who takes the pointer, a line through a point of the picture (−1…1), and back again
    setTool(t) { if (t) room.using?.stop(); tool = t; gripped = null; setHover(null); canvas.style.cursor = 'grab'; },
    cast: (x, y) => { camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(x, y), camera); return ray; }, project: (v) => v.project(camera),
  };
  raised = floorAt; if (still) space.calm?.(true); resize(true); raf = requestAnimationFrame(frame);
  return room;
}