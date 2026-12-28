import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from '@/lib/orbitControls';
import { wearCustoms } from '@/lib/character/attachCustom';
import { buildFigure } from '@/lib/character/buildFigure';
import { disposeProc } from '@/lib/character/mesh';
import { poseOf, withPose } from '@/lib/character/rig/pose';
import { backdrop, studioLights } from '@/lib/character/studio';
import { gaitOf } from '@/lib/character/walker';
import { putOn } from '@/lib/character/wearKinds';
import { cutOf, slotOf } from '@/lib/fashion/design';
import { wearSewn } from '@/lib/fashion/sewn';
import { still } from '@/lib/motion';

const POSES = [['idle', 'Stand'], ['walk', 'Walk'], ['sit', 'Sit']];
// where to look for each kind: how high the middle is and how much is seen, of how tall they are
const FRAME = { top: [0.7, 0.62], dress: [0.5, 1.12], skirt: [0.36, 0.86], trousers: [0.32, 0.8] };

// The garment that is being designed, on somebody. A new cut is sewn in the background while the last one stays on; a new colour is there at once.
//   ref: { snap() → a small picture of it, as a data address }
export default forwardRef(function StudioView({ a, assets, design, onSewn }, ref) {
  const mount = useRef(null), ctx = useRef(null), [pose, setPose] = useState('idle'), [busy, setBusy] = useState(true), [bad, setBad] = useState(''), now = useRef({}); now.current = { design, pose, onSewn };

  useEffect(() => {
    const el = mount.current, renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.82; el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env; scene.background = backdrop(); studioLights(scene);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 0.08, 64), new THREE.MeshStandardMaterial({ color: '#d9c3cf', roughness: 0.7 })); floor.position.y = -0.04; floor.receiveShadow = true; scene.add(floor);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 40), orbit = new OrbitControls(camera, renderer.domElement); Object.assign(orbit, { enableDamping: true, minDistance: 0.5, maxDistance: 8, maxPolarAngle: Math.PI * 0.6 });
    const c = { scene, camera, orbit, renderer, fig: null, worn: null, shown: '', wake: 0, kind: '' }; c.stir = () => { c.wake = performance.now() + 700; };
    c.frame = (kind) => { const [mid, tall] = FRAME[kind], h = c.fig?.high || 1.75, d = (h * tall) / 2 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect * 1.25), dir = camera.position.clone().sub(orbit.target); if (!c.kind) dir.set(0.35, 0.1, 1); const small = el.clientWidth < 500 ? 1 : 0; orbit.target.set(0, h * (mid + small * 0.07), 0); /* (on a phone the buttons lie over the top) */ camera.position.copy(orbit.target).addScaledVector(dir.normalize(), d * (1 + small * 0.12)); c.kind = kind; c.stir(); };
    const size = () => { const w = el.clientWidth, h = Math.max(1, el.clientHeight); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); c.stir(); }, ro = new ResizeObserver(size); ro.observe(el); size();
    const ACTS = ['pointermove', 'pointerdown', 'wheel']; ACTS.forEach((e) => el.addEventListener(e, c.stir, { passive: true }));
    let raf = 0, drew = 0; const loop = (t) => {
      raf = requestAnimationFrame(loop); orbit.update(); const walking = now.current.pose === 'walk' && c.fig && !still();
      if (walking && t - drew > 30) { c.fig.rig.set(gaitOf(c.idle, 1.15, (t / 1080) % 1, {}, 0.5)); c.stir(); }
      if ((t < c.wake && (!walking || t - drew > 30)) || t - drew > 400) { drew = t; renderer.render(scene, camera); }
    }; raf = requestAnimationFrame(loop);
    ctx.current = c; if (import.meta.env.DEV) window.__studio = c;
    return () => { cancelAnimationFrame(raf); ro.disconnect(); ACTS.forEach((e) => el.removeEventListener(e, c.stir)); orbit.dispose(); c.gone = true; disposeProc(c.fig?.group); env.dispose(); pm.dispose(); renderer.dispose(); renderer.domElement.remove(); renderer.forceContextLoss(); ctx.current = null; };
  }, []);

  // whoever tries it on, with all else they wear
  const slot = slotOf(design), who = JSON.stringify([a, slot]);
  useEffect(() => {
    const c = ctx.current; let alive = true; const dressed = { ...a, ...putOn(a, { id: 'studio', design }, slot), rightHand: 'none', leftHand: 'none', back: 'none' }, look = { ...dressed, customs: dressed.customs.filter((x) => x.asset_id !== 'studio' && x.slot !== 'body') };
    // (their body is made for something sewn over it)
    const rig = buildFigure({ ...look, sewn: slot !== 'bottom' || look.customs.some((x) => x.sewn) }, {}); if (c.fig) { c.scene.remove(c.fig.group); disposeProc(c.fig.group); } c.worn = null; c.shown = ''; c.scene.add(rig.group); c.idle = poseOf({ ...look, ...withPose('idle') }); rig.set(c.idle);
    c.fig = { rig, group: rig.group, a: look, high: rig.at('head').y + rig.partDims.head.len }; c.frame(design.kind); if (now.current.pose === 'sit') rig.set(poseOf({ ...look, ...withPose('sit') }));
    if (look.customs.length) wearCustoms(rig, look, assets, () => alive, { soon: true }).then(({ sewing }) => { c.stir(); sewing?.then(c.stir); });
    return () => { alive = false; };
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  // the garment
  const cut = JSON.stringify(cutOf(design, a.feet)), all = JSON.stringify(design);
  useEffect(() => {
    const c = ctx.current; if (!c.fig) return undefined; const key = `${who}${cut}`; if (c.shown === key) { c.worn?.recolor(design); c.stir(); return undefined; }
    let alive = true; setBusy(true); setBad(''); now.current.onSewn?.(false); const { fig } = c;
    const t = setTimeout(() => wearSewn(fig.rig, fig.a, design, { first: true, alive: () => alive && c.fig === fig && !c.gone, before: () => { c.worn?.off(); c.worn = null; } }).then((w) => { if (!w) return; c.worn = w; c.shown = key; w.recolor(now.current.design); c.stir(); setBusy(false); now.current.onSewn?.(true); })
      .catch((err) => { console.error('Could not be sewn', err); if (alive) { setBusy(false); setBad('That could not be sewn. Change something about the cut and it is tried again.'); } }), c.worn ? 350 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [who, cut, all]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (p) => { setPose(p); const c = ctx.current; if (!c.fig) return; if (p !== 'walk') c.fig.rig.set(p === 'sit' ? poseOf({ ...c.fig.a, ...withPose('sit') }) : c.idle); c.stir(); };

  useImperativeHandle(ref, () => ({
    snap() {
      const c = ctx.current; if (!c?.fig || !c.worn) return ''; const { renderer, scene, camera, orbit, fig } = c, was = [camera.position.clone(), camera.quaternion.clone(), camera.aspect], ratio = renderer.getPixelRatio(), dims = renderer.getSize(new THREE.Vector2()), back = scene.background, stood = fig.rig.pose;
      let url = ''; try {
        fig.rig.set(c.idle); const [mid, tall] = FRAME[now.current.design.kind], y = fig.high * mid, d = (fig.high * tall * 1.02) / 2 / Math.tan((camera.fov * Math.PI) / 360); camera.position.set(d * 0.3, y + d * 0.05, d * 0.95); camera.lookAt(0, y, 0); camera.aspect = 1; camera.updateProjectionMatrix(); renderer.setPixelRatio(1); renderer.setSize(224, 224, false); renderer.render(scene, camera);
        for (const q of [0.88, 0.7, 0.5]) { url = renderer.domElement.toDataURL('image/webp', q); if (url.length < 18000) break; }
      } finally { scene.background = back; fig.rig.set(stood); camera.position.copy(was[0]); camera.quaternion.copy(was[1]); [, , camera.aspect] = was; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(dims.x, dims.y); orbit.update(); c.stir(); }
      return url.length < 18000 ? url : '';
    },
  }), []);

  return (
    <div className="absolute inset-0">
      <div ref={mount} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <div className="absolute bottom-3 left-3 flex gap-1" role="group" aria-label="How they stand">
        {POSES.map(([id, label]) => <button key={id} type="button" aria-pressed={pose === id} onClick={() => pick(id)} className={`rounded-md border px-2.5 py-1 text-xs ${pose === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background/85 text-foreground hover:bg-muted'}`}>{label}</button>)}
      </div>
      {busy && <p role="status" className="absolute bottom-14 left-3 flex items-center gap-1.5 rounded-md bg-background/90 px-2.5 py-1.5 text-xs text-foreground"><Scissors className="h-3.5 w-3.5 animate-pulse" /> Sewing it to fit… this takes a few seconds</p>}
      {bad && <p role="alert" className="absolute bottom-14 left-3 max-w-xs rounded-md bg-destructive px-2.5 py-1.5 text-xs text-destructive-foreground">{bad}</p>}
      <p className="pointer-events-none absolute bottom-3 right-3 hidden rounded bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground sm:block">Drag to turn · scroll to come closer</p>
    </div>
  );
});
