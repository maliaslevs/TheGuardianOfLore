import { itemName } from '@/lib/floorplanItems';
import { openingKind } from '@/lib/floorplan';
import { newId } from '@/lib/floorplanGeom';

// What was last copied in a building: a door or window, or furniture. One for the 2D floorplans, the rooms in 3D and the
// control rooms, kept in this browser, so it can be pasted on another floor, in another building or in another tab.
//   { kind: 'opening', o, tall, most }   see copyOpening in floorplan.js
//   { kind: 'things', list: [{ it, paint }], world }   it: as on a floorplan · paint: { a part of it: its paint }
// All of it in metres, as on a plan whose squares are a metre wide, so it is just as big wherever it is pasted.
// Something cut keeps its lore card for the first place it is pasted: it is the same thing, moved.
const KEY = 'gol-copied', heard = new Set();
let text = null, held = null;
const deep = (o) => JSON.parse(JSON.stringify(o)), r3 = (n) => Math.round(n * 1000) / 1000;
const good = (c) => (c?.kind === 'opening' && c.o?.kind && c.o.width > 0) || (c?.kind === 'things' && Array.isArray(c.list) && c.list.length > 0 && c.list.every((x) => x?.it?.kind));
export function getCopied() {
  let now = text; try { now = localStorage.getItem(KEY) ?? (held ? text : null); } catch { /* storage unavailable: only in this tab */ }
  if (now !== text) { text = now; try { const c = JSON.parse(now); held = good(c) ? c : null; } catch { held = null; } }
  return held;
}
export function setCopied(c) {
  held = c; text = JSON.stringify(c); try { localStorage.setItem(KEY, text); } catch { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }
  heard.forEach((f) => f());
}
export const onCopied = (f) => { const other = (e) => { if (e.key === KEY || e.key === null) f(); }; heard.add(f); window.addEventListener('storage', other); return () => { heard.delete(f); window.removeEventListener('storage', other); }; };

// ⌘C, ⌘X or ⌘V, meant for the building and not for some writing → 'copy' | 'cut' | 'paste' | null
export function pasteKey(e) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.repeat || e.defaultPrevented || e.target?.closest?.('textarea, select, input:not([type="range"]):not([type="color"]):not([type="checkbox"]), [contenteditable="true"], [role="dialog"], [role="menu"], [role="listbox"]')) return null;
  const does = { c: 'copy', x: 'cut', v: 'paste' }[e.key.toLowerCase()] || null; return does && does !== 'paste' && String(window.getSelection?.() || '').trim() ? null : does;
}

// a thing on a plan with its squares k times as big
const scaled = (it, k) => {
  const out = deep(it); for (const q of ['x', 'y', 'w', 'h']) if (out[q] != null) out[q] = r3(out[q] * k);
  if (out.d3?.fw) out.d3.fw = r3(out.d3.fw * k); const on = out.d3?.on; if (on) { for (const q of ['z', 'w', 'h', 'x', 'y']) if (on[q] != null) on[q] = r3(on[q] * k); on.q = on.q?.map((v) => r3(v * k)); } return out;
};
// items: as on a plan with M metres in a square · paintOf(it) · cut: they are taken away from where they were
export function packThings(items, M, { paintOf = () => null, cut = false, world = '' } = {}) {
  return { kind: 'things', world, list: items.map((it) => { const { lore_id, ...rest } = scaled(it, M), paint = paintOf(it); return { it: cut && lore_id ? { ...rest, lore_id } : rest, ...(paint ? { paint } : {}) }; }) };
}
// → { list: [{ it, paint }], x, y: the middle of them } for a plan with M metres in a square, under new names
export function unpackThings(c, M, world = '') {
  const ids = new Map(c.list.map(({ it }) => [it.id, newId()]));
  const list = c.list.map(({ it: was, paint }) => {
    const it = scaled(was, 1 / M), e = it.d3; it.id = ids.get(was.id); if (c.world !== world) delete it.lore_id;
    if (e?.on) { if (ids.has(e.on.i)) e.on.i = ids.get(e.on.i); else delete e.on; } // what it hung on or sat on isn't there, unless it was copied too
    if (e?.sat) { if (ids.has(e.sat)) e.sat = ids.get(e.sat); else { delete e.sat; delete e.ps; delete e.h; } }
    if (e && !Object.keys(e).length) delete it.d3; return { it, paint };
  }), xs = list.map((q) => q.it.x || 0), ys = list.map((q) => q.it.y || 0);
  return { list, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}
// what was cut has been put down: from now on it is an ordinary copy
export function putDown(c) { if (c.list?.some((x) => x.it.lore_id)) setCopied({ ...c, list: c.list.map(({ it: { lore_id: _, ...it }, ...x }) => ({ ...x, it })) }); }

export const packOpening = ({ o, tall, most }, M) => ({ kind: 'opening', o: { ...o, width: r3(o.width * M) }, tall, most: Number.isFinite(most) ? most : null });
export const unpackOpening = (c, M) => ({ o: { ...deep(c.o), width: r3(c.o.width / M) }, tall: c.tall || 1, most: c.most ?? Infinity });

// the paint of one piece, out of the paint of its room, and back under another name
export const paintOf = (skin, id) => { const own = Object.entries(skin || {}).filter(([k]) => k.startsWith(`${id}/`)).map(([k, v]) => [k.slice(id.length + 1), v]); return own.length ? Object.fromEntries(own) : null; };
export const paintAs = (paint, id) => Object.fromEntries(Object.entries(paint || {}).map(([k, v]) => [`${id}/${k}`, v]));

export const copiedName = (c) => (!c ? '' : c.kind === 'opening' ? openingKind(c.o.kind).label.toLowerCase() : c.list.length > 1 ? `${c.list.length} things` : itemName(c.list[0].it).toLowerCase());
