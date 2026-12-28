import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Loader2 } from 'lucide-react';
import { createBench, lightFor, lookAtIt } from '@/lib/models/bench';
import { still } from '@/lib/motion';

// One 3D model to look at from all sides: drag turns it, scrolling comes closer. It turns slowly by itself until it is touched.
//   item: see lib/models/list.js · onAbout({ size: [w, h, d] in metres, faces, bones })
export default function ModelViewer({ item, assets, onAbout, className = '' }) {
  const mount = useRef(null), [state, setState] = useState('wait'), told = useRef(onAbout); told.current = onAbout;
  useEffect(() => {
    const el = mount.current; let live = true, made = null, raf = 0; setState('wait');
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04).texture, camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100), bench = createBench(); pm.dispose(); room.dispose?.(); lightFor(scene, env);
    const controls = new OrbitControls(camera, renderer.domElement); Object.assign(controls, { enableDamping: true, autoRotate: !still(), autoRotateSpeed: 1.6 }); controls.addEventListener('start', () => { controls.autoRotate = false; });
    const size = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }, watch = new ResizeObserver(size); watch.observe(el); size();
    let was = 0; const loop = (now = 0) => { if (made.tick && !still()) made.tick(Math.min(0.1, (now - was) / 1000 || 0)); was = now; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
    const end = () => { made?.free(); bench.dispose(); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); };
    let making = true;
    bench.make(item, { assets }).then((m) => {
      making = false; made = m; if (!live) { end(); return; } scene.add(m.object); const { c, r, d } = lookAtIt(camera, m, camera.aspect, 1.12); controls.target.copy(c); controls.minDistance = r * 0.4; controls.maxDistance = d * 4; camera.near = r * 0.02; camera.updateProjectionMatrix();
      let faces = 0; m.object.traverse((o) => { const g = o.visible && o.isMesh && o.geometry; if (g) faces += ((g.index || g.attributes.position)?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1); });
      const s = new THREE.Box3().setFromObject(m.object).getSize(new THREE.Vector3()); told.current?.({ size: [s.x, s.y, s.z], faces: Math.round(faces), bones: !!m.bones }); setState('on'); loop();
    }).catch((err) => { making = false; console.warn('Could not show', item.label, err); if (live) setState('bad'); else end(); });
    return () => { live = false; cancelAnimationFrame(raf); watch.disconnect(); controls.dispose(); renderer.domElement.remove(); if (!making) end(); };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`relative ${className}`}>
      <div ref={mount} role="img" aria-label={`${item.label} in 3D`} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      {state === 'wait' && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}><Loader2 className="h-4 w-4 animate-spin" /> Getting it out…</p>}
      {state === 'bad' && <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{item.kind === 'model' ? 'This model could not be read. A single .glb file, saved without compression, works best.' : 'This model could not be shown.'}</p>}
    </div>
  );
}
