import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildFigure } from '@/lib/character/buildFigure';
import { attachCustom } from '@/lib/character/attachCustom';
import { disposeProc } from '@/lib/character/mesh';
import { listKits, loadKit } from '@/lib/character/rig/partKits';

const HIGHLIGHT = new THREE.Color('#fbbf24');

// The part files an appearance uses.
const kitsIn = (a) => [...new Set([a.shape?.kit, ...Object.values(a.shape?.parts || {}).map((p) => p.model)].filter((k) => k && k !== 'builtin'))];

function disposeFigure(fig) {
  disposeProc(fig);
  fig?.traverse((o) => { if (o.userData.ownMat) o.material.dispose(); });
}

// Rotatable 3D preview of a character on a display base. With onPickPart, a
// click on the figure picks the body part under it; `selected` parts glow.
// figureRef.current is the figure on show (for downloading it).
export default function CharacterViewport({ appearance, assets = [], className = '', selected = [], onPickPart = null, figureRef = null }) {
  const mountRef = useRef(null);
  const ctx = useRef(null);
  const [failed, setFailed] = useState([]);
  const [kits, setKits] = useState({});
  const pickRef = useRef(onPickPart);
  pickRef.current = onPickPart;

  useEffect(() => {
    const el = mountRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
    camera.position.set(1.6, 1.5, 4.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    Object.assign(controls, { enableDamping: true, minDistance: 1, maxDistance: 9, maxPolarAngle: Math.PI * 0.62 });
    scene.add(new THREE.HemisphereLight('#ffffff', '#3a3550', 0.6));
    const key = new THREE.DirectionalLight('#ffffff', 2.2);
    key.position.set(2.5, 5, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 });
    const rim = new THREE.DirectionalLight('#a5b4fc', 1.0);
    rim.position.set(-3, 2.5, -3.5);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 48), new THREE.MeshStandardMaterial({ color: '#2b2838', roughness: 0.5 }));
    base.position.y = -0.04;
    base.receiveShadow = true;
    scene.add(key, rim, base);
    const resize = () => {
      const w = el.clientWidth, h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    let raf;
    const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
    loop();
    // a click (not a drag) picks the body part under the pointer
    let down = null;
    const ray = new THREE.Raycaster();
    const onDown = (e) => { down = [e.clientX, e.clientY]; };
    const onUp = (e) => {
      if (!down || !pickRef.current || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const fig = ctx.current?.figure;
      const hit = fig && ray.intersectObject(fig, true).find((h) => h.object.visible && h.object.userData.part);
      pickRef.current(hit ? hit.object.userData.part : null);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    ctx.current = { scene, controls, figure: null };
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      controls.dispose();
      disposeFigure(ctx.current.figure);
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

  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    if (c.figure) { c.scene.remove(c.figure); disposeFigure(c.figure); }
    const { group, sockets, dims, parts } = buildFigure(appearance, kits);
    c.figure = group;
    if (figureRef) figureRef.current = group;
    c.scene.add(group);
    c.controls.target.y = (dims.topY + dims.headR * 2) * 0.55;
    if (appearance.customs.some((x) => x.slot === 'body')) group.traverse((o) => { if (o.userData.proc || o.userData.bodyPart) o.visible = false; });
    for (const id of selected) parts[id]?.traverse((m) => {
      if (!m.isMesh) return;
      if (!m.userData.proc && !m.userData.ownMat) { m.material = m.material.clone(); m.userData.ownMat = true; }
      if (m.material.emissive) { m.material.emissive = HIGHLIGHT; m.material.emissiveIntensity = 0.45; }
    });
    let alive = true;
    const fails = [];
    Promise.all(appearance.customs.map(async (item) => {
      const asset = assets.find((x) => x.id === item.asset_id);
      if (!asset) return;
      try {
        const obj = await attachCustom(item, asset);
        if (alive) (sockets[item.slot] || sockets.root).add(obj);
      } catch (e) {
        console.warn('Could not load model', asset.name, e);
        fails.push(asset.name);
      }
    })).then(() => { if (alive) setFailed(fails); });
    return () => { alive = false; };
  }, [appearance, assets, kits, selected.join('|')]);

  return (
    <div className={className}>
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <p className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-muted-foreground">Drag to rotate · scroll to zoom{onPickPart ? ' · click a body part to edit it' : ''}</p>
      {failed.length > 0 && (
        <p className="absolute bottom-2 left-3 rounded bg-destructive px-2 py-1 text-xs text-destructive-foreground">Couldn't load: {failed.join(', ')}</p>
      )}
    </div>
  );
}