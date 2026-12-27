import { roomFaceAt } from '@/lib/floorplanGeom';
import { isShip, wallSamples } from '@/lib/floorplan';
import { isFence } from '@/lib/fences';
import { finishOf, patternOf } from './finishes';

// The outside of a building, wall by wall, for painting it from anywhere it can be seen: a yard, a balcony, or a window.
// The paint is kept on the wall in the plan, so every room and the 3D map show the same:
//   wall.style.coat, and plan.coat for all of them: a paint as in surfaces.js, and hue: its colour from afar (for the map)
// In the Paint tab its keys are '/out~<id of a wall>', and '/out~*' for every outside wall.
export const OUT = '/out~', EVERY = `${OUT}*`, isOutside = (key) => key.startsWith(OUT);
const SIDES = ['front', 'front left', 'left', 'back left', 'back', 'back right', 'right', 'front right'], sideOut = ([x, z]) => SIDES[Math.round((((Math.atan2(-x, z) * 180) / Math.PI + 360) % 360) / 45) % 8];

const near = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const drawnFloors = (plan, type) => plan.floors.filter((f) => f._faces && f.walls.length && (isShip(type) || f.level >= 0));

// Every wall that can be painted from outside. The plan may have a straight wall in pieces: they are painted together.
//   → { of: Map(id of a wall → { id, ids, label }), list, walls: [{ id, floor, pts, out: which way is out, or null, inner: rooms on both sides }] } in squares of the plan
export function outerWalls(plan, type) {
  const of = new Map(), list = [], walls = [], floors = drawnFloors(plan, type), named = new Map(), many = new Set(floors.map((f) => f.level)).size > 1;
  for (const f of floors) {
    const nodes = new Map(f.nodes.map((n) => [n.id, n])), byId = new Map(f.rooms.map((r) => [r.id, r])), roofed = (p) => { const r = byId.get(roomFaceAt(f._faces, p)?.roomId); return !!r && !r.open; }, here = [], at = new Map();
    for (const w of f.walls) {
      if (w.style?.dash === 'none' || isFence(w.style)) continue; const pts = wallSamples(w, nodes); if (pts.length < 2) continue;
      const i = pts.length >> 1, [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], step = Math.min(0.12, l), one = roofed([m[0] + n[0] * step, m[1] + n[1] * step]), two = roofed([m[0] - n[0] * step, m[1] - n[1] * step]);
      const e = { id: w.id, w, floor: f, pts, straight: pts.length === 2, n, out: one === two ? null : one ? [-n[0], -n[1]] : n, inner: one && two }; here.push(e); for (const k of [w.a, w.b]) at.set(k, [...(at.get(k) || []), e]);
    }
    const same = (p, q) => p.straight && q.straight && p.inner === q.inner && !p.out === !q.out && (p.out ? p.out[0] * q.out[0] + p.out[1] * q.out[1] > 0.9995 : Math.abs(p.n[0] * q.n[0] + p.n[1] * q.n[1]) > 0.9995);
    for (const e of here) {
      walls.push(e); if (of.has(e.id)) continue; const all = [e], got = new Set(all); for (let i = 0; i < all.length; i++) for (const k of [all[i].w.a, all[i].w.b]) for (const q of at.get(k)) if (!got.has(q) && same(all[i], q)) { got.add(q); all.push(q); }
      const ids = all.map((q) => q.id).sort(), name = `${e.inner ? 'Wall above a lower roof' : e.out ? `Outside wall, ${sideOut(e.out)}` : 'Yard wall'}`, where = many ? `, ${f.name}` : '', k = (named.get(name + where) || 0) + 1; named.set(name + where, k); const run = { id: ids[0], ids, floor: f, label: `${name}${k > 1 ? ` ${k}` : ''}${where}` }; list.push(run); for (const q of ids) of.set(q, run);
    }
  }
  return { of, list, walls };
}

// Whose outside is this? For the shapes drawn about a room: at(x, y, z, nx, ny, nz) → id of a wall, or null. Metres, as the room has them.
//   place(x, y): plan → metres · up(floor): how high that floor is here
export function wallFinder({ walls }, place, up) {
  const segs = walls.flatMap((e) => e.pts.slice(1).map((p, i) => { const a = place(...e.pts[i]), b = place(...p), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { id: e.id, a, b, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], out: e.out, inner: e.inner, y: up(e.floor) }; }));
  const floors = [...new Set(segs.map((s) => s.y))].sort((a, b) => a - b), cells = new Map(), CELL = 1.5, FAR = 2.4;
  const about = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = `${i},${j}`; let l = cells.get(k); if (!l) { l = segs.filter((s) => near((i + 0.5) * CELL, (j + 0.5) * CELL, s.a, s.b) < FAR + CELL); cells.set(k, l); } return l; };
  return (x, y, z, nx, ny, nz) => {
    let on = floors[0], best = null, least = FAR; for (const f of floors) if (f <= y + 0.02) on = f; const flat = Math.abs(ny) > 0.7;
    for (const s of about(x, z)) { let d = near(x, z, s.a, s.b) + (s.y === on ? 0 : 0.5) + (s.inner ? 0.3 : 0); if (d >= least) continue; if (!flat) { if (Math.abs(nx * s.n[0] + nz * s.n[1]) < 0.9) d += 0.6; if (s.out && nx * s.out[0] + nz * s.out[1] < -0.5) d += 0.4; } if (d < least) { least = d; best = s; } }
    return best?.id || null;
  };
}

// ── the paint in the plan, as the Paint tab has it, and back ──
const bare = ({ hue: _h, ...paint }) => paint;
export function coatsOf(plan) { const out = {}; if (plan.coat) out[EVERY] = bare(plan.coat); for (const f of plan.floors) for (const w of f.walls) if (w.style?.coat) out[`${OUT}${w.id}`] = bare(w.style.coat); return out; }
// → how to take it back
export function setCoats(plan, coats) {
  const was = [plan.coat], undo = [], made = (s) => { if (!s || !Object.keys(s).length) return null; const hue = hueOf(s); return hue ? { hue, ...s } : { ...s }; }, all = made(coats[EVERY]); if (all) plan.coat = all; else delete plan.coat;
  for (const f of plan.floors) for (const w of f.walls) { const old = w.style?.coat, next = made(coats[`${OUT}${w.id}`]); if (!old && !next) continue; const style = w.style; undo.push(() => { w.style = style; }); w.style = { ...style, coat: next || '' }; }
  return () => { if (was[0]) plan.coat = was[0]; else delete plan.coat; undo.forEach((q) => q()); };
}
// what colour a paint is from far away: a pattern's own, all together
const means = new Map(), meanOf = (f) => { if (!means.has(f)) { let m = [255, 255, 255]; try { const img = patternOf(f)?.image; if (img) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; m = [0, 1, 2].map((k) => { let n = 0; for (let i = k; i < d.length; i += 4) n += d[i]; return n / 256; }); } } catch { /* as if it were plain */ } means.set(f, m); } return means.get(f); };
function hueOf(s) { if (!s.c && !(s.f && s.f !== 'pic' && finishOf(s.f)?.[4])) return ''; const m = s.f && s.f !== 'pic' ? meanOf(s.f) : [255, 255, 255], c = /^#[0-9a-f]{6}$/i.test(s.c || '') ? [1, 3, 5].map((i) => parseInt(s.c.slice(i, i + 2), 16)) : [255, 255, 255]; return `#${m.map((v, i) => Math.round((v * c[i]) / 255).toString(16).padStart(2, '0')).join('')}`; }
