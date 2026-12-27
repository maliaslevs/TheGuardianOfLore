import * as THREE from 'three';
import { SIDE, STUFF, draw } from './stuff';

// The layers of stuff.js as a picture for the graphics card. Each layer is drawn once, in the background, and its numbers are kept while the page is open.
const kept = new Map(), sheets = new Map(), waiting = new Map(), PATIENCE = 20000;
let worker = null, never = typeof Worker === 'undefined', watch = 0, line = Promise.resolve();
const slowly = (kind) => { const a = line.then(() => draw(kind)); line = a.catch(() => {}); return a; }; // here on the page, one after another
// there is no background to draw in: whatever was asked of it is drawn here
const giveUp = () => { never = true; clearTimeout(watch); worker?.terminate(); worker = null; const l = [...waiting.values()]; waiting.clear(); l.forEach((done) => done(null)); };
const patient = () => { clearTimeout(watch); if (waiting.size) watch = setTimeout(giveUp, PATIENCE); else { worker?.terminate(); worker = null; } };
const begin = () => { worker = new Worker(new URL('./stuffWorker.js', import.meta.url), { type: 'module' }); worker.onerror = worker.onmessageerror = (e) => { e.preventDefault?.(); giveUp(); }; worker.onmessage = ({ data }) => { const done = waiting.get(data.kind); waiting.delete(data.kind); patient(); done?.(data.a); }; };
const away = (kind) => new Promise((done) => { if (never) { done(null); return; } waiting.set(kind, done); try { if (!worker) begin(); worker.postMessage(kind); patient(); } catch { giveUp(); } });
const layer = (kind) => { if (!kept.has(kind)) kept.set(kind, away(kind).then((a) => a || slowly(kind))); return kept.get(kind); };

// Each scene has a picture of its own, on its own graphics card context. list: its layers
export async function stuffPicture(list = STUFF) {
  const size = SIDE * SIDE * 4; if (!sheets.has(list)) sheets.set(list, Promise.all(list.map(layer)).then((l) => { const all = new Uint8Array(size * l.length); l.forEach((a, k) => all.set(a, k * size)); return all; }));
  const p = new THREE.DataArrayTexture(await sheets.get(list), SIDE, SIDE, list.length); p.format = THREE.RGBAFormat; p.type = THREE.UnsignedByteType; p.wrapS = p.wrapT = THREE.RepeatWrapping; p.magFilter = THREE.LinearFilter; p.minFilter = THREE.LinearMipmapLinearFilter; p.generateMipmaps = true; p.anisotropy = 8; p.needsUpdate = true; return p;
}
