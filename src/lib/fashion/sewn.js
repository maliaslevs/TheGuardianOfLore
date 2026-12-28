import * as THREE from 'three';
import { parseAppearance } from '@/lib/character/catalog';
import { poseOf, withPose } from '@/lib/character/rig/pose';
import { BONES } from '@/lib/character/rig/skeleton';
import { curveOf } from '@/lib/character/body';
import { putOn } from './cut';
import { cutOf, readDesign } from './design';
import { clothMaterial } from './fabrics';
import { coverOf } from './garment';
import { hangSkirt } from './sew';

// Garments that were designed in the app, on whoever wears them. Sewing one takes some seconds, so it is done in the background,
// once for every cut and every body, and kept on this device.
const V = 9, KEEP = 60, STORE = 'gol-sewn', memory = new Map(), waiting = new Map(), row = [];
const hash = (s) => { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// ── kept on the device ──
let base = null; const open = () => (base ||= new Promise((done) => { try { const q = indexedDB.open(STORE, 1); q.onupgradeneeded = () => q.result.createObjectStore('made').createIndex('used', 'used'); q.onsuccess = () => done(q.result); q.onerror = q.onblocked = () => done(null); } catch { done(null); } }));
const ask = async (mode, f) => { const db = await open(); if (!db) return null; return new Promise((done) => { try { const t = db.transaction('made', mode), q = f(t.objectStore('made')); t.oncomplete = () => done(q?.result ?? null); t.onerror = t.onabort = () => done(null); } catch { done(null); } }); };
const recall = async (key) => { const r = await ask('readonly', (s) => s.get(key)); if (!r?.g) return null; ask('readwrite', (s) => s.put({ ...r, used: Date.now() }, key)); return r.g; };
const keep = async (key, g) => { await ask('readwrite', (s) => s.put({ g, used: Date.now() }, key)); const n = await ask('readonly', (s) => s.count()); if (n > KEEP) await ask('readwrite', (s) => { let left = n - KEEP; s.index('used').openCursor().onsuccess = (e) => { const c = e.target.result; if (c && left-- > 0) { c.delete(); c.continue(); } }; return null; }); };

// ── the workshop ──
let hands = [], none = typeof Worker === 'undefined'; const MOST = Math.max(1, Math.min(2, Math.floor((globalThis.navigator?.hardwareConcurrency || 2) / 3)));
const here = async (job) => { const { sew } = await import('./garment'); await new Promise((r) => { setTimeout(r, 30); }); return sew(job.cut, job.measures); }; // (no background here: on the page)
const end = (hand, job, g, error) => { hand.job = null; clearTimeout(hand.rest); hand.rest = setTimeout(() => { if (!hand.job) { hand.w.terminate(); hands = hands.filter((x) => x !== hand); } }, 60000); if (error) job.fail(new Error(error)); else job.done(g); next(); };
function next() {
  while (row.length) {
    if (!row[0].wanted.some((f) => f())) { row.shift().fail(null); continue; } // (nobody waits for it any more)
    if (none) { const job = row.shift(); here(job).then(job.done, job.fail); continue; }
    let hand = hands.find((x) => !x.job); const idle = hand ? null : hands.find((x) => !x.job.wanted.some((f) => f())); if (idle) { idle.w.terminate(); hands = hands.filter((x) => x !== idle); idle.job.fail(null); } /* (at work on what was changed meanwhile) */ if (!hand) { if (hands.length >= MOST) return; try { hand = { w: new Worker(new URL('./sewWorker.js', import.meta.url), { type: 'module' }) }; } catch { none = true; continue; } hands.push(hand); const h = hand; h.w.onmessage = ({ data }) => { h.any = true; if (h.job?.id === data.id) end(h, h.job, data.g, data.error); }; h.w.onerror = h.w.onmessageerror = (e) => { e.preventDefault?.(); const { job } = h; h.w.terminate(); hands = hands.filter((x) => x !== h); if (!h.any) none = true; if (job) { if (none) row.unshift(job); else job.fail(new Error('It could not be sewn.')); } next(); }; }
    const job = row.shift(); hand.job = job; clearTimeout(hand.rest); hand.w.postMessage({ id: job.id, cut: job.cut, measures: job.measures });
  }
}
let count = 0;
const keyOf = (cut, measures) => `${V}${hash(JSON.stringify(cut))}-${hash(JSON.stringify([measures.dims, measures.rest, measures.curve, measures.neckTop], (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)))}`;
// a garment for a body, or null if by the time it could be begun nobody wanted it · first: before all others that are waiting
async function sewn(cut, measures, { alive, first }) {
  const key = keyOf(cut, measures); if (memory.has(key)) { const g = memory.get(key); memory.delete(key); memory.set(key, g); return g; }
  let w = waiting.get(key); if (w) { w.wanted.push(alive); const i = first ? row.findIndex((j) => j.key === key) : -1; if (i > 0) row.unshift(...row.splice(i, 1)); return w.p; }
  w = { wanted: [alive] }; waiting.set(key, w);
  w.p = (async () => {
    let g = await recall(key); if (!g) { try { g = await new Promise((done, fail) => { row[first ? 'unshift' : 'push']({ id: ++count, key, cut, measures, wanted: w.wanted, done, fail }); next(); }); } catch (err) { if (err) throw err; return null; } keep(key, g).catch(() => {}); }
    memory.set(key, g); if (memory.size > 12) memory.delete(memory.keys().next().value); return g;
  })().finally(() => waiting.delete(key));
  return w.p;
}

// ── on somebody ──
const STANDING = poseOf({ ...parseAppearance(''), rightHand: 'none', leftHand: 'none', ...withPose('idle') });
// for a moment they stand still, arms down, as when they were measured
function whileStanding(rig, f) { const was = rig.pose; rig.set(STANDING); try { return f(); } finally { if (was) rig.set(was); } }
const measure = (rig, a) => whileStanding(rig, () => { const home = rig.group.matrixWorld.clone().invert(), S = rig.shape; return { dims: rig.partDims, rest: rig.rest, curve: curveOf(a), neckTop: S.neckTop, stand: Object.fromEntries(BONES.map((b) => [b.id, home.clone().multiply(rig.joints[b.id].matrixWorld).toArray()])), rods: rig.rods(), floor: rig.floor }; });
// colours and patterns of every part of it
export function clothsOf(d) {
  const lining = `#${new THREE.Color(d.cloth.color).multiplyScalar(0.62).getHexString()}`, trim = d.trim.style ? { trim: d.trim.style, trimColor: d.trim.color, ground: d.trim.ground, gold: true } : {}, main = { ...d.cloth, lining };
  return { main: { ...main, ...(d.corset ? {} : trim), wide: 0.025 }, skirt: { ...main, ...trim, wide: 0.042 }, tail: { ...main, ...trim, wide: 0.032 }, band: { ...main }, shirt: { fabric: 'linen', color: d.shirtColor }, corset: { ...d.corsetCloth, ...trim, wide: 0.011 }, under: { ...d.underCloth, lining: d.underCloth.color }, belt: { fabric: 'leather', color: d.beltColor } };
}
const geoOf = ({ at, index }) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(at)) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; };
// The skin that surely lies under what they wear is left out, so that it never shows through. All they wear is asked, as more than one piece may lie over a place
function bare(rig, S) {
  const covers = [...(rig.covers?.values() || [])]; rig.group.traverse((m) => {
    if (!m.isSkinnedMesh || !m.userData.layer || m.userData.sewn) return; const { layer } = m.userData, whole = (m.userData.whole ||= m.geometry), i = whole.index, n = whole.attributes.position.count; if (!i) return;
    const lost = new Uint8Array(n); let any = false;
    for (const c of covers) { let mask = c.masks.get(m); if (!mask) { const p = whole.attributes.position; mask = new Uint8Array(n); for (let q = 0; q < n; q++) { const x = p.getX(q), y = p.getY(q), z = p.getZ(q); S.away(x, y, z); if ((layer !== 'skin' || S.info.d < 0.006) && c.over(x, y, z, S.info, layer)) mask[q] = 1; } c.masks.set(m, mask); } for (let q = 0; q < n; q++) if (mask[q]) { lost[q] = 1; any = true; } }
    if (m.geometry !== whole) m.geometry.dispose(); m.geometry = whole; if (!any) return;
    const out = []; for (let t = 0; t < i.count; t += 3) { const a = i.getX(t), b = i.getX(t + 1), c = i.getX(t + 2); if (!(lost[a] && lost[b] && lost[c])) out.push(a, b, c); }
    const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(whole.attributes)) g.setAttribute(k, a); g.setIndex(out); m.geometry = g;
  });
}
// Where two garments lie over each other only the outer one is drawn: a top that ends at the waist is tucked into a skirt (over trousers it
// hangs), and a longer one hides the waistband below it
function tuckIn(rig, S) {
  const l = [...(rig.covers?.keys() || [])], skirt = l.some((x) => x.kind === 'skirt'), long = l.some((x) => x.kind === 'top' && x.hem !== 'waist');
  for (const { kind, hem, loose } of l) for (const m of loose || []) {
    const g = m.geometry, whole = (m.userData.index ||= g.index), p = g.attributes.position, low = kind === 'top' && hem === 'waist' && skirt ? S.y.waist - 0.012 : -9, high = kind !== 'trousers' ? 9 : long ? S.y.hips + 0.035 : l.some((x) => x.kind === 'top') ? S.y.waist - 0.028 : 9;
    if (low < 0 && high > 8) { if (g.index !== whole) g.setIndex(whole); continue; }
    const out = []; for (let t = 0; t < whole.count; t += 3) { const v = [whole.getX(t), whole.getX(t + 1), whole.getX(t + 2)]; if (v.some((i) => (p.getY(i) > low && p.getY(i) < high) || (kind === 'top' && Math.abs(p.getX(i)) > S.W * 1.6))) out.push(...v); } g.setIndex(out); // (what is that far out is a sleeve)
  }
}
const forget = (f, rig) => { const i = rig.follow.indexOf(f); if (i >= 0) rig.follow.splice(i, 1); };

// Sews a design and puts it on.
//   alive(): is it still wanted? · known: only if it was sewn before, and is at hand · before(): done the moment it is ready, before it is put on
//   → { recolor(design), off() } or null where it is no longer wanted. Bodies that are uploaded models can't wear it
export async function wearSewn(rig, a, design, { alive = () => true, first = false, known = false, before = null } = {}) {
  if (!rig.shape) return null; const d = readDesign(design), cut = cutOf(d, a.feet), m0 = measure(rig, a); if (known && !memory.has(keyOf(cut, m0))) return null;
  const g = await sewn(cut, m0, { alive, first }); if (!g || !alive()) return null; before?.();
  const S = rig.shape, looks = clothsOf(d), mats = new Map(), mat = (k) => { if (!mats.has(k)) mats.set(k, []); const m = clothMaterial(looks[k]); mats.get(k).push(m); return m; }, had = rig.follow.length, all = [], me = {};
  (rig.covers ||= new Map()).set(me, { over: coverOf(cut, S), masks: new Map() }); bare(rig, S);
  whileStanding(rig, () => {
    all.push(...putOn(rig, S, g.meshes.map((x) => ({ geo: geoOf(x), mat: mat(x.mat) })), g.small.map(([at, index, k]) => [geoOf({ at, index }), k]), { cord: d.cord })); g.small.forEach(([, , k], i) => { if (k === 'cord') all[g.meshes.length + i].userData.cord = true; });
    for (const s of g.skirts) { const m = hangSkirt(rig, s, mat(s.mat)); all.push(m, m.userData.sheet); }
  });
  Object.assign(me, { kind: d.kind, hem: d.hem, loose: d.kind === 'top' || d.kind === 'trousers' ? all.filter((_, i) => ['main', 'shirt', 'band'].includes(g.meshes[i]?.mat)) : null }); tuckIn(rig, S);
  const follows = rig.follow.slice(had); all.forEach((m) => { m.userData.sewn = true; });
  return {
    recolor(next) {
      const n = readDesign(next), l = clothsOf(n), now = new Map(); for (const [k, list] of mats) for (const old of list) now.set(old, clothMaterial(l[k]));
      for (const m of all) { const to = now.get(m.material); if (to) { m.material.dispose(); m.material = to; } else if (m.userData.cord) m.material.color.set(n.cord); } for (const [k, list] of mats) mats.set(k, list.map((x) => now.get(x)));
    },
    off() { follows.forEach((f) => forget(f, rig)); all.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }); rig.covers.delete(me); bare(rig, S); tuckIn(rig, S); },
  };
}
