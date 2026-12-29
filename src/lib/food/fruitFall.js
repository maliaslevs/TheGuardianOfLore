import * as THREE from 'three';
import { OWN } from '@/lib/farming';
import { HOW, cropOf } from './foods';
import { freeFruit, hearModels, ownModel, plainFruit } from './ownModel';

// The fruit of the plants in a room: what lies under a tree whose fruit falls when it is ripe, and what comes loose when you gather it.
const HUES = { appletree: '#d0282a', orangetree: '#f08a1c', lemontree: '#f2d22e', cherrytree: '#b3122a', carrots: '#ea7b22', tomatoes: '#d8321f', strawberries: '#d61f3a', grapevine: '#6b2f7d', pumpkins: '#e0761c', cabbages: '#8fbf5a', maize: '#f0c948', mandrakes: '#a98556', potatoes: '#c9a56a' }, SIZE = { cherrytree: 2.5, strawberries: 3, grapevine: 2.5, pumpkins: 26, cabbages: 18, carrots: 16, mandrakes: 18, potatoes: 8, maize: 18, tomatoes: 6 };
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, seed = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 99991; return h; };
export function createFall(room) {
  const root = new THREE.Group(), lying = new Map(), looks = new Map(), flying = new Set(), box = new THREE.Box3(); let raf = 0, last = 0, dead = false, wants = []; root.name = 'fruit'; room.scene.add(root);
  const lookOf = (crop) => { const g = OWN.get(crop), m = g?.fruit ? ownModel(g.fruit) : g?.what === 'food' ? ownModel(crop.slice(4)) : false; if (m) return m; if (!looks.has(crop)) looks.set(crop, plainFruit(g?.what || (HOW(crop) === 'dig' ? 'root' : ''), g?.hue || HUES[crop] || '#c9a24a')); return looks.get(crop); };
  const high = (crop) => Math.max(0.03, (OWN.get(crop)?.size || SIZE[crop] || 7) / 100) / Math.max(1, lookOf(crop).wide), few = (crop, n) => Math.max(1, Math.min(n, Math.floor(200000 / lookOf(crop).tris))); // (a very detailed fruit: fewer of them, each as fine as it is)
  const one = (crop, i) => { const g = new THREE.Group(); for (const p of lookOf(crop).parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; g.add(m); } g.scale.setScalar(high(crop) * (0.85 + hash(i, 3) * 0.3)); return g; };
  const placeOf = (id) => { const P = room.decor.part(id); if (!P) return null; P.node.updateWorldMatrix(true, false); return box.copy(P.box).applyMatrix4(P.node.matrixWorld).isEmpty() ? null : box.clone(); };
  const spot = (b, i, s) => { const a = hash(i, s) * 6.283, r = (0.35 + hash(i, s + 1) * 0.55) * Math.max(0.18, Math.min(2.2, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2)); return new THREE.Vector3((b.min.x + b.max.x) / 2 + Math.cos(a) * r, b.min.y, (b.min.z + b.max.z) / 2 + Math.sin(a) * r); };
  const clear = (id) => { const g = lying.get(id); if (g) { root.remove(g); lying.delete(id); } };
  const lay = () => { for (const id of [...lying.keys()]) clear(id); for (const [id, crop] of wants) { const b = placeOf(id); if (!b) continue; const g = new THREE.Group(), s = seed(id); for (let i = 0; i < few(crop, 6); i++) { const f = one(crop, i); f.position.copy(spot(b, i, s)); f.rotation.y = hash(i, 9) * 6.28; g.add(f); } root.add(g); lying.set(id, g); } room.stirred(); };
  const frame = (now) => {
    raf = 0; if (dead) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; const eye = room.camera.position;
    for (const f of flying) {
      f.t += dt; const t = f.t - f.wait; if (t < 0) continue; f.o.visible = true;
      if (f.way === 'drop' && t < 0.75) { const y = f.from.y - 4.9 * t * t, floor = f.to.y; f.o.position.set(f.from.x, y > floor ? y : floor + Math.abs(Math.sin((t * 9))) * 0.05, f.from.z); continue; }
      if (f.way === 'dig' && t < 0.45) { f.o.position.lerpVectors(f.from, f.to, t / 0.45); continue; }
      f.begin ||= f.o.position.clone(); const k = Math.min(1, (t - (f.way === 'drop' ? 0.75 : f.way === 'dig' ? 0.45 : 0)) / 0.55), e = k * k * (3 - 2 * k); f.o.position.lerpVectors(f.begin, new THREE.Vector3(eye.x, eye.y - 0.45, eye.z), e); f.o.position.y += Math.sin(k * Math.PI) * 0.15; f.o.scale.setScalar(f.size * (1 - 0.8 * e)); if (k >= 1) { root.remove(f.o); flying.delete(f); }
    }
    room.stirred(); if (flying.size) raf = requestAnimationFrame(frame);
  };
  const deaf = hearModels(() => { if (!dead) lay(); });
  return {
    // which plants have ripe fruit lying under them: [[the piece, its crop]…]
    ripe(list) { wants = list; lay(); }, again: lay,
    // it is gathered
    gather(id, crop) {
      const b = placeOf(id), way = HOW(crop); clear(id); wants = wants.filter(([w]) => w !== id); if (!b || room.still || cropOf(room.decor.item(id)) !== crop) return; const s = seed(id), tall = b.max.y - b.min.y;
      for (let i = 0; i < few(crop, way === 'drop' ? 9 : 6); i++) { const o = one(crop, i), at = spot(b, i, s + 20), from = at.clone(), to = at.clone(); if (way === 'dig') { from.y -= high(crop); to.y += high(crop) * 0.6; } else from.y = b.min.y + tall * (0.45 + hash(i, s) * 0.45); o.position.copy(from); o.visible = false; root.add(o); flying.add({ o, way: way === 'cut' ? 'pick' : way, from, to, wait: i * 0.07, t: 0, size: o.scale.x }); }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    dispose() { dead = true; deaf(); cancelAnimationFrame(raf); root.removeFromParent(); looks.forEach(freeFruit); },
  };
}
