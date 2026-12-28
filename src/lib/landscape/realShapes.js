import * as THREE from 'three';
import { fenceHue } from '@/lib/fences';
import { themedPart, usualRail } from '@/lib/stairTheme';

// Furniture out in the open (boats at a dock, animals in a yard, market stalls) stands on the 3D map as it is in its room, only plainer.
// The shapes are many, so they are fetched when a map in 3D is first opened; until then such things are drawn as blocks.
let kit = null, coming = null; const kept = new Map(), hues = new Map();
export const shapesReady = () => !!kit;
export const loadShapes = () => (coming ||= Promise.all([import('../room/decor/planPieces'), import('../room/decor'), import('../room/finer'), import('../room/planLook')]).then(([plan, decor, finer, look]) => { kit = { ...plan, tonesOf: decor.tonesOf, coarser: finer.coarser, planDesign: look.planDesign }; return true; }).catch(() => { coming = null; return false; }));

const SKIP = /^(pit|mask|mist|haze|shade|beam|fx~pane|fx~field)/, SMALL = 0.055, MOST = 26000, NEAR_MOST = 60000;
// gathers shapes by part, with fewer sides, leaving out what is too small to be seen from outside · fine: with the eye near them, as round as they were made
class Plain {
  constructor(small, fine = false) { this.parts = {}; this.base = new THREE.Matrix4(); this.small = small; this.n = 0; this.finely = fine; }
  add(mat, geo, q) {
    if (SKIP.test(mat)) return this; const own = q?.isMatrix4 ? q : new THREE.Matrix4().compose(new THREE.Vector3(...(q?.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(q?.r || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(q?.s) ? q.s : [q?.s || 1, q?.s || 1, q?.s || 1]))), m = this.base.clone().multiply(own);
    if (!geo.boundingSphere) geo.computeBoundingSphere(); if (geo.boundingSphere.radius * m.getMaxScaleOnAxis() < this.small) return this;
    let g = this.finely ? geo : kit.coarser(geo); g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && !(k === 'normal' && this.finely)) g.deleteAttribute(k); g.applyMatrix4(m); if (m.determinant() < 0) for (const { array: a } of Object.values(g.attributes)) for (let i = 0; i < a.length; i += 9) for (let k = 3; k < 6; k++) [a[i + k], a[i + k + 3]] = [a[i + k + 3], a[i + k]]; (this.parts[mat] ||= []).push(g); this.n += g.attributes.position.count / 3; return this;
  }
  box(mat, w, h, d, q) { return this.add(mat, new THREE.BoxGeometry(w, h, d), q); }
}
// kind: of furniture, w, d: metres · o: { wet: it floats, high, own: how this one is made (its steps, its railing), most: triangles, fine } → { list: [{ part, geo }], high, n } or null
export function realShape(kind, w, d, o = {}) {
  if (!kit?.hasPlan(kind)) return null; const key = `${kind}|${w.toFixed(2)}|${d.toFixed(2)}|${o.wet ? 1 : 0}${o.fine ? '+' : ''}|${o.own ? JSON.stringify(o.own) : ''}`; if (kept.has(key)) return kept.get(key); let out = null;
  try { for (const small of o.fine ? [0.03, SMALL, 0.11] : [SMALL, 0.11, 0.2]) { const b = new Plain(small, o.fine); kit.makePlan(b, { ...o.own, q: kind, w, d, p: [0, 0, 0] }, { high: o.high || 3, open: true, wet: o.wet }); let high = 0; const list = Object.entries(b.parts).flatMap(([part, l]) => l.map((geo) => { geo.computeBoundingBox(); high = Math.max(high, geo.boundingBox.max.y); return { part, geo }; })); out = list.length ? { list, high, n: b.n } : null; if (b.n < (o.most || (o.fine ? NEAR_MOST : MOST))) break; if (o.most && !o.fine && small === 0.2 && b.n > o.most * 1.6) out = null; } if (o.fine && out && out.n > (o.most || NEAR_MOST) * 1.3) out = null; } catch { out = null; }
  if (o.once) return out; if (kept.size > 200) kept.clear(); kept.set(key, out); return out; // (once: whoever asked keeps it)
}
// the colour of one of its parts: chosen for it, or the usual one
//   like: the room some stairs are made like (see lib/stairTheme.js)
export function realHue(part, it, type, like) {
  if (part.startsWith('fx~')) return fenceHue(it.d3?.rl || usualRail(it.kind, like), part.slice(3), { up: true });
  const q = { q: it.kind, c: it.color, cs: it.colors }, whose = kit.planPart(part, q), own = whose === 'main' ? it.floor || it.color : it.colors?.[whose]; if (own) return own; const as = themedPart(like, part); if (as) return as.c;
  if (!hues.has(type)) hues.set(type, kit.planTones(kit.tonesOf(kit.planDesign(type), 'plan'))); return hues.get(type)[kit.planHue(part, q)] || '#b8aa98';
}
