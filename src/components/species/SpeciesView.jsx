import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Loader2 } from 'lucide-react';
import { movingGround } from '@/lib/creature/ground';
import { creatureOf, ofItsOwn } from '@/lib/creature/living';
import { ACTS } from '@/lib/creature/move';
import { lightFor, lookAtIt } from '@/lib/models/bench';
import { showOne } from '@/lib/sea/showOne';
import { still } from '@/lib/motion';

// A species in 3D as its card has it, swimming or walking where it is: drag turns it, scrolling comes closer.
//   look: { look, beast, paint, turn, move, alive } (see lib/sea/cards.js) · onMade({ hues, heavy, turn, real: how large it is in metres, if it was made here }): what it is made of
//   snap: a ref that is given a function → a small picture of it (an address to show it by)
export default function SpeciesView({ look, assets, onMade, snap, label = 'This species', className = '' }) {
  const mount = useRef(null), stage = useRef(null), told = useRef(onMade), [state, setState] = useState('wait'), [acts, setActs] = useState([]), [act, setAct] = useState('free'), doing = useRef('free'); told.current = onMade; doing.current = act;
  const asset = look.look?.startsWith('asset:') ? assets?.find((a) => a.id === look.look.slice(6)) : null, waits = look.look?.startsWith('asset:') && !assets; const alive = !!look.alive && !!asset, how = alive ? [1, creatureOf(asset)] : [look.turn, look.move], beast = look.look === 'beast' ? look.beast : null, sig = JSON.stringify([look.look, look.paint, how, asset?.id, alive && look.metre, beast]), shape = JSON.stringify([look.look, beast ? [beast.frame, !!beast.rider] : how]);
  useEffect(() => {
    const el = mount.current, renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04).texture, camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100); let raf = 0, last = 0; pm.dispose(); room.dispose?.(); lightFor(scene, env);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; el.appendChild(renderer.domElement); const controls = new OrbitControls(camera, renderer.domElement); Object.assign(controls, { enableDamping: true, autoRotate: !still(), autoRotateSpeed: 1.2 }); controls.addEventListener('start', () => { controls.autoRotate = false; });
    // specks in the water, drifting past as it swims: they show which end is its head
    const specks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 90 * 3 }, (_, i) => (Math.random() - 0.5) * (i % 3 === 2 ? 3.2 : 2.4)), 3)), new THREE.PointsMaterial({ color: '#dff3ff', size: 0.011, transparent: true, opacity: 0.5, depthWrite: false })); specks.visible = false; specks.frustumCulled = false; scene.add(specks); const ground = movingGround(5, 0.2); ground.object.visible = false; scene.add(ground.object); let next = null, of = null;
    const s = { renderer, scene, specks, camera, controls, made: null, shape: '' }, size = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }, watch = new ResizeObserver(size); watch.observe(el); size(); stage.current = s;
    const loop = (now) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (!still() && s.made) { if (s.made.acts && of !== s.made) { of = s.made; next = ofItsOwn(of.acts); } const wish = doing.current, now1 = s.made.acts ? (s.made.acts.includes(wish) ? wish : next(dt)) : '', gone = s.made.tick(dt, now1); if (s.made.acts) ground.go(gone); specks.visible = s.made.way !== 'still' && (!now1 || now1 === 'swim' || now1 === 'fly'); const p = specks.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) - dt * 0.55; p.setZ(i, z < -1.6 ? z + 3.2 : z); } p.needsUpdate = true; } ground.object.visible = !!s.made?.acts && !s.made.acts.includes('swim'); controls.update(); renderer.render(scene, camera); }; raf = requestAnimationFrame(loop);
    s.snap = (S = 160) => { if (!s.made) return ''; const c = new THREE.PerspectiveCamera(20, 1, 0.01, 100), cv = document.createElement('canvas'); cv.width = cv.height = S; lookAtIt(c, s.made, 1, 0.92); renderer.setPixelRatio(1); renderer.setSize(S * 2, S * 2, false); specks.visible = false; ground.object.visible = false; if (s.made.still) { s.made.still(); s.made.object.position.y = 0; } renderer.render(scene, c); const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(renderer.domElement, 0, 0, S, S); size(); renderer.render(scene, camera); const url = cv.toDataURL('image/webp', 0.82); return url.length < 30000 ? url : ''; };
    return () => { cancelAnimationFrame(raf); watch.disconnect(); controls.dispose(); s.made?.free(); s.made = null; env.dispose(); specks.geometry.dispose(); specks.material.dispose(); ground.free(); renderer.domElement.remove(); renderer.dispose(); renderer.forceContextLoss(); stage.current = null; };
  }, []);
  useEffect(() => { if (snap) snap.current = () => stage.current?.snap() || ''; }, [snap]);
  useEffect(() => {
    const s = stage.current; if (!s || !look.look || waits) return undefined; let live = true, t = 0; if (s.shape !== shape) setState('wait'); const wanted = () => live && !!stage.current;
    const put = (made) => {
      if (!wanted()) { made?.free(); return false; } if (!made) return false; const was = s.made; s.scene.add(made.object); const skin = !!beast?.rider; s.renderer.toneMapping = skin ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; s.renderer.toneMappingExposure = skin ? 0.78 : 1; /* (skin as it is in the character creator) */ if (was) { s.renderer.compile(s.scene, s.camera); s.scene.remove(was.object); was.free(); } s.made = made; // (made ready before the old one goes, so that what draws them is kept)
      const far = made.focus.getSize(new THREE.Vector3()).length() / 2;
      if (s.shape !== shape) { const { c, r, d } = lookAtIt(s.camera, made, s.camera.aspect, 1); s.controls.target.copy(c); s.controls.minDistance = r * (beast ? 0.12 : 0.5); s.controls.maxDistance = d * 4; s.camera.near = r * 0.02; s.camera.updateProjectionMatrix(); s.shape = shape; s.far = far; }
      else if (beast && (far > s.far * 1.12 || far < s.far * 0.7)) { const c = made.focus.getCenter(new THREE.Vector3()), way = s.camera.position.clone().sub(s.controls.target).multiplyScalar(far / s.far); s.controls.target.copy(c); s.camera.position.copy(c).add(way); s.controls.maxDistance *= far / s.far; s.far = far; } // (it has outgrown the picture)
      if (still()) made.still?.(); setActs(made.acts || []); setState('on'); told.current?.({ hues: made.hues, heavy: made.heavy, turn: made.turn, real: made.real }); return true;
    };
    // what is made here is shown quickly first, and finely once it is left alone
    const make = (draft) => showOne({ ...look, long: 1, draft, wanted, scale: s.shape === shape ? s.made?.scale || 0 : 0 }, assets || []).then((made) => { if (put(made) && draft) t = setTimeout(() => make(false).catch((err) => console.warn('It could not be made finer', err)), 500); });
    t = setTimeout(() => make(!!beast).catch((err) => { console.warn('Could not show', look, err); if (live) setState('bad'); }), s.made ? (beast ? 20 : 50) : 0);
    return () => { live = false; clearTimeout(t); };
  }, [sig, waits]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={className}>
      <div ref={mount} role="img" aria-label={`${label} in 3D`} className="absolute inset-0 cursor-grab overflow-hidden active:cursor-grabbing" />
      {state === 'on' && acts.length > 1 && <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-end gap-1" role="group" aria-label="What it does">{[['free', 'As it likes'], ...acts.map((a) => [a, ACTS[a]])].map(([a, name]) => <button key={a} type="button" aria-pressed={act === a} onClick={() => setAct(a)} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${act === a ? 'bg-primary text-primary-foreground' : 'bg-black/40 text-white hover:bg-black/60'}`}>{name}</button>)}</div>}
      {state === 'wait' && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Getting it out…</p>}
      {state === 'bad' && <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-muted-foreground">{look.look?.startsWith('asset:') ? (asset ? 'This model could not be read. A single .glb file, saved without compression, works best.' : 'This model is no longer in your library. Choose another body.') : 'This could not be shown. Check your connection and try again.'}</p>}
    </div>
  );
}
