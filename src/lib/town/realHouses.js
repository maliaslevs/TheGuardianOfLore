import { findAsset } from '@/lib/town/assets';
import { ROOFS } from '@/lib/town/drawBuildings';
import { rng } from '@/lib/town/textures';
import { shellMap } from '@/lib/landscape/houseShells';
import { footprint } from '@/lib/landscape/buildingArt';
import { PLASTER, TOWN_M, settlementModel, standIn } from '@/lib/landscape/settlement';
import { seaFor, styleOf } from '@/lib/landscape/seaTown';
import { borderRound } from './borderRound';
import { serializeTownDoc } from './townDoc';
import { streetsOf } from './streets';

// Houses that are only part of a town's drawing, made into houses of their own: each stands where
// it was drawn, about as large, turned the same way and in the same colours. Painted roads become
// streets. What has no ready-made house like it (a windmill, a pagoda …) stays part of the drawing.
//   drawn: how much of the drawing's size the building takes up, across and down
const REAL = { house: ['cottage', 1, 0.62], longhouse: ['longhouse', 1, 0.4], tavern: ['inn', 1, 0.72], manor: ['manor', 1, 0.62], tower: ['watchtower', 0.9, 0.9], roundhouse: ['hut', 0.9, 0.9], rondavel: ['hut', 0.86, 0.86] };
const OWN = new Set(['hut', 'watchtower']); // in their own colours
// (one hidden beneath a castle or the like that is drawn over it stays there, unseen as before)
export const drawnHouses = (doc) => doc.stamps.filter((s, i) => REAL[s.stampId] && !doc.stamps.some((q, k) => k > i && !REAL[q.stampId] && q.size > s.size * 1.2 && findAsset(q.stampId)?.layer === 1 && Math.hypot(q.x - s.x, q.y - s.y) < q.size * 0.42));
// nothing on its map yet: a plain place of its kind stands on the 3D map
export const isBlank = (doc, buildings = []) => !buildings.length && !doc.edge && !doc.strokes.length && !streetsOf(doc).length && !doc.stamps.some((s) => s.stampId !== 'label' && findAsset(s.stampId));

const hex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'), blend = (a, b, k) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), u = p(a), v = p(b); return `#${u.map((q, i) => hex(q + (v[i] - q) * k)).join('')}`; };
export function houseFor(s) {
  const [key, across, down] = REAL[s.stampId], f = footprint(shellMap(key), { shell: key }), v = (s.variant || 0) % 4, turn = ((Math.round(((s.rot || 0) * 180) / Math.PI) % 360) + 360) % 360, size = Math.sqrt(((s.size * across * TOWN_M) / f.width) * ((s.size * down * TOWN_M) / f.depth));
  const roof = ROOFS[key === 'manor' ? (v % 2 ? 1 : 0) : v][0], tint = /^#[0-9a-f]{6}$/i.test(s.tint || '') ? s.tint : null;
  const look = { shell: key, size: Math.round(Math.max(0.5, Math.min(3, size)) * 100) / 100, ...(turn ? { turn } : {}), ...(key === 'watchtower' ? { roof: ROOFS[v % 2 ? 1 : 0][0] } : OWN.has(key) ? {} : { wall: PLASTER[Math.floor(rng(s.seed || String(s.id))() * 5)], roof }), ...(tint ? { roof: blend(roof, tint, s.tintAmt ?? 0.8) } : {}) };
  return { x: s.x, y: s.y, look };
}

// ── painted roads ──
const thin = (pts, far) => { if (pts.length < 3) return pts; const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let k = 0, most = 0; pts.forEach((p, i) => { const d = l > 1e-9 ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > most) { most = d; k = i; } }); return most > far ? [...thin(pts.slice(0, k + 1), far).slice(0, -1), ...thin(pts.slice(k), far)] : [a, b]; };
// a stroke that runs somewhere is a road; one that goes to and fro is a square or a yard
export function roadOf(s) {
  if (!['dirt', 'cobble'].includes(s.t) || s.s < 4 || s.s > 60 || s.p.length < 4) return null; const p = Array.from({ length: s.p.length >> 1 }, (_, i) => [s.p[i * 2], s.p[i * 2 + 1]]); let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), across = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); if (L < s.s * 2.5 || L > across * 2.6) return null; const l = thin(p, Math.max(2, s.s * 0.12)); return l.length > 60 ? null : l;
}

// → { doc, houses: [{ x, y, look }], roads, kept } · buildings: [{ pin, map }] on its map already
export function realTown(map, kind, doc, buildings = []) {
  const blank = isBlank(doc, buildings), from = blank ? { ...doc, ...standIn(kind, map.seed || map.id || 'town'), base: doc.base, stamps: [...standIn(kind, map.seed || map.id || 'town').stamps, ...doc.stamps] } : doc;
  const mine = drawnHouses(from), gone = new Set(mine.map((s) => s.id)), houses = mine.filter((s) => !buildings.some(({ pin }) => Math.hypot(pin.x - s.x, pin.y - s.y) < 6 / TOWN_M / 1.6 + s.size * 0.25)).map(houseFor); // (one drawn where a building stands was hidden by it already)
  const strokes = [], laid = []; for (const s of from.strokes) { const p = roadOf(s); if (p) laid.push({ id: Math.random().toString(36).slice(2, 9), p: p.map((q) => q.map((v) => Math.round(v * 10) / 10)), w: s.s, t: s.t, c: 1, n: strokes.length, ...(s.h !== undefined ? { h: s.h } : {}) }); else strokes.push(s); }
  const moved = (n) => from.strokes.slice(0, n).filter((s) => strokes.includes(s)).length, { ring, ...plain } = from, stamps = from.stamps.filter((s) => !gone.has(s.id));
  const now = { ...plain, strokes, streets: [...streetsOf(from).map((s) => ({ ...s, n: moved(s.n ?? 0) })), ...laid], stamps };
  if (!now.edge) { // it needs a border, so that it stays where it is on the land
    const within = buildings.map(({ pin }) => ({ x: pin.x, y: pin.y, r: 6 / TOWN_M / 1.6 })), m = settlementModel({ ...map, canvas_data: blank ? map.canvas_data : serializeTownDoc(doc) }, kind, within), at = m.middle.map((v) => Math.round(v * 100) / 100); Object.values(m.geo).forEach((g) => g.dispose());
    if (ring) Object.assign(now, { edge: Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2 + 0.1; return [Math.round(ring.x + Math.cos(a) * ring.rx), Math.round(ring.y + Math.sin(a) * ring.ry)]; }), wall: doc.wall?.kind ? doc.wall : { kind: 'stone' }, at });
    else Object.assign(now, borderRound(map, from, buildings, kind), { at });
  }
  return { doc: now, houses, roads: laid.length, kept: stamps.filter((s) => findAsset(s.stampId)?.layer === 1).length, blank };
}
// A town under the sea keeps its houses in its drawing: they are drawn the way they look down there. style: a key of SEA_STYLES
export function sunkTown(map, kind, doc, style, buildings = []) {
  const blank = isBlank(doc, buildings), plain = blank && standIn(kind, map.seed || map.id || 'town'), from = blank ? { ...doc, ...plain, base: 'sand', stamps: [...plain.stamps, ...doc.stamps] } : doc, way = styleOf(style, kind); let n = 0;
  const stamps = from.stamps.flatMap((s) => { if (s.stampId === 'label' || !findAsset(s.stampId)) return [s]; const id = seaFor(s.stampId, way, rng(`${s.seed || s.id}-sea`)); if (id && id !== s.stampId) n++; return id ? [{ ...s, stampId: id }] : []; });
  return { doc: { ...from, stamps }, houses: [], changed: n, blank, kept: 0 };
}
// the drawing back as it was before, whatever else was drawn since
export function drawnAgain(now, before, after) {
  if (now === after) return before; const were = new Set(before.stamps.map((s) => s.id)), had = new Set(after.stamps.map((s) => s.id)), roads = new Set((before.streets || []).map((s) => s.id)), laid = new Set((after.streets || []).filter((s) => !roads.has(s.id)).map((s) => s.id)), out = { ...now, stamps: [...before.stamps.filter((s) => !had.has(s.id)), ...now.stamps.filter((s) => were.has(s.id) || !had.has(s.id))] };
  const extra = now.strokes.slice(after.strokes.length), add = before.strokes.length - after.strokes.length; out.strokes = [...before.strokes, ...extra]; out.streets = streetsOf(now).filter((s) => !laid.has(s.id)).map((s) => before.streets?.find((q) => q.id === s.id && JSON.stringify(q.p) === JSON.stringify(s.p)) || { ...s, n: (s.n ?? 0) + add });
  if (!before.edge && now.edge === after.edge) { delete out.edge; delete out.at; if (now.wall === after.wall) delete out.wall; } return out;
}
