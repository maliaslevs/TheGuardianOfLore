import { resolveWorldTheme } from '@/lib/applyWorldTheme';

// Which door each universe has, and what is seen through it. No drawing here.

/** Oldest first, each followed at once by the universes branched from it, so that a family stands together. */
export function familyOrder(universes) {
  const at = (u) => Date.parse(u.created_date || '') || 0, all = [...universes].sort((a, b) => at(a) - at(b) || String(a.id).localeCompare(String(b.id))), ids = new Set(all.map((u) => u.id)), kids = new Map(), out = [], seen = new Set();
  for (const u of all) { const p = u.parent_universe_id; if (p && p !== u.id && ids.has(p)) kids.set(p, [...(kids.get(p) || []), u]); }
  const walk = (first) => { const stack = [first]; while (stack.length) { const u = stack.pop(); if (seen.has(u.id)) continue; seen.add(u.id); out.push(u); stack.push(...[...(kids.get(u.id) || [])].reverse()); } };
  all.filter((u) => !u.parent_universe_id || u.parent_universe_id === u.id || !ids.has(u.parent_universe_id)).forEach(walk);
  all.forEach(walk); // (two that say they came from each other)
  return out;
}

/** How large the hall must be. around: doors in each ring · the one opposite where you come in is the way out, on the ground */
export function hallFor(n) {
  const around = n <= 9 ? 10 : n <= 55 ? 14 : 18, used = n <= around - 1 ? 1 : 1 + Math.ceil((n - around + 1) / around);
  return { around, used, storeys: Math.max(4, used) };
}

/** → [{ u, storey, k }]: k counts doors round the ring, 0 straight ahead as you come in, to the right first */
export function placeAll(universes) {
  const list = familyOrder(universes), { around, used, storeys } = hallFor(list.length), out = []; let i = 0;
  for (let s = 0; s < used; s++) { const room = s ? around : around - 1, some = list.slice(i, i + room), from = -Math.floor((some.length - 1) / 2); some.forEach((u, j) => out.push({ u, storey: s, k: (from + j + around) % around })); i += some.length; }
  return { around, used, storeys, places: out, exit: around / 2 };
}

const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const OTHERS = ['blossom', 'arctic', 'ocean', 'forest', 'sunset', 'clean', 'atlas', 'grimoire', 'monochrome', 'cyberpunk', 'cosmic'];
const byHue = (hex) => { const n = parseInt(String(hex || '').replace('#', '').slice(0, 6), 16); if (!Number.isFinite(n)) return 'cosmic'; const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (d < 0.12) return 'monochrome'; const h = ((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360; return h < 38 ? 'sunset' : h < 68 ? 'atlas' : h < 160 ? 'forest' : h < 225 ? 'ocean' : h < 290 ? 'cosmic' : h < 345 ? 'blossom' : 'grimoire'; };
/** Which place each universe looks out on: its theme's. Cosmic is what every universe begins with, so only the first of those has the galaxy, and the others each a place of their own that stays the same. */
export function viewsOf(universes) {
  const out = new Map(); let galaxy = false;
  for (const u of familyOrder(universes)) { const t = resolveWorldTheme(null, u); let place = t.name === 'custom' ? byHue(t.colors?.primary) : t.name; if (t.name === 'cosmic') { if (galaxy) place = OTHERS[hash(u.id) % OTHERS.length]; galaxy = true; } out.set(u.id, { place, seed: (hash(u.id) % 9973) + 1, accent: t.accent || '' }); }
  return out;
}
