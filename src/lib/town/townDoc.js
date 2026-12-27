import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { findAsset, initialRotation } from '@/lib/town/assets';

const OLD_GROUND = { grass: 'grass', stone: 'cobble', dirt: 'dirt', water: 'water', sand: 'sand', snow: 'snow' };

// A field of a record holds about 20,000 letters, so a large town is kept squeezed: { v: 3, z }.
const PLAIN = 12000, SP = ['id', 'stampId', 'x', 'y', 'size', 'rot', 'seed', 'variant', 'text', 'tint', 'tintAmt'];
const zip = (text) => { const u = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unzip = (z) => JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(z), (ch) => ch.charCodeAt(0)))));
// (all of one kind of value together squeezes far better than element by element)
const columns = (stamps) => SP.map((k) => { const l = stamps.map((s) => s[k] ?? null); return l.every((v) => v === null) ? 0 : l; });
const rowsOf = (cols, n) => Array.from({ length: n }, (_, i) => Object.fromEntries(SP.flatMap((k, c) => (cols[c] && cols[c][i] !== null ? [[k, cols[c][i]]] : []))));

// Stored town map → editor document. Older stamp-only maps are upgraded in place.
export function parseTownDoc(canvasData, fallbackSeed) {
  let data = null;
  try { data = canvasData ? JSON.parse(canvasData) : null; } catch (e) { data = null; }
  if (data?.z) { try { const { n, cols, ...rest } = unzip(data.z); data = { ...rest, v: 2, stamps: rowsOf(cols, n) }; } catch (e) { console.error('This town map could not be read', e); data = null; } }
  const doc = { v: 2, base: 'grass', seed: fallbackSeed || 'town', strokes: [], stamps: [] };
  if (!data) return doc;
  if (data.v === 2) return { ...doc, ...data, strokes: data.strokes || [], stamps: data.stamps || [] };
  doc.base = OLD_GROUND[data.groundColor] || 'grass';
  doc.stamps = (data.stamps || []).filter((s) => findAsset(s.stampId)).map((s, i) => {
    const seed = `${s.id || i}`;
    return { id: s.id || Date.now() + i, stampId: s.stampId, x: s.x, y: s.y, size: s.size * 1.2, seed, variant: i % 4, rot: initialRotation(findAsset(s.stampId)) };
  });
  return doc;
}

// streets: see streets.js · wall: what stands on the border, see townWall.js
// edge: the place's border, [[x, y] …] · at: the spot that stands on its pin in the 3D map (kept, so that nothing shifts as the place grows)
export const emptyTown = (seed = Math.random().toString(36).slice(2, 9)) => ({ v: 2, base: 'grass', seed, strokes: [], stamps: [] });
const ringIn = (v) => (Array.isArray(v) && v.length > 2 && v.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) ? v : null);
const edges = new Map();
export function townEdge(map) { // → { edge, at } or null, without unpacking the same map twice
  const s = map?.canvas_data; if (!s || !(s.includes('"edge"') || s.includes('"z"'))) return null; const was = edges.get(map.id); if (was?.s === s) return was.v;
  const doc = parseTownDoc(s, map.id), edge = ringIn(doc.edge), v = edge && { edge, at: Array.isArray(doc.at) && doc.at.every(Number.isFinite) ? doc.at : [(map.width || 800) / 2, (map.height || 600) / 2] }; edges.set(map.id, { s, v }); return v;
}

// Strokes are stored with whole-number points to keep the record small.
const plainTown = (doc) => ({
  v: 2, base: doc.base, seed: doc.seed,
  ...(doc.edge ? { edge: doc.edge, at: doc.at } : {}), ...(doc.wall?.kind ? { wall: doc.wall } : {}), ...(doc.streets?.length ? { streets: doc.streets } : {}), strokes: doc.strokes,
  stamps: doc.stamps.map(({ id, stampId, x, y, size, rot, seed, variant, text, tint, tintAmt }) => ({
    id, stampId, x: Math.round(x), y: Math.round(y), size: Math.round(size), rot: +(rot || 0).toFixed(3), seed, variant,
    ...(text ? { text } : {}), ...(tint ? { tint, tintAmt } : {}),
  })),
});
export function serializeTownDoc(doc) {
  const town = plainTown(doc), text = JSON.stringify(town); if (text.length <= PLAIN) return text;
  const { stamps, ...rest } = town; return JSON.stringify({ v: 3, z: zip(JSON.stringify({ ...rest, n: stamps.length, cols: columns(stamps) })) });
}

// Topmost stamp under a point (labels and canopies first).
export function hitStamp(stamps, x, y) {
  const order = [...stamps].sort((a, b) => layerOf(a) - layerOf(b));
  for (let i = order.length - 1; i >= 0; i--) {
    const s = order[i];
    if (Math.hypot(s.x - x, s.y - y) <= s.size * 0.5) return s;
  }
  return null;
}

export const layerOf = (s) => (s.stampId === 'label' ? 9 : findAsset(s.stampId)?.layer ?? 1);