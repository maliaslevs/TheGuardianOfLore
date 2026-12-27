import { MAP_TABLE } from './decor/mapTable';
import { itemDef, linkDirs } from '@/lib/floorplanItems';
import { about, nameOf, putOf } from './decor';
import { footOf } from '@/lib/stairs';
import { isThemed, stairTheme } from '@/lib/stairTheme';
import { mountOn, mountedAt } from '@/lib/mounts';
import { isStage, levelAt } from './decor/stages';
import { PLAN, SMALL, hasPlan, planPiece } from './decor/planPieces';
import { inWalls, putClear, turned } from '@/lib/clearOfWalls';
import { mayCross, outlineOf } from '@/lib/solidWalls';

// The furniture of a room in a floorplan is the plan's own: what stands on the
// plan stands in the room, and what is moved, added or taken out there changes
// on the plan. This turns one into the other.
//   plan: { id, kind, x, y, w, h, rot, color, colors, label, lore_id, to, d3 }, in squares from the plan's corner
//   room: see decor/index.js, in metres from the middle of the room
// d3 holds what a plan has no word for: how high it is, its size, what it opens, the words on it (tx; t is how tall it is),
// and for decor that isn't on the plan's own list (kind 'decor') what it is.
const r3 = (n) => Math.round(n * 1000) / 1000, same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), DEG = Math.PI / 180;
const turnOf = (rot) => r3(Math.atan2(Math.sin(-rot * DEG), Math.cos(-rot * DEG))), rotOf = (r) => Math.round((((-r / DEG) % 360) + 360) * 10) % 3600 / 10;
const over = (it, x, y, more = 0) => { const a = -(it.rot || 0) * DEG, dx = x - it.x, dy = y - it.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(u) <= it.w / 2 + more && Math.abs(v) <= it.h / 2 + more; };
const drop = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === '' || o[k] === null) delete o[k]; return o; };
const solidWall = (q) => { const d = q.wall?.dash; return d !== 'none' && d !== 'fence'; };

// Is this part of the wall a window, or a glass door? n: from area.near
const glassAt = (n, x, z) => { const e = n?.e; if (!e) return false; const u = e.u0 + (x - e.p[0]) * e.d[0] + (z - e.p[1]) * e.d[1]; return e.wall.gaps.some((g) => (g.kind === 'window' || g.v.glass) && u > g.u0 && u < g.u1); };
// The plan's things that are in this room. S: from measureRoom
export function itemsHere(S, items) {
  const faces = S.floor._faces.rooms; return items.filter((it) => {
    const foot = footOf(it), p = S.at(...foot); if (S.area.inside(...p)) return true;
    const n = S.area.near(...p); if (!n || n.d > 0.75) return false; // in the wall: it belongs to the room it is nearest to
    return !faces.some((f) => f !== S.face && f.roomId && insideFace(f, ...foot) && n.d > 0.3) && (insideFace(S.face, ...foot) || !faces.some((f) => f !== S.face && insideFace(f, ...foot)));
  });
}
const inside = (p, pts) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) on = !on; } return on; };
const insideFace = (f, x, y) => inside([x, y], f.poly) && !(f.holes || []).some((h) => inside([x, y], h.poly));

// one thing of the plan as a piece for a room, but for where it is · M: metres in a square
export function asPiece(it, M, goes = () => false) {
  const e = it.d3 || {}; let o;
  if (it.kind === 'decor') { if (!e.k) return null; const { y: _y, z: _z, t: _t, nm: _nm, up: _up, on: _on, tx, fw, ...rest } = e; const k = fw && it.w ? it.w / fw : 1; o = { ...rest, t: tx, i: it.id, r: turnOf(it.rot || 0), s: r3((e.s || 1) * k), c: it.color, lo: it.lore_id }; if (e.k === MAP_TABLE) Object.assign(o, { s: e.s || 1, w: r3(((it.w || 1.5) * M) / (e.s || 1)), dp: r3(((it.h || 1) * M) / (e.s || 1)) }); /* as wide and as deep as it is drawn */ } else {
    if (!hasPlan(it.kind)) return null; const D = itemDef(it.kind), s = e.s || 1; o = { i: it.id, k: 'plan', q: it.kind, w: r3(((it.w || D.w) * M) / s), d: r3(((it.h || D.h) * M) / s), r: turnOf(it.rot || 0), s, c: it.color, cs: it.colors && Object.keys(it.colors).length ? it.colors : undefined, n: it.label, to: D.link ? linkDirs(it).length > 1 ? 'both' : linkDirs(it)[0] : undefined, go: D.link && goes(it) ? 1 : undefined, lo: it.lore_id, v: e.v, h: e.h, o: e.o, hi: e.hi, st: e.st, ra: e.ra, wy: e.wy, tw: e.tw, cw: e.cw, mi: e.mi, fr: e.fr, fl: e.fl, sm: e.sm, sy: e.sy, tp: e.tp, rl: e.rl, ul: e.ul, src: e.src, bf: e.bf };
  }
  return drop(o);
}
// …and a piece of a room as a thing for a plan with squares of a metre, for copying · size: [w, h, d] metres
export function asItem(o, size) {
  const put = putOf(o), [x, y, z] = o.p, d3 = keptOf(o); if (put === 'wall') d3.y = y; else if (put === 'stand' && o.h) d3.y = o.h;
  return { ...asThing(o, { id: o.i, x: r3(x), y: r3(z), rot: rotOf(o.r || 0) }, d3, size, r3), ...(o.lo ? { lore_id: o.lo } : {}) };
}

// plan → room · goes(item): true when these stairs lead somewhere
//   faces: the walls (see wallFaces in planRoom.js). What goes into one on the plan is shown clear of it; the plan only changes when it is moved
export function toDecor(S, items, goes = () => false, faces = null) {
  const { M, H } = S, off = new Map(), byId = new Map(items.map((it) => [it.id, it]));
  const list = items.map((it) => {
    const e = it.d3 || {}, [x, z] = S.at(it.x, it.y); let o;
    o = asPiece(it, M, goes); if (!o) return null;
    const P = o.k === 'plan' ? PLAN[o.q] : null; let put = putOf(o), y = 0, p = [x, z]; const up = put === 'stand' || put === 'flat' ? levelAt(items, M, it) : 0; // on a raised floor
    const held = put === 'wall' && mountedAt(it, items); if (held) { p = S.at(...held.touch); o.on = held.H.id; o.r = turnOf(held.rot); y = (e.y ?? 1.6) + levelAt(items, M, held.H) - (e.on.l || 0); } // on another piece
    else if (put === 'wall') { // against the wall it is nearest to; too far from any, it stands on its own
      const n = S.area.near(x, z, solidWall), far = (it.h || 0.3) * M * 0.5 + 0.5; if (!n || (P && n.d > far && !S.open)) { if (P) { o.v = 1; put = 'stand'; } } if (put === 'wall' && n) { const off = e.z < 0 && !glassAt(n, x, z) && !(S.kind === 'cave' && e.z > -0.4) ? 0.004 : e.z ?? 0.004; p = [n.x + n.n[0] * off, n.z + n.n[1] * off]; o.r = r3(Math.atan2(n.n[0], n.n[1])); y = e.y ?? Math.min(P?.high || 1.6, H - 0.5); }
      if (put === 'stand') y = 0;
    } else if (put === 'hang') { const top = S.top ? S.top(x, z) : H; y = e.y !== undefined ? top + e.y : top - (e.h || 0); } else if (put === 'flat') y = e.y ?? 0.004; else if (e.y !== undefined) y = e.y; else if (SMALL.has(o.q)) { // small things put on a table stand on it
      let top = 0; for (const t of items) if (t !== it && t.kind !== 'decor' && hasPlan(t.kind) && !SMALL.has(t.kind) && t.kind !== 'rug' && over(t, it.x, it.y)) { const a = planPiece({ q: t.kind, w: (t.w || 1) * M, d: (t.h || 1) * M }), high = a.top * (t.d3?.sy || 1); if (a.top > 0.4 && a.top < 1.3) top = Math.max(top, high); } y = top;
    }
    // what stood on something that has gone, or been moved on the plan, is on the floor
    if (put === 'stand' && e.y > 0.05 && !e.h && e.y < 1.4 && S.area.inside(x, z) && !items.some((t) => t !== it && !(up && isStage(t)) && over(t, it.x, it.y, 0.12))) y = 0; if (put === 'stand' || put === 'flat') y += up;
    const own = o.k === 'plan' ? o.q : ''; if (faces && (put === 'stand' || put === 'flat') && !mayCross(own) && !o.sat) {
      const small = o.k === 'person' ? 0.4 * (o.s || 1) : 99, parts = outlineOf(own, Math.min(small, (it.w || 1) * M), Math.min(small, (it.h || 1) * M), it.d3).map((q) => turned(q, (it.rot || 0) * DEG)); if (S.area.inside(x, z) && inWalls(x, z, parts, faces, { bare: true }) > 0.02) { const q = putClear(x, z, parts, faces); if (q.fits) off.set(it.id, [q.x - x, q.y - z]); }
    }
    return { ...o, p: [r3(p[0]), r3(y), r3(p[1])] };
  }).filter(Boolean);
  if (off.size) for (const o of list) { // and what is on it goes with it
    const it = byId.get(o.i), under = o.on || (o.p[1] > 0.05 && !off.has(o.i) && items.find((t) => t !== it && off.has(t.id) && over(t, it.x, it.y))?.id), d = off.get(under || o.i); if (d) o.p = [r3(o.p[0] + d[0]), o.p[1], r3(o.p[2] + d[1])];
  }
  return list;
}

// what the stairs of a room are made like: a piece of it → see lib/stairTheme.js, or null for anything else
export const stairsOf = (S) => (o) => {
  if (o.k !== 'plan' || !isThemed(o.q) || !o.p || !o.i) return null; const [x, y] = S.back(o.p[0], o.p[2]), s = o.s || 1;
  return stairTheme(S.plan, S.floor, { id: o.i, kind: o.q, x, y, w: (o.w * s) / S.M, h: (o.d * s) / S.M, rot: rotOf(o.r || 0), to: o.to, d3: { sm: o.sm, wy: o.wy } }, S.type, String(o.i).startsWith('arr-'));
};

// The far end of stairs of another storey, changed here: what that makes of the stairs themselves, on their own floor.
//   real: the stairs · was, now: their far end as this room had it and has it
export function farChanged(S, real, was, now) {
  const to = { ...real }, d3 = { ...real.d3 }, s = now.s || 1, size = (k) => [now, was].map((o) => o[k] * (o.s || 1));
  if (!same(was.p, now.p)) { const a = S.back(was.p[0], was.p[2]), b = S.back(now.p[0], now.p[2]); to.x = r3(real.x + b[0] - a[0]); to.y = r3(real.y + b[1] - a[1]); }
  if ((was.r || 0) !== (now.r || 0)) to.rot = rotOf(now.r || 0);
  for (const [k, side] of [['w', 'w'], ['h', 'd']]) if (!same(...size(side))) to[k] = r3((now[side] * s) / S.M);
  for (const [k, side] of [['color', 'c'], ['colors', 'cs'], ['label', 'n']]) if (!same(was[side], now[side])) to[k] = now[side];
  for (const k of ['wy', 'tw', 'cw', 'mi', 'rl', 'sm']) if (!same(was[k], now[k])) { d3[k] = now[k]; if (k === 'sm') delete d3.fl; }
  drop(d3); to.d3 = Object.keys(d3).length ? d3 : undefined; return drop(to);
}

// what d3 holds of a piece wherever it stands
function keptOf(o) {
  const s = o.s || 1, d3 = {};
  if (s !== 1) d3.s = s; if (o.h) d3.h = o.h; if (o.o !== undefined) d3.o = o.o; if (o.v) d3.v = 1; if (o.hi) d3.hi = o.hi; if (o.st) d3.st = o.st; if (o.ra) d3.ra = 1; if (o.ul !== undefined) d3.ul = o.ul; for (const k of ['wy', 'tw', 'cw', 'mi', 'fr', 'fl', 'sm', 'sy', 'tp', 'rl', ...(o.k === 'plan' ? ['src', 'bf'] : [])]) if (o[k]) d3[k] = o[k];
  return d3;
}
// what a piece is, on a plan · base: its name and place there · sq: metres → squares
function asThing(o, base, d3, size, sq) {
  const put = putOf(o), s = o.s || 1;
  if (o.k === 'plan') return drop({ ...base, kind: o.q, w: sq(o.w * s), h: sq(o.d * s), color: o.c, colors: o.cs, label: o.n, to: o.to || (planPiece(o)?.link ? linkDirs({ kind: o.q })[0] : undefined), d3: Object.keys(d3).length ? d3 : undefined });
  const { i: _i, p: _p, r: _r, c: _c, lo: _l, s: _s, h: _h, o: _o, go: _g, on: _m, ...what } = o, [w, t, d] = size || [0.5, 0.5, 0.5], fw = Math.max(0.1, sq(w));
  return drop({ ...base, kind: 'decor', w: fw, h: Math.max(0.06, sq(d)), color: o.c, d3: { ...d3, ...(put === 'hang' && w > 0.9 ? { up: 1 } : {}), ...what, tx: o.t, nm: nameOf(o) === (about(o).name || '') ? undefined : nameOf(o), t: r3(t), fw } });
}

// room → plan · before: the plan's things as they were · loaded: what toDecor made of them, by id · sizes(id) → [w, h, d] metres
export function toItems(S, list, before, loaded, sizes = () => null) {
  const { M, H } = S, was = new Map(before.map((it) => [it.id, it])), sq = (n) => r3(n / M);
  // the raised floors as they are now, and how high the floor is under something then and now
  const floors = list.filter(isStage).map((o) => { const s = o.s || 1, [x, y] = S.back(o.p[0], o.p[2]); return { id: o.i, kind: o.q, x, y, w: (o.w * s) / M, h: (o.d * s) / M, rot: rotOf(o.r || 0), d3: { s, hi: o.hi, st: o.st }, abs: o.p[1] }; });
  const then = (it) => levelAt(before, M, it), now = (o) => { const [x, y] = S.back(o.p[0], o.p[2]); return floors.length ? levelAt(floors, M, floors.find((f) => f.id === o.i) || { id: o.i, x, y, kind: '' }) : 0; };
  const done = list.map((o) => {
    const old = was.get(o.i), same = loaded.get(o.i), low = ['stand', 'flat'].includes(putOf(o)) ? now(o) : 0; if (old && same && (!['stand', 'flat'].includes(putOf(o)) || Math.abs(then(old) - low) < 0.002) && JSON.stringify(sorted(same)) === JSON.stringify(sorted(o))) return old; // untouched
    const put = putOf(o), size = sizes(o.i), s = o.s || 1, [x, y, z] = o.p, deep = put === 'wall' ? Math.max(0.06, (size?.[2] || 0.1) / 2) : 0, at = S.back(x + Math.sin(o.r || 0) * deep, z + Math.cos(o.r || 0) * deep), d3 = keptOf(o);
    const above = r3(y - low);
    if (put === 'wall' && o.on) d3.y = y; else if (put === 'wall') { d3.y = y; const n = S.area.near(x, z, solidWall); const off = n ? (x - n.x) * n.n[0] + (z - n.z) * n.n[1] : 0; if (off > 0.012) d3.z = r3(Math.min(0.4, off)); else if (off < -0.004 && (glassAt(n, x, z) || (S.kind === 'cave' && off > -0.4))) d3.z = r3(off); /* stuck to a window, set back in the wall */ } else if (put === 'hang') d3.y = r3(y - (S.top ? S.top(x, z) : H)); else if (put === 'flat') { if (Math.abs(above) > 0.006) d3.y = above; } else if (Math.abs(above) > 0.03 || (SMALL.has(o.q) && before.some((t) => t.id !== o.i && t.kind !== 'decor' && !isStage(t) && over(t, ...at)))) d3.y = above;
    const base = { ...old, id: o.i, x: r3(at[0]), y: r3(at[1]), rot: rotOf(o.r || 0) };
    if (!old && o.lo) base.lore_id = o.lo; // (cut on the plan and pasted here)
    return asThing(o, base, d3, size, sq);
  });
  list.forEach((o, i) => { const H = o.on && done.find((q) => q.id === o.on), it = done[i]; if (H && it !== was.get(o.i)) it.d3 = { ...it.d3, on: mountOn(it, H, S.back(o.p[0], o.p[2]), now(list.find((q) => q.i === o.on))) }; });
  const mine = new Map(done.map((it) => [it.id, it])); // the same order as before, new things last
  return [...before.filter((it) => mine.has(it.id)).map((it) => mine.get(it.id)), ...done.filter((it) => !was.has(it.id))];
}
const sorted = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
// Kinds the plan knows that the room has no shape for yet stay on the plan.
export const unknown = (items) => items.filter((it) => (it.kind === 'decor' ? !it.d3?.k : !hasPlan(it.kind)));