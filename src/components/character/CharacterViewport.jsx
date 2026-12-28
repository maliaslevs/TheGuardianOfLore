import React, { useEffect, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildFigure } from '@/lib/character/buildFigure';
import { wearCustoms } from '@/lib/character/attachCustom';
import { disposeProc } from '@/lib/character/mesh';
import { kitsIn, listKits, loadKit } from '@/lib/character/rig/partKits';
import { POSE_KEYS, blendPoses, poseOf } from '@/lib/character/rig/pose';
import { SIDE_OF, holdFrom, regrip } from '@/lib/character/heldThings';
import { createPoser } from '@/lib/character/poser';
import { backdrop, studioLights } from '@/lib/character/studio';
import { still } from '@/lib/motion';

const HIGHLIGHT = new THREE.Color('#fbbf24');

// the bone of a model that is closest to a point on its skin
const NEXT = { pelvis: 'stomach', stomach: 'chest', chest: 'neck', neck: 'head' };
function nearest(rig, point) {
  const p = point.clone().applyMatrix4(rig.inverse), line = new THREE.Line3(), at = new THREE.Vector3(); let best = null, far = Infinity;
  for (const id of Object.keys(rig.rest)) {
    const [base, side] = id.split('_'), next = side ? { upperArm: `lowerArm_${side}`, lowerArm: `hand_${side}`, upperLeg: `lowerLeg_${side}`, lowerLeg: `foot_${side}` }[base] : NEXT[id];
    line.start.copy(rig.at(id)); if (next) line.end.copy(rig.at(next)); else line.end.copy(new THREE.Vector3(0, id === 'head' ? 0.16 : base === 'hand' ? -0.14 : 0, base === 'foot' ? 0.14 : 0).multiplyScalar(rig.dims.H)).applyQuaternion(rig.frame(id)).add(line.start);
    line.closestPointToPoint(p, true, at); const d = at.distanceTo(p); if (d < far) { far = d; best = id; }
  } return best;
}

function disposeFigure(fig) {
  disposeProc(fig);
  fig?.traverse((o) => { if (o.userData.ownMat) o.material.dispose(); });
}

const smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const near = (a, b) => ['pelvis', ...Object.keys({ ...a.joints, ...b.joints })].every((id) => (a.joints[id] || [0, 0, 0]).every((v, i) => Math.abs(v - (b.joints[id]?.[i] || 0)) < 0.35));
// everything about a character except how it stands: only this needs it built again
// (how something is held is changed in the hand too)
const lookOf = (a) => JSON.stringify({ ...a, grips: 0, customs: a.customs.map((c) => (SIDE_OF[c.slot] ? [c.id, c.asset_id, c.slot, !!c.pair, c.color] : c)) }, (k, v) => (POSE_KEYS.includes(k) ? undefined : v));
const holdsOf = (a) => JSON.stringify([a.grips, a.customs.filter((c) => SIDE_OF[c.slot])]);

// Rotatable 3D preview of a character on a display base. With onPickPart, a
// click on the figure picks the body part under it; `selected` parts glow.
// posing: { joint, onPose(pose, done) } puts dots and rings on it to pose it by.
// holding: { side, mode: 'move' | 'turn', onHold(hold, done) } goes close to a hand and puts handles on what is in it.
// figureRef.current is the figure on show (for downloading it); onRig is told what
// can be posed: { rig, stiff, found } (stiff: a body model without bones we know; found: see readBones).
// what a head is made from
const faceKey = (a) => JSON.stringify([a.face, a.features, a.hair, a.hairLook, a.facialHair, a.ears]);
export default function CharacterViewport({ appearance, assets = [], className = '', selected = [], onPickPart = null, figureRef = null, posing = null, holding = null, onRig = null, close: upClose = false }) {
  const mountRef = useRef(null);
  const ctx = useRef(null);
  const [failed, setFailed] = useState([]), [close, setClose] = useState(false), [sewing, setSewing] = useState(false);
  const [kits, setKits] = useState({}), [fine, setFine] = useState(null);
  const pickRef = useRef(onPickPart);
  pickRef.current = onPickPart;
  const live = useRef({}); live.current = { posing, holding, free: appearance.free, onRig };

  useEffect(() => {
    const el = mountRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.85; // (or the lit side of a face burns out)
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 50);
    camera.position.set(1.6, 1.5, 4.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    Object.assign(controls, { enableDamping: true, minDistance: 0.4, maxDistance: 9, maxPolarAngle: Math.PI * 0.62 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 48), new THREE.MeshStandardMaterial({ color: '#d9c3cf', roughness: 0.7 }));
    base.position.y = -0.04;
    base.receiveShadow = true;
    scene.add(base); studioLights(scene); scene.background = backdrop();
    const resize = () => {
      const w = el.clientWidth, h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h); if (ctx.current) ctx.current.seen = '';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    // going from one pose to another: a moment, or at once where less should move
    const c = { scene, controls, camera, figure: null, rig: null, way: null, wide: 0.62, aimAt: null, drew: 0, awake: 0, old: [], wake: () => { c.awake = performance.now() + 700; } };
    const ACTS = ['pointermove', 'pointerdown', 'pointerup', 'wheel']; ACTS.forEach((e) => el.addEventListener(e, c.wake, { passive: true }));
    c.go = (to, { now = false, frame = false } = {}) => {
      c.wake(); const r = c.rig; if (!r) return; const had = r.pose, h = r.height; c.way = null;
      r.set(to); const reachOut = Math.max(...r.points.map(({ o, p }) => { const v = p.clone().applyMatrix4(o.matrixWorld); return Math.hypot(v.x, v.z); })); c.wide = Math.max(0.62, Math.min(1.5, reachOut * 0.92));
      if (c.hand) c.toHand(); else if (c.close) c.toFace(); else if (frame) { const top = r.at('head').y + r.partDims.head.len * (r.headUp || 1), low = Math.min(0, r.lowest()); c.aimAt = Math.max(0.3, low + (top - low) * 0.55); }
      if (now || !had || still()) return; c.way = { from: had, h, to, t: 0 }; r.set(had, { hold: h });
    };
    // close to the face, or back to all of it
    c.toFace = () => { const r = c.rig, h = r.partDims.head.len * (r.headUp || 1); c.aim = r.at('head').add(new THREE.Vector3(0, h * 0.5, h * 0.2).applyQuaternion(r.frame('head'))); c.aimAt = null; };
    // close to a hand, from the outside and a little in front
    c.toHand = () => { const o = c.rig.sockets[c.hand === 'L' ? 'leftHand' : 'rightHand']; if (!o) return false; o.updateWorldMatrix(true, false); c.aim = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); c.aimAt = null; return true; };
    c.seeHand = (side) => { c.hand = side; if (!c.rig) return; if (!side) { c.see(c.close); return; } if (c.toHand()) { c.far = 0.95; c.from = new THREE.Vector3(side === 'L' ? 0.72 : -0.72, 0.3, 0.75).normalize(); } };
    c.see = (close) => {
      c.close = close; if (!c.rig) return; const way = camera.position.clone().sub(controls.target).normalize(); if (close) { c.toFace(); c.far = c.rig.partDims.head.len * (c.rig.headUp || 1) * 3.1; c.from = new THREE.Vector3(0.32, 0.03, 1).applyQuaternion(c.rig.frame('head')).normalize(); }
      else { const r = c.rig, top = r.at('head').y + r.partDims.head.len * (r.headUp || 1), low = Math.min(0, r.lowest()); c.aim = new THREE.Vector3(0, Math.max(0.3, low + (top - low) * 0.55), 0); c.aimAt = null; c.far = 4.5; c.from = way.setY(0.13).normalize(); }
    };
    let raf, last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0), w = c.way; last = t; const ease = still() ? 1 : 1 - Math.exp(-dt * 9);
      if (w && c.rig) { w.t = Math.min(1, w.t + dt / 0.3); const k = smooth(w.t), p = blendPoses(w.from, w.to, k); if (w.t >= 1) { c.way = null; c.rig.set(w.to); } else { c.rig.set(p, { quick: true }); c.rig.set(p, { hold: mix(w.h, c.rig.height, k) }); } }
      if (c.aimAt !== null) { const d = (c.aimAt - controls.target.y) * ease; controls.target.y += d; camera.position.y += d; if (Math.abs(c.aimAt - controls.target.y) < 0.002) c.aimAt = null; }
      if (c.aim) { const off = camera.position.clone().sub(controls.target); controls.target.lerp(c.aim, ease); if (c.from) { const l = mix(off.length(), c.far, ease); off.normalize().lerp(c.from, ease).normalize().multiplyScalar(l); if (Math.abs(l - c.far) < 0.004) c.from = null; } camera.position.copy(controls.target).add(off); if (!c.from && controls.target.distanceTo(c.aim) < 0.002) c.aim = null; }
      base.scale.x = base.scale.z = mix(base.scale.x, c.wide / 0.62, ease);
      controls.update(); c.poser.update(); c.grab();
      // drawn while something moves; the face blinks and looks about, so otherwise about thirty times a second, or now and then where less should move
      const seen = [...camera.position.toArray(), ...camera.quaternion.toArray()].map((v) => v.toFixed(5)).join(); if (seen !== c.seen || w || c.aim || t < c.awake || t - c.drew > (still() || document.hidden ? 500 : 32)) { c.seen = seen; c.drew = t; renderer.render(scene, camera); c.old.splice(0).forEach(disposeFigure); } raf = requestAnimationFrame(loop);
    };
    // a click (not a drag) picks the body part under the pointer
    let down = null;
    const ray = new THREE.Raycaster();
    const onDown = (e) => { down = [e.clientX, e.clientY]; };
    const onUp = (e) => {
      const from = down; down = null; if (!from || !pickRef.current || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const fig = ctx.current?.figure; if (c.rig?.kind === 'model') c.rig.group.traverse((m) => { if (m.isSkinnedMesh) m.computeBoundingSphere(); }); // (it has moved since it was last touched)
      const hits = fig ? ray.intersectObject(fig, true).filter((h) => h.object.visible) : [], hit = hits.find((h) => h.object.userData.part); let id = hit?.object.userData.part || null;
      if (c.rig?.kind === 'model') { const skin = hits.find((h) => h.object.isSkinnedMesh); id = skin ? nearest(c.rig, skin.point) : null; } // (one skin over all its bones: the bone that is closest)
      pickRef.current(id);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    // the parts that are chosen glow
    c.glow = (ids) => {
      c.wake(); c.lit = ids; for (const [m, was] of c.glowing || []) { m.material.emissive.copy(was.c); m.material.emissiveIntensity = was.k; } c.glowing = [];
      for (const id of ids) c.parts?.[id]?.traverse((m) => {
        if (!m.isMesh) return; if (!m.userData.proc && !m.userData.ownMat) { m.material = m.material.clone(); m.userData.ownMat = true; }
        if (m.material.emissive) { c.glowing.push([m, { c: m.material.emissive.clone(), k: m.material.emissiveIntensity }]); m.material.emissive.copy(HIGHLIGHT); m.material.emissiveIntensity = 0.45; }
      });
    };
    c.poser = createPoser({
      scene, camera, el: renderer.domElement, orbit: controls, rig: () => c.rig, options: () => ({ on: !!live.current.posing, joint: live.current.posing?.joint, free: live.current.free }),
      onPick: (id) => pickRef.current?.(id), onDrag: (on) => { if (on) c.way = null; }, onPose: (p, done) => { live.current.posing?.onPose(p, done); if (done) c.go(p); },
    });
    // the handles on what is held: arrows to move it, rings to turn it
    const handles = new TransformControls(camera, renderer.domElement); handles.setSpace('local'); handles.setSize(0.85); scene.add(handles.getHelper()); let pulled = false;
    c.grab = () => { const h = live.current.holding, th = h && c.rig?.things?.[h.side], o = th && (h.mode === 'turn' ? th.R : th.G); if (handles.object !== o) { if (o) { handles.setMode(h.mode === 'turn' ? 'rotate' : 'translate'); handles.attach(o); } else if (handles.object) handles.detach(); } };
    const tell = (done) => { const h = live.current.holding, th = h && c.rig?.things?.[h.side]; if (th) h.onHold(holdFrom(th), done); };
    handles.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; c.wake(); if (e.value) pulled = false; else if (pulled) tell(true); });
    handles.addEventListener('objectChange', () => { pulled = true; c.wake(); tell(false); }); c.handles = handles;
    ctx.current = c; if (import.meta.env.DEV) window.__person = c;
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(ctx.current?.later);
      ro.disconnect(); ACTS.forEach((e) => el.removeEventListener(e, c.wake));
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      c.poser.dispose(); handles.detach(); handles.dispose();
      controls.dispose();
      [...c.old, ctx.current.figure].forEach(disposeFigure);
      pmrem.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement); renderer.forceContextLoss(); // (browsers only allow a few at once)
      ctx.current = null;
    };
  }, []);

  // load the part files in use; the figure is rebuilt as each one arrives
  const kitKey = kitsIn(appearance).join('|');
  useEffect(() => {
    let alive = true;
    const all = listKits(assets);
    for (const id of kitKey ? kitKey.split('|') : []) {
      const kit = all.find((k) => k.id === id);
      if (!kit || kits[id]) continue;
      loadKit(kit).then((data) => { if (alive) setKits((m) => ({ ...m, [id]: data })); })
        .catch((e) => { console.warn('Could not load part file', kit.label, e); if (alive) setFailed((f) => [...new Set([...f, kit.label])]); });
    }
    return () => { alive = false; };
  }, [kitKey, assets]);

  // the figure itself, built again whenever its looks change
  const look = lookOf(appearance);
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    const had = c.rig?.pose, first = !c.figure;
    if (c.figure) { c.scene.remove(c.figure); c.old.push(c.figure); } // (let go once the new one is drawn: they share what the graphics card has made ready)
    const soon = !first && performance.now() - (c.madeAt || 0) < 450; // (a slider being dragged: coarse now, and fine as soon as it rests)
    const rough = soon && fine === c.fine; c.fine = fine; clearTimeout(c.later); if (rough) c.later = setTimeout(() => setFine({}), 260);
    // the face is only made again if it is the face that is being changed (the body's softness reaches the cheeks when the slider rests)
    const faced = faceKey(appearance), sameFace = faced === c.faced; if (!rough) { c.faced = faced; c.fat = appearance.body.fat; }
    const fig = buildFigure(rough ? { ...appearance, quick: !sameFace, face: { ...appearance.face, fat: c.fat } } : appearance, kits, { rough: rough && sameFace }); // (it comes in its pose)
    c.madeAt = performance.now(); Object.assign(c, { figure: fig.group, rig: fig, parts: fig.parts, way: null });
    if (figureRef) figureRef.current = fig.group;
    c.scene.add(fig.group);
    c.go(poseOf(appearance), { now: true, frame: first || !had }); c.glow(c.lit || []);
    let alive = true; setSewing(false);
    if (!appearance.customs.length) live.current.onRig?.({ rig: fig, stiff: null, found: null });
    if (appearance.customs.length) wearCustoms(fig, appearance, assets, () => alive, { soon: true, quick: rough }).then(({ rig, failed: f, stiff, found, sewing: sewn }) => {
      if (!alive) return; if (sewn) { const t = rough ? 0 : setTimeout(() => { if (alive) setSewing(true); }, 400); sewn.then((bad) => { clearTimeout(t); if (!alive) return; setSewing(false); c.wake(); if (bad.length) setFailed((l) => [...l, ...bad]); }); } setFailed(f); c.rig = rig; regrip(rig, now.current); live.current.onRig?.({ rig, stiff, found }); if (rig !== fig || rig.things) c.go(poseOf(now.current), { now: true, frame: rig !== fig }); if (c.hand) c.seeHand(c.hand);
    }); else setFailed([]);
    return () => { alive = false; };
  }, [look, assets, kits, fine]);

  // its pose
  const now = useRef(appearance); now.current = appearance;
  const pose = JSON.stringify(POSE_KEYS.map((k) => appearance[k])), shownId = useRef(null);
  useEffect(() => {
    const c = ctx.current, id = appearance.own || appearance.pose, other = shownId.current !== id, first = shownId.current === null; if (!c?.rig || c.poser.busy()) return; shownId.current = id; if (first) return;
    if (c.rig.things) regrip(c.rig, appearance); const to = poseOf(appearance); if (!other && c.way && near(c.way.to, to)) c.way.to = to; else c.go(to, { frame: other, now: !other && near(c.rig.pose, to) }); // (a slider is followed as it moves)
  }, [pose]);

  // close to the face while it is being worked on
  const wasNear = useRef(false); useEffect(() => { if (wasNear.current === upClose) return; wasNear.current = upClose; setClose(upClose); ctx.current?.see(upClose); }, [upClose]);

  // what is held, moved or turned in the hand
  const holds = holdsOf(appearance), held = useRef(holds); useEffect(() => { const c = ctx.current; if (held.current === holds) return; held.current = holds; if (!c?.rig?.things || c.poser.busy()) return; regrip(c.rig, appearance); c.go(poseOf(appearance), { now: true }); }, [holds]);
  const handOf = holding?.side || ''; useEffect(() => { ctx.current?.seeHand(handOf); }, [handOf]);

  const lit = selected.join('|');
  useEffect(() => { ctx.current?.glow(lit ? lit.split('|') : []); }, [lit]);

  return (
    <div className={className}>
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <button type="button" aria-pressed={close} onClick={() => { setClose(!close); ctx.current?.see(!close); }}
        className="absolute bottom-2 left-3 inline-flex items-center gap-1.5 rounded-md border border-border bg-background/80 px-2 py-1 text-xs text-foreground hover:bg-muted">{close ? 'Whole body' : 'Face'}</button>
      <p className="pointer-events-none absolute bottom-2 right-3 ml-3 hidden rounded sm:block bg-background/70 px-2 py-0.5 text-right text-[11px] text-muted-foreground">{holding ? 'Pull the handles to move or turn it · drag beside it to look round' : posing ? 'Pull a dot to move that part · pick a part to turn it · drag beside it to look round' : `Drag to rotate · scroll to zoom${onPickPart ? ' · click a body part to edit it' : ''}`}</p>
      {sewing && <p role="status" className="absolute bottom-12 left-3 flex items-center gap-1.5 rounded-md bg-background/85 px-2 py-1 text-xs text-foreground"><Scissors className="h-3.5 w-3.5 animate-pulse" /> Sewing their clothes to fit…</p>}
      {failed.length > 0 && (
        <p className="absolute bottom-12 left-3 rounded bg-destructive px-2 py-1 text-xs text-destructive-foreground">Couldn't load: {failed.join(', ')}</p>
      )}
    </div>
  );
}