import { wallOf } from './townWall';
import { HOUSE_SHELLS, shellMap, variedLook } from '@/lib/landscape/houseShells';
import { footprint } from '@/lib/landscape/buildingArt';
import { pointInPolygon } from '@/lib/borderSnap';
import { findAsset } from './assets';
import { rng } from './textures';
import { streetLine, streetsOf } from './streets';

// Fills a hamlet or town with ready-made houses: along its streets, facing them, or round its
// middle where there are none yet. Nothing ends up on a street, in water, over the border or on
// top of something that stands there already.
export const MOST_AT_ONCE = 400;
const GREAT = new Set(['Public', 'Palaces and manors', 'Castles and keeps', 'Towers', 'Temples and shrines', 'Dungeons and tombs', 'Magic and wonder']);
export const ONCE = ['inn', 'smithy', 'tavern', 'coachinn', 'potionshop', 'brewery', 'warehouse', 'bank', 'grainmill', 'glasshouse', 'pagoda', 'niletemple', 'stavechurch', 'meadhall', 'landingpad', 'skytower', 'powerstation', 'colonydome', 'researchstation', ...HOUSE_SHELLS.filter((s) => GREAT.has(s.group) && s.key !== 'mushroomhouse').map((s) => s.key)]; // a place has one of each, near its middle
export const FILLS = [
  { key: 'hamlet', label: 'Hamlet', kinds: { cottage: 5, farmhouse: 1, shed: 1, barn: 1, inn: 1 }, gap: 6, back: 4 },
  { key: 'town', label: 'Market town', kinds: { townhouse: 5, cottage: 3, shop: 3, corner: 1, hall: 1, chapel: 1, inn: 1, smithy: 1 }, gap: 1.5, back: 1.5 },
  { key: 'city', label: 'City', kinds: { townhouse: 7, shop: 3, corner: 2, hall: 1, chapel: 1, inn: 1, manor: 1, smithy: 1, watchtower: 1 }, gap: 0.5, back: 0.5, rows: 2 },
  { key: 'farms', label: 'Farms', kinds: { farmhouse: 3, barn: 2, stable: 2, shed: 2, cottage: 1 }, gap: 12, back: 7 },
  { key: 'fishing', label: 'Fishing village', kinds: { fisher: 5, cottage: 2, thatched: 1, shed: 1, tavern: 1, chapel: 1 }, gap: 4, back: 3 },
  { key: 'lanes', label: 'Old lanes', kinds: { garret: 5, townhouse: 2, terrace: 1, bakery: 1, bookshop: 1, tailor: 1, shop: 1, tavern: 1, potionshop: 1, markethall: 1, greatlibrary: 1 }, gap: 0.5, back: 0.5, rows: 2 },
  { key: 'desert', label: 'Desert town', kinds: { pueblo: 4, riad: 2, courtyard_house: 2, shop: 1, suntemple: 1, bathhouse: 1 }, gap: 2, back: 2 },
  { key: 'east', label: 'Eastern town', kinds: { siheyuan: 3, teahouse: 3, shop: 1, pagoda: 1 }, gap: 3, back: 2 },
  { key: 'future', label: 'Future city', kinds: { towerblock: 4, capsulehotel: 2, neondiner: 2, modern: 2, skytower: 1, researchstation: 1, landingpad: 1 }, gap: 4, back: 3 },
  { key: 'old', label: 'Early village', kinds: { hut: 5, longhouse: 2, shed: 1, watchtower: 1 }, gap: 5, back: 4 },
];

const corners = ({ x, y, w, d, a }, more = 0) => { const c = Math.cos(a), n = Math.sin(a), u = w / 2 + more, v = d / 2 + more; return [[-u, -v], [u, -v], [u, v], [-u, v]].map(([p, q]) => [x + p * c - q * n, y + p * n + q * c]); };
const sides = (l) => l.flatMap((p, i) => { const f = l[(i + 1) % l.length]; return [p, [(p[0] + f[0]) / 2, (p[1] + f[1]) / 2]]; }); // (its corners, and the middle of each side)
const inRect = (r, x, y, more) => { const c = Math.cos(r.a), n = Math.sin(r.a), dx = x - r.x, dy = y - r.y; return Math.abs(dx * c + dy * n) < r.w / 2 + more && Math.abs(dy * c - dx * n) < r.d / 2 + more; };
// do two turned rectangles come nearer than `room`?
export function touches(p, q, room = 0) {
  if (Math.hypot(p.x - q.x, p.y - q.y) > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) / 2 + room) return false; const A = corners(p), B = corners(q);
  for (const { a } of [p, q]) for (const [ux, uy] of [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]]) { const s = (l) => l.map(([x, y]) => x * ux + y * uy), m = s(A), n = s(B); if (Math.min(...m) > Math.max(...n) + room || Math.min(...n) > Math.max(...m) + room) return false; }
  return true;
}

// taken: what stands there, [{ x, y, w, d, a, shell }] · kinds: { house: how often } · gap, back: metres between houses, and from the street
//   rows: how many rows of houses deep, back from a street
//   only: the id of one street · unit: map units to a metre · → [{ x, y, look }]
export function fillTown({ doc, W, H, taken = [], kinds, gap = 2, back = 2, rows = 1, only = null, seed = 'fill', unit = 4, most = MOST_AT_ONCE }) {
  const r = rng(`${seed}`), all = streetsOf(doc).map((s) => ({ id: s.id, w: s.w, l: evenly(streetLine(s), 4) })), along = only ? all.filter((s) => s.id === only) : all, rects = taken.map((q) => ({ ...q })), out = [], G = gap * unit, B = Math.max(0.5, back * unit);
  const water = doc.strokes.filter((s) => s.t === 'water').map((s) => ({ w: s.s, l: evenly(pairs(s.p), Math.max(4, s.s / 3)) })), stamps = doc.stamps.filter((s) => s.stampId !== 'label' && findAsset(s.stampId)?.layer !== 0), wall = wallOf(doc) ? 14 : 3;
  const spread = doc.edge || corners({ x: W / 2, y: H / 2, w: W - 24, d: H - 24, a: 0 }), mid = [0, 1].map((k) => (doc.edge ? spread.reduce((n, p) => n + p[k], 0) / spread.length : [W, H][k] / 2));
  const clear = (q) => q && sides(corners(q, wall)).every((p) => p[0] > 4 && p[1] > 4 && p[0] < W - 4 && p[1] < H - 4 && pointInPolygon(p, spread)) && !rects.some((p) => touches(p, q, Math.min(G, 4) + 0.5))
    && ![...all, ...water].some((s) => { const far = (Math.hypot(q.w, q.d) + s.w) / 2; return s.l.some(([x, y]) => Math.abs(x - q.x) < far && Math.abs(y - q.y) < far && inRect(q, x, y, (s.w / 2) * 0.96)); }) && !stamps.some((s) => inRect(q, s.x, s.y, s.size * 0.38));
  const sizes = new Map(), dice = (key) => { const look = variedLook(key, r), k = `${key}${look.size}`; let f = sizes.get(k); if (!f) { f = footprint(shellMap(key), look); sizes.set(k, f); } return { look, w: f.width * unit, d: f.depth * unit }; };
  const put = (q, look) => { const turn = ((Math.round((q.a * 180) / Math.PI) % 360) + 360) % 360; rects.push(q); out.push({ x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, look: { ...look, ...(turn ? { turn } : {}) } }); };
  // beside spot i of a street, on one side of it, its front to the street
  const beside = (s, i, side, h, row = 0) => { const l = s.l, a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / len) * side, ny = ((b[0] - a[0]) / len) * side, far = s.w / 2 + B + h.d / 2 + row * (10.5 * unit + G + 6); return { x: l[i][0] + nx * far, y: l[i][1] + ny * far, w: h.w, d: h.d, a: Math.atan2(nx, -ny) }; };
  const stands = new Set(taken.map((q) => q.shell)), keys = Object.keys(kinds).filter((k) => kinds[k] > 0 && shellMap(k)), many = keys.filter((k) => !ONCE.includes(k)), total = many.reduce((n, k) => n + kinds[k], 0);
  const pick = () => { let n = r() * total; for (const k of many) { n -= kinds[k]; if (n <= 0) return k; } return many[many.length - 1]; };

  const spots = along.flatMap((s) => s.l.flatMap((p, i) => [-1, 1].map((side) => ({ s, i, side, far: Math.hypot(p[0] - mid[0], p[1] - mid[1]) + r() * 60 })))).sort((a, b) => a.far - b.far);
  const round = Array.from({ length: along.length ? 0 : 900 }, (_, i) => { const a = i * 2.39996, k = Math.sqrt((i + 1.5) / 900) * Math.max(W, H) * 0.7; return [mid[0] + Math.cos(a) * k, mid[1] + Math.sin(a) * k]; });
  const loose = ([x, y], h) => { const a = Math.atan2(x - mid[0], mid[1] - y) + (r() - 0.5) * 0.7; return { x, y, w: h.w + G, d: h.d + G, a }; }, whole = (q, h) => ({ ...q, w: h.w, d: h.d });
  for (const key of keys.filter((k) => ONCE.includes(k) && !stands.has(k))) {
    const h = dice(key); let hit = null; for (const p of along.length ? spots : round) { const q = along.length ? beside(p.s, p.i, p.side, h) : loose(p, h); if (clear(q)) { hit = along.length ? q : whole(q, h); break; } } if (hit) put(hit, h.look);
  }
  if (!many.length) return out;
  for (let row = 0; row < rows; row++) for (const s of along) for (const side of r() < 0.5 ? [-1, 1] : [1, -1]) {
    const step = s.l.length > 1 ? Math.hypot(s.l[1][0] - s.l[0][0], s.l[1][1] - s.l[0][1]) || 4 : 4; let h = dice(pick()), i = Math.ceil(h.w / 2 / step), tries = 0;
    while (i < s.l.length - Math.floor(h.w / 2 / step) && out.length < most) { const q = beside(s, i, side, h, row); if (clear(q)) { put(q, h.look); const was = h.w; h = dice(pick()); i += Math.max(1, Math.ceil((was / 2 + G * (0.7 + r() * 0.6) + h.w / 2) / step)); tries = 0; } else { i++; if (++tries % 6 === 0) h = dice(pick()); } }
  }
  if (!along.length) for (const p of round) { if (out.length >= Math.min(most, doc.edge ? 60 : 24)) break; const h = dice(pick()), q = loose(p, h); if (clear(q)) put(whole(q, h), h.look); }
  return out;
}
const pairs = (p) => Array.from({ length: p.length >> 1 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
// the same line with its points equally far apart
function evenly(line, step) {
  const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = at[at.length - 1], n = Math.max(1, Math.round(L / step)); if (L < 1e-6) return [line[0]]; let k = 1;
  return Array.from({ length: n + 1 }, (_, i) => { const d = (L * i) / n; while (k < line.length - 1 && at[k] < d) k++; const t = at[k] > at[k - 1] ? (d - at[k - 1]) / (at[k] - at[k - 1]) : 0; return [0, 1].map((j) => line[k - 1][j] + (line[k][j] - line[k - 1][j]) * t); });
}
