import { base44 } from '@/api/base44Client';
import { goodCave } from './caveList';
import { addCliff, goodCliff } from './cliffs';
import { MOST_LAKES, moveLake, packLake, unpackLake } from './lakes';
import { moveFine, noFine, readFine, writeFine } from './fineLand';
import { TREES } from './trees';

// The trees someone has planted on a map. Woods are painted: every spot of the
// map (one map unit) says which wood grows there, and the trees themselves are
// laid out when they are drawn, so a wood is as thick from close by as from far
// away. Trees placed one by one are kept one by one.
//
//   cover   what grows on each spot: 0 whatever nature puts there, 1 nothing, 2… groves[n]
//   groves  { mix: [look…], thick 0–1, size, vary, rows?, grown? }   look: [kind, trunk colour, leaf colour] · rows: a field, planted in rows which run this way (in degrees) · grown: how far it has grown, 0 (ploughed) to 1 (ripe, if not said)
//   single  [{ x, y (map units), look, size, vary, turn }]
//   wild    { natural kind: look } — how trees that grow by themselves are shown
//
// Saved in the map's canvas_data as `trees`: the cover as a small picture, the
// single trees 8 bytes each. When that would make the record too big, it goes in a file.
export const BARE = 1, MOST_SINGLE = 3000, MOST_GROVES = 250;
const FULL = 18500, STEPS = 0xfffff, SIZE = 40;
const upload = async (text) => (await base44.integrations.Core.UploadPublicFile({ file: new File([text], `trees_${Date.now().toString(36)}.json`, { type: 'application/json' }) })).file_url;
const goodLook = (l) => Array.isArray(l) && TREES[l[0]] && [l[1], l[2]].every((c) => /^#[0-9a-f]{6}$/i.test(c));

export const noTrees = (w, h) => ({ w, h, cover: null, groves: [], single: [], wild: {}, knolls: [], cliffs: [], caves: [], lakes: [], fine: noFine(), file: {} }); // fine: what was shaped finer than the land's grid (see fineLand), always with a link of its own beside the trees' // lakes: those above the sea (see lakes) // caves: what was dug into the rock (see caves) // cliffs: the lines of sheer cliffs (see cliffs) // knolls: little hills too small for the land's grid, [x, y, radius, height] // file: the one last sent, so the same trees aren’t sent twice
export const hasTrees = (t) => !!t && (t.single.length > 0 || Object.keys(t.wild).length > 0 || !!t.cover?.some((v) => v));

// Places are kept to about a metre, so that a tree looks the same once saved and loaded.
export const settleTree = (t, w, h) => ({ ...t, x: (Math.round((Math.max(0, Math.min(w, t.x)) / w) * STEPS) / STEPS) * w, y: (Math.round((Math.max(0, Math.min(h, t.y)) / h) * STEPS) / STEPS) * h, size: Math.max(1, Math.min(255, Math.round(t.size * SIZE))) / SIZE, turn: (Math.floor((((t.turn / (Math.PI * 2)) % 1) + 1) * 256) % 256) * (Math.PI / 128) });

const packed = (t) => {
  const looks = [], at = new Map(), b = new Uint8Array(t.single.length * 8);
  t.single.forEach((s, i) => {
    const l = [...s.look, s.vary], key = l.join('|'); if (!at.has(key)) { at.set(key, looks.length); looks.push(l); }
    const x = Math.round((s.x / t.w) * STEPS), y = Math.round((s.y / t.h) * STEPS); b.set([x >> 12, (x >> 4) & 255, ((x & 15) << 4) | (y >> 16), (y >> 8) & 255, y & 255, at.get(key), Math.round(s.size * SIZE), Math.round((s.turn * 128) / Math.PI) & 255], i * 8);
  });
  let text = ''; for (let i = 0; i < b.length; i += 4096) text += String.fromCharCode(...b.subarray(i, i + 4096)); return { looks, single: btoa(text) };
};
const unpacked = (data, looks, w, h) => { const s = atob(data), out = [], b = (i) => s.charCodeAt(i); for (let i = 0; i + 7 < s.length; i += 8) { const l = looks[b(i + 5)]; if (!goodLook(l)) continue; out.push({ x: (((b(i) << 12) | (b(i + 1) << 4) | (b(i + 2) >> 4)) / STEPS) * w, y: ((((b(i + 2) & 15) << 16) | (b(i + 3) << 8) | b(i + 4)) / STEPS) * h, look: l.slice(0, 3), vary: l[3] ?? 0.5, size: b(i + 6) / SIZE, turn: b(i + 7) * (Math.PI / 128) }); } return out; };

const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; return [c, x]; };
const picture = (t) => { // only the part of the map that has something
  let x0 = t.w, y0 = t.h, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < t.h; y++) for (let x = 0; x < t.w; x++, i++) if (t.cover[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, [c, x] = sheet(w, h), img = new ImageData(w, h), used = new Set(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = t.cover[(y0 + j) * t.w + x0 + i], o = (j * w + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255; used.add(v); }
  x.putImageData(img, 0, 0); return { cover: c.toDataURL('image/png'), at: [x0, y0], used };
};

// `saved` as it was stored → the trees of a map w × h units big
export async function readTrees(saved, w, h) {
  const t = noTrees(w, h); if (!saved) return t; const fine = readFine(saved.fine);
  try {
    const s = saved.url ? await (await fetch(saved.url)).json() : saved; if (saved.url) Object.assign(t.file, { text: JSON.stringify(s), url: saved.url });
    if (s.cover) {
      const img = await createImageBitmap(await (await fetch(s.cover)).blob(), { colorSpaceConversion: 'none' }), [, x] = sheet(img.width, img.height); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, img.width, img.height).data, [ax, ay] = s.at || [0, 0];
      for (const [n, g] of Object.entries(s.groves || {})) { const mix = (g.mix || []).filter(goodLook); if (mix.length) t.groves[n] = { mix, thick: g.thick ?? 0.7, size: g.size ?? 1, vary: g.vary ?? 0.5, ...(Number.isFinite(g.rows) && { rows: g.rows }), ...(g.grown < 1 && { grown: Math.max(0, g.grown) }) }; }
      t.cover = new Uint8Array(w * h); for (let j = 0; j < img.height && ay + j < h; j++) for (let i = 0; i < img.width && ax + i < w; i++) { const v = d[(j * img.width + i) * 4]; t.cover[(ay + j) * w + ax + i] = v === BARE || t.groves[v] ? v : 0; }
    }
    if (s.single) t.single = unpacked(s.single, s.looks || [], w, h);
    t.wild = Object.fromEntries(Object.entries(s.wild || {}).filter(([, l]) => goodLook(l)));
    if (Array.isArray(s.lakes)) t.lakes = s.lakes.map(unpackLake).filter(Boolean).slice(0, MOST_LAKES);
    if (Array.isArray(s.caves)) t.caves = s.caves.filter(goodCave);
    if (Array.isArray(s.cliffs)) t.cliffs = s.cliffs.filter(goodCliff);
    if (Array.isArray(s.knolls)) t.knolls = s.knolls.filter((q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite));
  } catch (err) { console.error('trees not loaded', err); t.failed = saved; } // kept as they are: never saved over
  t.fine = await fine; return t;
}

// The trees → what to store with the map (null: none). `rest`: how long the rest of the record is.
export async function writeTrees(t, rest = 0) {
  const fine = await writeFine(t.fine), and = (v) => (fine ? { ...v, fine } : v); if (t.failed) return and(t.failed); const pic = t.cover && picture(t), out = { v: 1 };
  if (pic) { out.cover = pic.cover; out.at = pic.at; out.groves = Object.fromEntries(t.groves.map((g, n) => [n, g]).filter(([n, g]) => g && pic.used.has(n))); }
  if (t.single.length) Object.assign(out, packed(t)); if (Object.keys(t.wild).length) out.wild = t.wild;
  const knolls = (t.knolls || []).filter((q) => Math.abs(q[3]) > 1e-6); if (knolls.length) out.knolls = knolls.map((q) => q.map((v) => Math.round(v * 1e5) / 1e5));
  if (t.cliffs?.length) out.cliffs = t.cliffs.map((l) => l.map((v) => Math.round(v * 1e4) / 1e4));
  if (t.caves?.length) out.caves = t.caves.map((q) => q.map((v) => Number(v.toPrecision(9))));
  if (t.lakes?.length) out.lakes = t.lakes.map(packLake);
  if (Object.keys(out).length === 1) return fine ? { fine } : null; const text = JSON.stringify(out); if (rest + text.length + JSON.stringify(fine || '').length < FULL) return and(out);
  if (t.file.text !== text) Object.assign(t.file, { url: await upload(text), text }); return and({ url: t.file.url });
}

// The flat map gained sea around its edge, so all that is on it moved: moves [{ s, sy, ox, oy }…]
//   or { gone: 1 for each spot (map units) that was painted anew } — the trees planted there make way for what grows on that biome
// cliffs: those carved on the flat map since (where they are now)
export async function moveTrees(saved, moves, w, h, rest = 0, cliffs = null, cliffNear = 1) { // cliffNear: older ones within this of a new one give way to it
  const t = await readTrees(saved, w, h); if (t.failed || t.fine.failed) throw new Error('The trees could not be moved with the land');
  for (const { gone, s, sy, ox, oy } of moves) {
    if (gone) { t.cover?.forEach((v, i) => { if (v && gone[i]) t.cover[i] = 0; }); t.single = t.single.filter((q) => !gone[Math.min(h - 1, Math.floor(q.y)) * w + Math.min(w - 1, Math.floor(q.x))]); continue; }
    if (t.cover) { const next = new Uint8Array(w * h); for (let y = Math.max(0, Math.ceil(oy)); y < Math.min(h, oy + h * sy); y++) for (let x = Math.max(0, Math.ceil(ox)); x < Math.min(w, ox + w * s); x++) next[y * w + x] = t.cover[Math.min(h - 1, Math.floor((y - oy) / sy)) * w + Math.min(w - 1, Math.floor((x - ox) / s))]; t.cover = next; }
    t.single = t.single.map((q) => settleTree({ ...q, x: q.x * s + ox, y: q.y * sy + oy }, w, h));
    t.cliffs = t.cliffs.map((l) => l.map((v, i) => (i % 2 ? v * sy + oy : v * s + ox)));
    t.caves = t.caves.map(([x, y, r, h, v]) => [x * s + ox, y * sy + oy, r * s, h, v]);
    t.lakes = t.lakes.map((l) => moveLake(l, s, sy, ox, oy));
    moveFine(t.fine, s, sy, ox, oy);
    t.knolls = t.knolls.map(([x, y, r, k]) => [x * s + ox, y * sy + oy, r * s, k]);
  }
  if (cliffs?.length) t.cliffs = cliffs.reduce((all, l) => addCliff(all, l, cliffNear), t.cliffs);
  return writeTrees(t, rest);
}