// How a book's contents become pages.
//   an item: { key, title, level (0: a chapter, 1: within it), count: how many pages it takes }
// Even pages are on the left. In a spread, page 0 is the inside of the cover and
// page 1 the title; on a small screen there is one page at a time and no blanks.
const FIRST = { spread: [{ k: 'end' }], single: [] };

// → { list: [{ k: 'end' | 'title' | 'contents' | 'item' | 'blank', i, c }], start: { key: page }, contents: page }
//   head: false for a book whose own first page is its title · contents: how many pages the contents take · right: its first page belongs on the right
export function layPages(items, { single = false, head = true, contents = 1, right = false } = {}) {
  const list = [...FIRST[single ? 'single' : 'spread']], start = {}; let at = null;
  if (head) list.push({ k: 'title' });
  if (contents > 0) { at = list.length; for (let c = 0; c < contents; c++) list.push({ k: 'contents', c }); }
  if (right && !single && list.length % 2 === 0) list.push({ k: 'blank' });
  items.forEach((it, i) => { start[it.key] = list.length; for (let c = 0; c < Math.max(1, it.count || 1); c++) list.push({ k: 'item', i, c }); });
  if (!single && list.length % 2) list.push({ k: 'end', last: true });
  return { list, start, contents: at };
}
// The number printed on a page, or none.
export const numberOf = (list, p) => (list[p] && ['item', 'contents'].includes(list[p].k) ? p + (list[0]?.k === 'end' ? 0 : 1) : null);
// The first page showing when page p is (the left one of a spread), kept inside the book.
export const spreadAt = (p, n, single) => { const x = Math.max(0, Math.min(n - 1, p)); return single ? x : x - (x % 2); };
export const stepFrom = (at, by, n, single) => spreadAt(at + by * (single ? 1 : 2), n, single);

// A place in a book that stays right when the pages are laid again: an item and
// how far into it, or one of the pages before them.
export const placeAt = (list, items, p) => { const x = list[p] || list[0]; return x?.k === 'item' ? { i: items[x.i].key, c: x.c } : { k: x?.k || 'title', c: x?.c || 0 }; };
export function pageOf(laid, items, place) {
  if (!place) return 0;
  if (place.i !== undefined) { const s = laid.start[place.i]; if (s === undefined) return null; const it = items.find((x) => x.key === place.i); return s + Math.min(place.c || 0, Math.max(1, it?.count || 1) - 1); }
  if (place.k === 'contents' && laid.contents !== null) return laid.contents; const p = laid.list.findIndex((x) => x.k === place.k); return p < 0 ? 0 : p;
}

// The tabs down the edge of a book: the letters its items begin with, or the ones given to them.
//   → [{ label, key }] in order, or none when there would be only a few
export function tabsOf(items, least = 14) {
  if (items.some((it) => it.tabs)) return items.flatMap((it) => (it.tabs || []).map((t) => ({ ...t, key: it.key }))); // (its own: [{ label, mark }])
  const list = items.filter((it) => it.level); if (list.length < least) return [];
  const out = [], seen = new Set();
  for (const it of list) { const ch = letterOf(it.title); if (!seen.has(ch)) { seen.add(ch); out.push({ label: ch, key: it.key }); } }
  return out.length > 2 && out.length <= 40 && list.every((it, i) => !i || order.compare(sorted(list[i - 1].title), sorted(it.title)) <= 0) ? out : [];
}
const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export const sorted = (t) => String(t || '').trim().replace(/^(the|a|an)\s+(?=\S)/i, ''); // “The Thornwood Guild” stands under T for Thornwood
export const byName = (a, b) => order.compare(sorted(a), sorted(b)) || order.compare(String(a), String(b));
export const letterOf = (t) => { const ch = [...sorted(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')].find((c) => /[\p{L}\p{N}]/u.test(c)); return !ch ? '#' : /\p{N}/u.test(ch) ? '#' : ch.toLocaleUpperCase(); };

// The contents of a very long book: a line for each letter (“Aria to Azure”) in place of a line for each name.
//   rows: [{ key, title, level }] → the same, with the long chapters folded
export function foldRows(rows, most = 160) {
  if (rows.length <= most || rows.some((r) => r.page)) return rows;
  const out = []; let from = 0;
  const close = (to) => { const part = rows.slice(from, to), letters = []; for (const r of part) { const ch = letterOf(r.title), last = letters.at(-1); if (last?.letter === ch) { last.end = r.title; last.n++; } else letters.push({ ...r, letter: ch, end: r.title, n: 1 }); }
    out.push(...(part.length > 24 && letters.length <= 40 ? letters : part)); };
  rows.forEach((r, i) => { if (!r.level) { close(i); out.push(r); from = i + 1; } }); close(rows.length);
  return out;
}

// Search: every word typed must be there; names first, then the text. words(item): what it says
export function findIn(items, q, words, most = 40) {
  const want = q.toLowerCase().split(/\s+/).filter(Boolean); if (!want.length) return [];
  const first = [], named = [], said = [];
  for (const it of items) {
    const t = String(it.title || '').toLowerCase(); if (want.every((w) => t.includes(w))) { (t.startsWith(want[0]) || sorted(t).startsWith(want[0]) ? first : named).push({ it }); continue; }
    if (said.length >= most) continue; const text = words(it), low = text.toLowerCase(); if (!want.every((w) => low.includes(w) || t.includes(w))) continue;
    const at = Math.max(0, low.indexOf(want.find((w) => low.includes(w)))), from = Math.max(0, at - 36); said.push({ it, note: `${from ? '…' : ''}${text.slice(from, at + 70).trim()}…` });
  }
  return [...first, ...named, ...said].slice(0, most);
}

// ── ribbons ── { [book]: { at: place, ribbons: [{ at: place, t: title, h: colour }] } }
export const RIBBONS = ['#a3262a', '#1f5f8b', '#2f7a3f', '#c78a17', '#6b3fa0', '#b5527a', '#3a3f4a'], MOST = 7, BOOKS = 60;
const same = (a, b) => a && b && (a.i !== undefined ? a.i === b.i && (a.c || 0) === (b.c || 0) : b.i === undefined && a.k === b.k);
export const ribbonAt = (mine, places) => (mine?.ribbons || []).find((r) => places.some((p) => same(r.at, p))) || null;
export function putRibbon(all, book, at, t) { // the oldest gives way when there are too many, and so does the book longest unread
  const mine = all[book] || {}, used = (mine.ribbons || []).map((r) => r.h), h = RIBBONS.findIndex((_, i) => !used.includes(i)), list = [...(mine.ribbons || []), { at, t: String(t || '').slice(0, 80), h: h < 0 ? used[0] : h }].slice(-MOST);
  return keep(all, book, { ...mine, ribbons: list });
}
export const cutRibbon = (all, book, r) => keep(all, book, { ...all[book], ribbons: (all[book]?.ribbons || []).filter((x) => !same(x.at, r.at)) });
export const leaveAt = (all, book, at) => (same(all[book]?.at, at) ? all : keep(all, book, { ...all[book], at }));
const keep = (all, book, mine) => { const { [book]: _, ...rest } = all, keys = Object.keys(rest), gone = keys.filter((k) => !rest[k].ribbons?.length).slice(0, Math.max(0, keys.length + 1 - BOOKS)); return { ...Object.fromEntries(Object.entries(rest).filter(([k]) => !gone.includes(k))), [book]: mine }; };
