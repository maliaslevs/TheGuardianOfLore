import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';
import { isStored } from '@/lib/longText';

// The documents bookcase: empty at first, then a book for every document, its
// title on the spine. Longer documents make thicker books. They stand
// in the order chosen for them (else alphabetical), read like a page: along each shelf, then the one below.
const MOST = 256, THIN = 0.026, GAP = 0.0025;
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };

// About how many pages a document has.
export function pagesOf(d) {
  if (d.kind === 'sheet') return 25 + (d.page_count || 1) * 15;
  if (d.kind !== 'written') return d.page_count || 1;
  const s = d.body || ''; return s.startsWith('parts:') ? 400 : (s.length * (isStored(s) ? 3 : 1)) / 2000;
}
const thick = (d) => 0.04 + 0.045 * (1 - Math.exp(-pagesOf(d) / 110));

const named = (d) => String(d.title || '').trim() || 'Untitled', order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export const byTitle = (a, b) => order.compare(named(a), named(b)) || String(a.id).localeCompare(String(b.id));
// The order chosen for the shelf; books not placed yet follow, by title.
const placed = (d) => (typeof d.shelf_order === 'number' ? d.shelf_order : Infinity);
// A series stands together, in its order, where its title would put it.
const shelfName = (d) => String(d.series || '').trim() || named(d);
const inSeries = (d) => (String(d.series || '').trim() ? (typeof d.series_number === 'number' ? d.series_number : Infinity) : -Infinity);
export const byShelf = (a, b) => (placed(a) - placed(b)) || order.compare(shelfName(a), shelfName(b)) || (inSeries(a) - inSeries(b) || 0) || byTitle(a, b);

// Which books stand where. → { books: [{ d, row, x, t, h, lean }], left: how many didn't fit }
export function arrange(docs, rows) {
  // the shelves nearest eye level are used first; those in use are read from the top down, one case after another
  const near = [...rows].sort((a, b) => a.rank - b.rank), read = (n) => near.slice(0, n).sort((a, b) => (a.bay || 0) - (b.bay || 0) || b.m.elements[13] - a.m.elements[13] || (a.at || 0) - (b.at || 0));
  let list = [...docs].sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')) || String(a.id).localeCompare(String(b.id))).slice(-MOST); // if they can't all stand here, the newest do
  const lay = (k) => { let out = null; for (let n = 1; n <= near.length; n++) { out = fill(k, read(n)); if (out.fits) break; } return out; };
  // books given a shelf of their own (_row: which one) stand there first, at its left end
  const pinned = (d) => d._row !== undefined && rows.some((q) => q.src === d._row), anyPinned = list.some(pinned);
  const fill = (k, by) => {
    const books = [], used = new Map(), sorted = [...list].sort(byShelf);
    const add = (d, row, x, t) => { const u = hash(d.id); books.push({ d, row, x, t, h: row.h * (0.8 + ((u >>> 8) % 100) / 100 * 0.17), lean: 0 }); used.set(row, x + t + GAP); };
    for (const d of sorted) {
      if (!pinned(d)) continue; const t = Math.max(THIN, thick(d) * k);
      const row = rows.filter((q) => q.src === d._row).sort((a, b) => (a.at || 0) - (b.at || 0)).find((q) => (used.get(q) || 0) + t <= q.w); if (!row) return { books, fits: false };
      add(d, row, used.get(row) || 0, t);
    }
    let r = 0, x = by.length ? used.get(by[0]) || 0 : 0;
    for (const d of sorted) {
      if (pinned(d)) continue; const t = Math.max(THIN, thick(d) * k); while (r < by.length && x + t > by[r].w) { r++; x = r < by.length ? used.get(by[r]) || 0 : 0; } if (r === by.length) return { books, fits: false };
      add(d, by[r], x, t); x += t + GAP;
    }
    const last = books.at(-1), before = books.at(-2); // the last one leans on its neighbour
    if (!anyPinned && last && before?.row === last.row) { const a = 0.13, off = Math.min(last.h, before.h) * Math.sin(a); if (last.x + off + last.t < last.row.w) { last.lean = a; last.x += off; } }
    return { books, fits: true };
  };
  let k = 1.3, out = lay(k); while (!out.fits && k > 0.3) { k *= 0.93; out = lay(k); }
  if (!out.fits) { list = list.slice(-Math.floor(out.books.length * 0.98)); out = lay(k); while (!out.fits && list.length) { list = list.slice(3); out = lay(k); } }
  return { books: out.books, left: docs.length - out.books.length };
}

// A bookcase whose books were each put on a shelf (_row: which one), in the order given;
// a crowded shelf has thinner books, and what still doesn't fit is left off.
export function arrangeRows(docs, rows) {
  const books = [];
  rows.forEach((row, i) => {
    const list = docs.filter((d) => d._row === i), lay = (k) => { const out = []; let x = 0; for (const d of list) { const t = Math.max(THIN, thick(d) * k); if (x + t > row.w) break; const u = hash(d.id); out.push({ d, row, x, t, h: row.h * (0.86 + ((u >>> 8) % 100) / 100 * 0.12), lean: 0 }); x += t + GAP; } return out; };
    let k = 1.2, out = lay(k); while (out.length < list.length && k > 0.3) { k *= 0.92; out = lay(k); } books.push(...out);
  });
  return { books, left: docs.length - books.length };
}

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const apart = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const css = (c) => `#${c.getHexString()}`;

// The edges of the pages, seen from above: 3 cm of them side by side, some a little darker than others.
function leaves() { const c = document.createElement('canvas'); c.width = 128; c.height = 4; const x = c.getContext('2d'); for (let i = 0; i < 128; i++) { const v = 214 + (hash(`leaf${i}`) % 42); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 1, 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// One spine, drawn in millimetres.
function drawSpine(x, w, h, b, d, style) {
  const u = hash(b.d.id), cover = b.cover, r = (i) => ((hash(`${b.d.id}${i}`) % 1000) / 1000);
  const gilt = new THREE.Color(style === 'office' ? d.paper : d.metal).lerp(new THREE.Color('#fff2c8'), 0.35),
    light = style === 'ancient' ? new THREE.Color(d.paper) : gilt, deep = new THREE.Color(style === 'ancient' ? d.ink : '#1d1510'), dark = apart(light, cover) >= apart(deep, cover) * (style === 'tower' ? 0.75 : 0.95), own = /^#[0-9a-f]{6}$/i.test(b.d.title_color || '') ? new THREE.Color(b.d.title_color) : null, ink = own || (dark ? light : deep), shade = own ? lum(own) > lum(cover) : dark; // whichever reads better on this cover, unless one was chosen for it
  x.fillStyle = css(cover); x.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { x.fillStyle = r(i) < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; const s = 1 + r(i + 99) * (style === 'ancient' ? 16 : 7); x.beginPath(); x.ellipse(r(i + 300) * w, r(i + 600) * h, s * 0.6, s, 0, 0, 7); x.fill(); } // worn leather
  const line = (y, t, c) => { x.fillStyle = c; x.fillRect(0, y, w, t); };
  if (style === 'tower') for (const y of [0.09, 0.2, 0.8, 0.91]) { const at = h * y; line(at - 3, 6, css(cover.clone().multiplyScalar(1.35))); line(at + 3, 1.6, 'rgba(0,0,0,.4)'); line(at - 5.4, 0.9, css(gilt)); line(at + 6.2, 0.9, css(gilt)); }
  else if (style === 'office') { const n = u % 3; if (n === 0) { line(h * 0.11, 1.4, css(ink)); line(h * 0.135, 0.8, css(ink)); line(h * 0.86, 1.4, css(ink)); } else if (n === 1) line(h * 0.8, h * 0.075, css(new THREE.Color(d.accent).lerp(cover, 0.15))); else { line(h * 0.09, 3, css(ink)); line(h * 0.87, 3, css(ink)); } }
  else for (const y of [0.12, 0.155, 0.83, 0.865]) { const at = h * y; x.strokeStyle = css(new THREE.Color(d.weave).lerp(new THREE.Color('#e8d9b4'), 0.3)); x.lineWidth = 2.6; x.beginPath(); x.moveTo(0, at + r(y) * 2); x.lineTo(w, at - r(y + 1) * 3); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 0.7; x.stroke(); } // cords round a hide

  // a small mark for what kind it is
  const m = Math.min(w * 0.42, 15), mx = w / 2 - m / 2, my = h * (style === 'ancient' ? 0.915 : style === 'tower' ? 0.855 : 0.925) - m / 2; x.strokeStyle = x.fillStyle = css(ink); x.lineWidth = m * 0.1; x.globalAlpha = 0.85;
  if (b.d.kind === 'sheet') { x.strokeRect(mx, my, m, m); x.beginPath(); for (const k of [1 / 3, 2 / 3]) { x.moveTo(mx, my + m * k); x.lineTo(mx + m, my + m * k); } x.moveTo(mx + m * 0.4, my); x.lineTo(mx + m * 0.4, my + m); x.stroke(); }
  else if (b.d.kind === 'written') { x.beginPath(); x.moveTo(mx + m * 0.5, my + m); x.lineTo(mx + m * 0.22, my + m * 0.38); x.lineTo(mx + m * 0.5, my); x.lineTo(mx + m * 0.78, my + m * 0.38); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(mx + m * 0.5, my + m); x.lineTo(mx + m * 0.5, my + m * 0.45); x.stroke(); }
  else { x.strokeRect(mx + m * 0.14, my, m * 0.72, m); for (const k of [0.3, 0.52, 0.74]) x.fillRect(mx + m * 0.28, my + m * k, m * 0.44, m * 0.07); }
  x.globalAlpha = 1;

  // the title, reading downwards; two lines when it is long
  const top = h * (style === 'ancient' ? 0.185 : style === 'tower' ? 0.235 : 0.165), end = h * (style === 'ancient' ? 0.8 : style === 'tower' ? 0.77 : 0.775), long = end - top, text = String(b.d.title || 'Untitled').trim() || 'Untitled', f = d.font_title;
  const face = (s) => { x.font = `${hasBold(f) ? 700 : 400} ${s}px ${f}`; }, wide = (t) => x.measureText(t).width;
  const halves = () => { const words = text.split(/\s+/); let best = null; for (let i = 1; i < words.length; i++) { const p = [words.slice(0, i).join(' '), words.slice(i).join(' ')], n = Math.max(wide(p[0]), wide(p[1])); if (!best || n < best.n) best = { p, n }; } return best; };
  face(20); const one = Math.min(w * 0.64, 36 * (d.font_size || 1), (20 * long) / wide(text)), two = halves(), pair = two ? Math.min(w * 0.38, (20 * long) / two.n) : 0;
  let lines = pair > one * 1.12 ? two.p : [text], size = Math.max(lines.length > 1 ? pair : one, Math.min(w * (lines.length > 1 ? 0.33 : 0.4), 13)); face(size);
  lines = lines.map((t) => { if (wide(t) <= long * 1.01) return t; while (t.length > 1 && wide(`${t}…`) > long) t = t.slice(0, -1); return `${t.trim()}…`; });
  x.save(); x.translate(w / 2, (top + end) / 2); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((t, i) => { const y = (i - (lines.length - 1) / 2) * size * 1.06 + size * 0.04; if (style === 'tower' && shade) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(t, 0.6, y - 0.7); } x.fillStyle = css(ink); x.fillText(t, 0, y); }); x.restore();
}

//   rows: [{ m: Matrix4 at the left end of a shelf (x along it, z into the room, spines at z = 0), w, h, d }]
//   style: 'tower' | 'office' | 'ancient'
//   fixed: the books are given with the shelf they stand on (_row), as in a bookcase you fill yourself
export function createShelf({ rows: all, style, fixed = false }) {
  const eye = 1.4; let rows = all, kept = '[]', shown = null, pins = {}; rows.forEach((r, i) => { r.src = i; const e = r.m.elements; r.rank = Math.round(Math.abs(e[13] + r.h / 2 - eye) * 20) * 100 + (r.bay || 0); }); // fills from eye level, left to right
  const group = new THREE.Group(), canvas = document.createElement('canvas'), tex = new THREE.CanvasTexture(canvas); canvas.width = canvas.height = 4; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const skin = new THREE.MeshStandardMaterial({ map: tex, roughness: style === 'ancient' ? 0.92 : style === 'tower' ? 0.5 : 0.68, userData: { stuff: 'leather' } }), page = new THREE.MeshStandardMaterial({ roughness: 0.95, map: leaves() });
  const covers = new THREE.Mesh(new THREE.BufferGeometry(), skin), pages = new THREE.Mesh(new THREE.BufferGeometry(), page); for (const m of [covers, pages]) { m.castShadow = m.receiveShadow = true; m.visible = false; m.frustumCulled = false; group.add(m); }
  let books = [], key = '', known = null, hovered = null, left = 0;
  covers.userData.book = (hit) => books.find((b) => hit.faceIndex >= b.f0 && hit.faceIndex < b.f1)?.d.id;

  const build = () => {
    const big = books.length > 128, cw = 128, ch = big ? 512 : 1024, W = 4096, H = books.length <= 32 ? 1024 : books.length <= 64 ? 2048 : 4096, cols = W / cw;
    const A = { p: [], n: [], u: [] }, B = { p: [], n: [], u: [] }, v = new THREE.Vector3(), nm = new THREE.Vector3(), turn = new THREE.Matrix4();
    const put = (to, M, pts, ns, uvs) => { for (const i of [0, 1, 2, 0, 2, 3]) { v.set(...pts[i]).applyMatrix4(M); nm.set(...(ns[i] || ns[0])).transformDirection(M); to.p.push(v.x, v.y, v.z); to.n.push(nm.x, nm.y, nm.z); to.u.push(...uvs[i]); } };
    books.forEach((b, i) => {
      const { t, h } = b, d = b.row.d, M = b.row.m.clone().multiply(turn.makeRotationZ(b.lean).setPosition(b.x, 0, -((hash(b.d.id) >>> 3) % 10) * 0.0012));
      const u0 = ((i % cols) * cw) / W, v1 = 1 - (Math.floor(i / cols) * ch) / H, U = (k) => u0 + (k * cw) / W, Y = (k) => v1 - ((1 - k) * ch) / H, plain = [[U(0.05), Y(0.03)], [U(0.08), Y(0.03)], [U(0.08), Y(0.035)], [U(0.05), Y(0.035)]];
      const bulge = Math.min(0.012, t * 0.24), n = 6, at = (k) => [t * k, -bulge * (2 * k - 1) ** 2], nrm = (k) => { const a = (2 * k - 1) * 0.75; return [Math.sin(a), 0, Math.cos(a)]; };
      b.a0 = A.p.length; b.f0 = A.p.length / 9;
      // raised bands where they are drawn (tower), a line pressed in where a cloth cover bends
      const lift = Math.min(0.0032, t * 0.07), ys = style === 'tower' ? [0.91, 0.8, 0.2, 0.09].flatMap((y) => { const c = h * (1 - y); return [[c - 0.0052, 0], [c - 0.003, lift], [c + 0.003, lift], [c + 0.0052, 0]]; }) : [], levels = [[0, 0], ...ys, [h, 0]], up = (k, l) => { const [x, z] = at(k); return [x, z + l * (1 - (2 * k - 1) ** 6) - (style === 'tower' ? lift : 0)]; }, B0 = bulge + (style === 'tower' ? lift : 0);
      for (let q = 0; q < n; q++) { const k0 = q / n, k1 = (q + 1) / n;
        for (let j = 1; j < levels.length; j++) { const [y0, l0] = levels[j - 1], [y1, l1] = levels[j], lean = -(l1 - l0) / (y1 - y0), [xa, za] = up(k0, l0), [xb, zb] = up(k1, l0), [xc, zc] = up(k1, l1), [xd, zd] = up(k0, l1), N = (k) => { const [x, , z] = nrm(k); return [x, lean * z, z]; }, u = (k) => U(k * 0.97 + 0.015), v0 = Y(0.002 + (y0 / h) * 0.996), v1 = Y(0.002 + (y1 / h) * 0.996); put(A, M, [[xa, y0, za], [xb, y0, zb], [xc, y1, zc], [xd, y1, zd]], [N(k0), N(k1), N(k1), N(k0)], [[u(k0), v0], [u(k1), v0], [u(k1), v1], [u(k0), v1]]); }
        const [x0, z0] = up(k0, 0), [x1, z1] = up(k1, 0); put(A, M, [[x0, h, z0], [x1, h, z1], [x1, h, -B0 - 0.004], [x0, h, -B0 - 0.004]], [[0, 1, 0]], plain); }
      const c = 0.003; for (const s of [0, 1]) { const o = s ? t : 0, e = s ? t - c : c, nx = s ? 1 : -1, dip = s ? t - 0.0014 : 0.0014, line = [[o, -B0], [dip, -B0 - 0.005], [dip, -B0 - 0.008], [o, -B0 - 0.013], [o, -d]]; // the boards: outside, with the groove they open along, inside, top edge, bottom edge and front
        for (let q = 1; q < line.length; q++) { const [xa, za] = line[q - 1], [xb, zb] = line[q], w = Math.hypot(xb - xa, zb - za), N = [[nx * (za - zb) / w, 0, nx * (xb - xa) / w]]; put(A, M, s ? [[xa, 0, za], [xb, 0, zb], [xb, h, zb], [xa, h, za]] : [[xb, 0, zb], [xa, 0, za], [xa, h, za], [xb, h, zb]], N, plain); }
        put(A, M, s ? [[e, h - 0.02, -d], [e, h - 0.02, -B0], [e, h, -B0], [e, h, -d]] : [[e, h - 0.02, -B0], [e, h - 0.02, -d], [e, h, -d], [e, h, -B0]], [[-nx, 0, 0]], plain);
        const l = Math.min(o, e), g = Math.max(o, e); put(A, M, [[l, h, -B0], [g, h, -B0], [g, h, -d], [l, h, -d]], [[0, 1, 0]], plain); put(A, M, [[l, 0, -d], [g, 0, -d], [g, 0, -B0], [l, 0, -B0]], [[0, -1, 0]], plain); put(A, M, [[g, 0, -d], [l, 0, -d], [l, h, -d], [g, h, -d]], [[0, 0, -1]], plain); }
      b.a1 = A.p.length; b.f1 = A.p.length / 9; b.b0 = B.p.length; { const y = h - 0.0055, z0 = -B0 - 0.003, z1 = -d + 0.005, m = t / 0.03; put(B, M, [[c, y, z0], [t - c, y, z0], [t - c, y, z1], [c, y, z1]], [[0, 1, 0]], [[0, 0], [m, 0], [m, 1], [0, 1]]); put(B, M, [[t - c, 0.0055, z1], [c, 0.0055, z1], [c, y, z1], [t - c, y, z1]], [[0, 0, -1]], [[m, 0], [0, 0], [0, 1], [m, 1]]); } b.b1 = B.p.length;
      b.out = new THREE.Vector3(0, 0, 1).transformDirection(b.row.m);
    });
    for (const [mesh, X] of [[covers, A], [pages, B]]) { mesh.geometry.dispose(); const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', X.p, 3], ['normal', X.n, 3], ['uv', X.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); mesh.geometry = g; mesh.userData.rest = Float32Array.from(X.p); mesh.visible = books.length > 0; }
    books.forEach((b) => { if (b.pull) slide(b); });
    return { cw, ch, W, H, cols };
  };
  const slide = (b) => { for (const [m, i0, i1] of [[covers, b.a0, b.a1], [pages, b.b0, b.b1]]) { const p = m.geometry.attributes.position, rest = m.userData.rest; for (let i = i0; i < i1; i += 3) { p.array[i] = rest[i] + b.out.x * b.pull; p.array[i + 1] = rest[i + 1] + b.out.y * b.pull; p.array[i + 2] = rest[i + 2] + b.out.z * b.pull; } p.needsUpdate = true; } };

  const shelf = {
    group, target: covers, count: () => books.length, left: () => left, rows: all,
    // Leave room for other things: for each shelf, the parts [from, to] where no books go.
    leave(taken) {
      const now = JSON.stringify(taken); if (now === kept) return false; kept = now; key = '';
      rows = all.flatMap((r, i) => { let x = 0; const out = []; for (const [a, b] of [...(taken[i] || []), [r.w, r.w]].sort((p, q) => p[0] - q[0])) { const to = Math.min(a, r.w); if (to - x > 0.05) out.push({ ...r, m: r.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)), w: to - x, at: x }); x = Math.max(x, b); } return out; });
      if (shown) shelf.set(...shown); return true;
    },
    // books kept on a chosen shelf: { docId: shelf number }
    pin(next) { pins = next || {}; key = ''; if (shown) shelf.set(...shown); },
    // the shelves by name, top to bottom, one case after another → [{ i, name }]
    shelves() {
      const bays = [...new Set(all.map((r) => r.bay || 0))].sort((a, b) => a - b), list = all.map((r, i) => ({ i, bay: r.bay || 0, y: r.m.elements[13] })).sort((a, b) => a.bay - b.bay || b.y - a.y);
      return list.map((s) => { const n = list.filter((x) => x.bay === s.bay).indexOf(s) + 1; return { i: s.i, name: bays.length > 1 ? `Case ${bays.indexOf(s.bay) + 1}, shelf ${n}` : `Shelf ${n}` }; });
    },
    // how far along each shelf the books reach
    ends: () => all.map((r) => books.reduce((m, b) => (b.row === r ? Math.max(m, b.x + b.t) : m), 0)),
    set(given, d) {
      shown = [given, d]; const docs = fixed ? given : given.map((x) => (pins[x.id] !== undefined ? { ...x, _row: pins[x.id] } : x));
      const colours = style === 'ancient' ? [d.hides, d.wood, d.clay, d.weave, d.accent] : [d.fabric, d.accent, d.seats, d.wood, d.screens, '#3d4a35', '#5b2a2a', '#2c3d56'];
      const next = JSON.stringify([docs.map((x) => [x.id, x.title, x.color, x.title_color, x.kind, Math.round(thick(x) * 1000), x._row]), colours, d.metal, d.paper, d.ink, d.accent, d.weave, d.font_title, d.font_size, document.fonts?.check?.(`20px ${d.font_title}`)]);
      if (next === key) return; key = next;
      const was = new Map(books.map((b) => [b.d.id, b.pull])), { books: list, left: over } = (fixed ? arrangeRows : arrange)(docs, rows); left = over;
      books = list.map((b) => { const own = /^#[0-9a-f]{6}$/i.test(b.d.color || ''); const c = new THREE.Color(own ? b.d.color : colours[hash(b.d.id) % colours.length]); if (!own) c.lerp(new THREE.Color('#2a1d14'), style === 'ancient' ? 0.12 : 0.28).multiplyScalar(0.8 + ((hash(b.d.id) >>> 5) % 50) / 100); return { ...b, cover: c, pull: fixed ? 0 : was.get(b.d.id) ?? (known && !known.has(b.d.id) ? 0.3 : 0) }; }); // a new book slides in
      if (docs.length || known) known = new Set(docs.map((x) => x.id));
      const { cw, ch, W, H, cols } = build(); page.color.set(d.paper).multiplyScalar(0.85);
      if (!books.length) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; tex.dispose(); }
      const x = canvas.getContext('2d');
      books.forEach((b, i) => { const w = b.t * 1000, h = b.h * 1000; x.save(); x.beginPath(); x.rect((i % cols) * cw, Math.floor(i / cols) * ch, cw, ch); x.clip(); x.translate((i % cols) * cw, Math.floor(i / cols) * ch); x.scale(cw / w, ch / h); drawSpine(x, w, h, b, d, style); x.restore(); });
      tex.needsUpdate = true;
    },
    hover(id) { hovered = id || null; },
    update(dt, still) { for (const b of books) { const to = b.d.id === hovered ? 0.055 : 0; if (b.pull === to) continue; b.pull = still || Math.abs(to - b.pull) < 0.0008 ? to : b.pull + (to - b.pull) * Math.min(1, dt * 9); slide(b); } },
    dispose() { covers.geometry.dispose(); pages.geometry.dispose(); skin.dispose(); page.map.dispose(); page.dispose(); tex.dispose(); canvas.width = canvas.height = 1; },
  };
  return shelf;
}