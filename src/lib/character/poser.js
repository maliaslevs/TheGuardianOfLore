import * as THREE from 'three';
import { BONE, baseOf, orderOf } from './rig/skeleton';
import { clampToLimits, quatOf } from './rig/pose';
import { aim, moveHips, plantFeet, reach, turnTo } from './rig/move';

// Posing in 3D: dots to pull a part of the body by, and rings to turn the joint
// that is chosen. Works on whatever rig is shown (see rig/posable.js).
//
//   rig()  the rig · options() { on, joint, free } · onPick(joint) · onPose(pose, done) · onDrag(bool)
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), { PI, max, hypot, abs, sin, cos } = Math;
const TINT = { x: '#f87171', y: '#4ade80', z: '#60a5fa' }, UNIT = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
// where the dots are, and what pulling one does
const DOTS = [
  { id: 'head', pull: (p, r, to, d, o) => aim(p, r, [['neck', 0.45], ['head', 1]], 'head', d.point, to, o) },
  { id: 'chest', pull: (p, r, to, d, o) => aim(p, r, [['stomach', 0.6], ['chest', 1]], 'chest', d.point, to, o) },
  { id: 'pelvis', pull: (p, r, to, d, o) => moveHips(p, r, { x: d.stand.x + to.x - d.grab.x, y: max(0.02, d.height + to.y - d.grab.y), z: d.stand.z + to.z - d.grab.z }, d.feet, o) },
  ...['L', 'R'].flatMap((s) => [
    { id: `lowerArm_${s}`, pull: (p, r, to, d, o) => aim(p, r, [[`upperArm_${s}`, 1]], `lowerArm_${s}`, V(), to, o) },
    { id: `hand_${s}`, pull: (p, r, to, d, o) => reach(p, r, 'arm', s, to, o) },
    { id: `lowerLeg_${s}`, pull: (p, r, to, d, o) => aim(p, r, [[`upperLeg_${s}`, 1]], `lowerLeg_${s}`, V(), to, o) },
    { id: `foot_${s}`, pull: (p, r, to, d, o) => {
      reach(p, r, 'leg', s, to, o); const up = to.y - d.floor, k = Math.min(1, max(0, (up - 0.14) / 0.3)); // a foot stays flat until it is well off the ground
      if (d.flat && k < 1) { const own = r.frame(`foot_${s}`).clone(); turnTo(p, r, `foot_${s}`, d.frame.clone().slerp(own.copy(r.frame(`lowerLeg_${s}`)).multiply(quatOf(`foot_${s}`, d.angles)), k), o); }
    } },
  ]),
];
export const PULLS = DOTS.map((d) => d.id);

function disc(fill) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.beginPath(); g.arc(32, 32, 22, 0, PI * 2); g.fillStyle = fill; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(32, 32, 26, 0, PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createPoser({ scene, camera, el, orbit, rig, options, onPick, onPose, onDrag }) {
  const root = new THREE.Group(), own = [], keep = (x) => { own.push(x); return x; }; root.renderOrder = 20; root.visible = false; scene.add(root);
  const flat = (m) => { m.depthTest = false; m.depthWrite = false; m.transparent = true; m.toneMapped = false; return keep(m); };
  const pics = { usual: keep(disc('#7c5cd6')), over: keep(disc('#c4b5fd')), on: keep(disc('#fbbf24')) };
  const dots = DOTS.map((d) => { const s = new THREE.Sprite(flat(new THREE.SpriteMaterial({ map: pics.usual, sizeAttenuation: false }))); s.renderOrder = 22; root.add(s); return { ...d, s, at: V() }; });
  const hoop = keep(new THREE.TorusGeometry(1, 0.014, 8, 96)), rings = ['x', 'y', 'z'].map((k) => { const m = new THREE.Mesh(hoop, flat(new THREE.MeshBasicMaterial({ color: TINT[k], opacity: 0.85 }))); m.renderOrder = 21; root.add(m); return { k, m, axis: V(), on: false }; });
  const centre = V(), ray = new THREE.Raycaster(), plane = new THREE.Plane(), mouse = new THREE.Vector2(); let drag = null, over = null, size = 0.2, spot = null;

  const shown = () => options().on && rig();
  const figure = () => rig().group.matrixWorld;
  const spots = { head: (r) => V().set(0, r.partDims.head.len * 0.62, 0), chest: (r) => V().set(0, r.partDims.chest.len * 0.7, 0), pelvis: () => V() };
  const place = (d) => { const r = rig(); r.at(d.id, d.at); if (spots[d.id]) d.at.add(spots[d.id](r).applyQuaternion(r.frame(d.id))); return d.at; };
  const box = () => el.getBoundingClientRect();
  const screen = (p, b = box(), out = V()) => { out.copy(p).applyMatrix4(figure()).project(camera); return { x: ((out.x + 1) / 2) * b.width, y: ((1 - out.y) / 2) * b.height, back: out.z > 1 }; };
  const pointer = (e, b = box()) => ({ x: e.clientX - b.left, y: e.clientY - b.top });
  const cast = (p, b = box()) => { ray.setFromCamera(mouse.set((p.x / b.width) * 2 - 1, 1 - (p.y / b.height) * 2), camera); return ray.ray; };
  const inside = (p) => p.applyMatrix4(rig().group.matrixWorld.clone().invert());

  // the three ways the chosen joint turns: the same three as its sliders, in the order they are applied
  const lay = () => {
    const { joint, free } = options(), r = rig(), can = joint && BONE[joint]; for (const g of rings) g.m.visible = g.on = false; if (!can) return;
    const q = can.parent ? r.frame(can.parent).clone() : Q(), a = r.pose.joints[joint] || [0, 0, 0]; r.at(joint, centre); size = 0.055 * camera.position.distanceTo(centre.clone().applyMatrix4(figure()));
    for (const c of orderOf(joint).toLowerCase()) { const g = rings.find((x) => x.k === c), i = 'xyz'.indexOf(c), [lo, hi] = can.limits[c]; g.axis.set(...UNIT[c]).applyQuaternion(q); q.multiply(Q().setFromAxisAngle(V().set(...UNIT[c]), a[i])); g.on = g.m.visible = free || hi - lo > 0.01; g.m.position.copy(centre).applyMatrix4(figure()); g.m.quaternion.setFromUnitVectors(V().set(0, 0, 1), g.axis.clone().transformDirection(figure())); g.m.scale.setScalar(size * (c === 'x' ? 1 : c === 'y' ? 1.08 : 0.92)); }
  };
  const ringAt = (g, p, b) => { // how far the pointer is from a ring, and where along it
    const u = V().set(1, 0, 0).applyQuaternion(g.m.quaternion), v = V().set(0, 1, 0).applyQuaternion(g.m.quaternion), R = g.m.scale.x, inv = figure().clone().invert(); let best = { d: Infinity };
    for (let i = 0; i < 72; i++) { const t = (i / 72) * PI * 2, w = g.m.position.clone().addScaledVector(u, cos(t) * R).addScaledVector(v, sin(t) * R), s = screen(w.applyMatrix4(inv), b), d = hypot(s.x - p.x, s.y - p.y); if (d < best.d) best = { d, t }; } return best;
  };
  const what = (e) => {
    const b = box(), p = pointer(e, b), near = e.pointerType === 'touch' ? 26 : 13; let best = null;
    for (const d of dots) { const s = screen(place(d), b); if (s.back) continue; const far = hypot(s.x - p.x, s.y - p.y); if (far < near && (!best || far < best.far)) best = { dot: d, far }; }
    if (best) return best; for (const g of rings) if (g.on) { const { d } = ringAt(g, p, b); if (d < (e.pointerType === 'touch' ? 18 : 8) && (!best || d < best.far)) best = { ring: g, far: d }; } return best;
  };
  const same = (a, b) => (a?.dot || a?.ring) === (b?.dot || b?.ring);

  const copy = (p) => ({ ...p, joints: { ...p.joints }, stand: { ...p.stand } });
  const down = (e) => {
    if (!shown() || e.button > 0 || drag || e.target !== el) return; const hit = what(e); if (!hit) return; const r = rig(), b = box(), p = pointer(e, b); e.stopPropagation(); e.preventDefault(); orbit.enabled = false; el.setPointerCapture?.(e.pointerId);
    drag = { ...hit, id: e.pointerId, from: p, moved: false, pose: copy(r.pose), height: r.height, stand: { ...r.pose.stand } };
    if (hit.dot) {
      const at = place(hit.dot).clone(), id = hit.dot.id; plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V()), at.clone().applyMatrix4(figure())); drag.plane = plane.clone(); const w = cast(p, b).intersectPlane(plane, V()); drag.off = at.clone().sub(inside(w || at.clone().applyMatrix4(figure())));
      Object.assign(drag, { grab: at, point: spots[id]?.(r) || V(), feet: id === 'pelvis' ? plantFeet(r) : null, floor: 0.02 + (r.rest.foot_L?.[1] || 0.07) });
      if (baseOf(id) === 'foot') { drag.frame = r.frame(id).clone(); drag.angles = r.pose.joints[id] || [0, 0, 0]; drag.flat = V().set(0, 1, 0).applyQuaternion(drag.frame).y > 0.94 && at.y < drag.floor + 0.12; }
    } else {
      const g = hit.ring, id = options().joint; g.i = 'xyz'.indexOf(g.k); drag.joint = id; drag.was = (r.pose.joints[id] || [0, 0, 0])[g.i]; drag.axis = g.axis.clone().transformDirection(figure()); drag.centre = g.m.position.clone();
      const look = V().copy(drag.centre).sub(camera.position).normalize(); drag.face = abs(look.dot(drag.axis)) > 0.3; drag.sum = 0;
      if (drag.face) { drag.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(drag.axis, drag.centre); drag.last = cast(p, b).intersectPlane(drag.plane, V())?.sub(drag.centre); if (!drag.last) drag.face = false; }
      if (!drag.face) { const { t } = ringAt(g, p, b), u = V().set(-sin(t), cos(t), 0).applyQuaternion(g.m.quaternion), n = V().set(cos(t), sin(t), 0).applyQuaternion(g.m.quaternion), inv = figure().clone().invert(), at = drag.centre.clone().addScaledVector(n, g.m.scale.x), s0 = screen(at.clone().applyMatrix4(inv), b), s1 = screen(at.addScaledVector(u, g.m.scale.x * 0.1).applyMatrix4(inv), b); drag.way = { x: (s1.x - s0.x) * 10, y: (s1.y - s0.y) * 10 }; }
    }
    onDrag?.(true);
  };
  const move = (e) => {
    if (!drag) { if (!shown() || e.buttons || e.target !== el) return; const h = what(e); if (!same(h, over)) { over = h; el.style.cursor = h ? 'grab' : ''; } return; }
    if (e.pointerId !== drag.id) return; e.stopPropagation(); const b = box(), p = pointer(e, b); if (!drag.moved && hypot(p.x - drag.from.x, p.y - drag.from.y) < 4) return; drag.moved = true; el.style.cursor = 'grabbing'; spot = p;
  };
  // once a frame at most, however often the pointer is heard
  const work = () => {
    if (!drag || !spot) return; const p = spot, r = rig(), { free } = options(), pose = drag.pose; spot = null; if (!r) return;
    if (drag.dot) { const w = cast(p).intersectPlane(drag.plane, V()); if (!w) return; const to = inside(w).add(drag.off); drag.dot.pull(pose, r, to, drag, { free, hold: drag.dot.id === 'pelvis' ? undefined : drag.height }); r.set(pose, { hold: r.height }); }
    else {
      let turn; if (drag.face) { const now = cast(p).intersectPlane(drag.plane, V())?.sub(drag.centre); if (!now) return; const a = drag.last; drag.sum += Math.atan2(V().crossVectors(a, now).dot(drag.axis), a.dot(now)); drag.last = now; turn = drag.sum; }
      else { const { x, y } = drag.way, r0 = (0.033 * el.clientHeight) / (2 * Math.tan((camera.fov * PI) / 360)), ll = max(x * x + y * y, r0 * r0); /* (a ring seen from its side: never faster than that, wherever it is held) */ turn = ((p.x - drag.from.x) * x + (p.y - drag.from.y) * y) / ll; }
      const a = [...(pose.joints[drag.joint] || [0, 0, 0])]; a[drag.ring.i] = drag.was + turn; pose.joints[drag.joint] = free ? a : clampToLimits(drag.joint, a); r.set(pose, { hold: drag.joint === 'pelvis' ? null : drag.height });
    }
    onPose(copy(pose), false);
  };
  const end = (e) => {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return; e.stopPropagation?.(); work(); const d = drag; drag = null; spot = null; orbit.enabled = true; el.style.cursor = ''; if (el.hasPointerCapture?.(d.id)) el.releasePointerCapture(d.id); onDrag?.(false);
    if (d.moved) onPose(copy(d.pose), true); else if (d.dot) onPick(d.dot.id);
  };
  const parent = el.parentElement; // (heard before the camera controls hear it)
  parent.addEventListener('pointerdown', down, true); parent.addEventListener('pointermove', move, true); parent.addEventListener('pointerup', end, true); parent.addEventListener('pointercancel', end, true);

  return {
    busy: () => !!drag,
    // every frame, before it is drawn
    update() {
      work(); root.visible = !!shown(); if (!root.visible) { if (over) { over = null; el.style.cursor = ''; } return; }
      const { joint } = options(), k = (26 / Math.max(1, el.clientHeight)) * 2 * Math.tan((camera.fov * PI) / 360);
      for (const d of dots) { const on = joint === d.id, lit = (drag?.dot || over?.dot) === d; d.s.position.copy(place(d)).applyMatrix4(figure()); d.s.material.map = on ? pics.on : lit ? pics.over : pics.usual; d.s.scale.setScalar(k * (lit ? 1.2 : 1)); d.s.material.opacity = drag && drag.dot !== d ? 0.25 : 0.95; }
      lay(); for (const g of rings) { const lit = (drag?.ring || over?.ring) === g; g.m.material.opacity = drag ? (lit ? 1 : 0.15) : lit ? 1 : 0.7; if (lit) g.m.scale.multiplyScalar(1.03); }
    },
    spotOf: (id) => { const d = dots.find((x) => x.id === id), b = box(), s = screen(place(d), b); return { x: s.x + b.left, y: s.y + b.top }; },
    ringSpot: (k, t = 0.7) => { lay(); const g = rings.find((x) => x.k === k), b = box(), w = V().set(cos(t), sin(t), 0).applyQuaternion(g.m.quaternion).multiplyScalar(g.m.scale.x).add(g.m.position), s = screen(w.applyMatrix4(figure().clone().invert()), b); return { x: s.x + b.left, y: s.y + b.top, on: g.on }; },
    dispose() { parent.removeEventListener('pointerdown', down, true); parent.removeEventListener('pointermove', move, true); parent.removeEventListener('pointerup', end, true); parent.removeEventListener('pointercancel', end, true); scene.remove(root); own.forEach((o) => o.dispose()); },
  };
}
