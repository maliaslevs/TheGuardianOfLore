import * as THREE from 'three';
import { GLASS_DARK, GLASS_TINT } from '@/lib/grain/glass';

// What a building on the map has besides its walls and roof that can be given a colour of its own. All of it lies in
// one shape, so while a building is made its pens are handed `as(part, colour)`, and note which corners are of that part.
export const PARTS = [['wood', 'Woodwork'], ['trim', 'Trim'], ['stone', 'Stonework'], ['glass', 'Windows'], ['sail', 'Sails']];
export const PART_KEYS = PARTS.map(([k]) => k), HUE_KEYS = ['wall', 'roof', ...PART_KEYS]; // (as they are called in a building's look)
const named = new Map();
//   counts: how much it has to say in what the usual colour of that part is
export const as = (part, c, counts = 1) => { const key = `${part}|${c}`; let q = named.get(key); if (!q) named.set(key, (q = { part, c, counts })); return q; };
export const bare = (col) => col?.c ?? col; // only the colour

// The boats moored at a dock have colours of their own, apart from the dock's. Each goes by its kind, and by which of that kind it is ("rowboat",
// "rowboat2"), so that it keeps them when a ready-made dock becomes a floorplan. In a look: boats: { rowboat: { wood, sail … } }; among the parts
// of one shape: "rowboat.wood". The boats a town has in its drawing are all one: "boat".
export const boatName = (kind, seen) => { const n = (seen[kind] = (seen[kind] || 0) + 1); return n > 1 ? `${kind}${n}` : kind; };
export const TOWN_BOATS = 'boat';
export function parseBoats(v) {
  let r = v; if (typeof v === 'string') { try { r = JSON.parse(v || '{}'); } catch { r = null; } } if (!r || typeof r !== 'object' || Array.isArray(r)) return undefined;
  const l = Object.entries(r).filter(([k]) => /^[a-z][a-z_]*\d{0,3}$/.test(k)).slice(0, 60).map(([k, h]) => [k, Object.fromEntries(PART_KEYS.filter((p) => /^#[0-9a-f]{6}$/i.test(h?.[p] || '')).map((p) => [p, h[p]]))]).filter(([, h]) => Object.keys(h).length); return l.length ? Object.fromEntries(l) : undefined;
}
// The insides of boats that can be gone aboard (see lib/boats.js): { boat: the id of a floorplan }
export function parseAboard(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const l = Object.entries(v).filter(([k, id]) => /^[\w-]{1,48}$/.test(k) && typeof id === 'string' && /^[\w:-]{1,64}$/.test(id)).slice(0, 80); return l.length ? Object.fromEntries(l) : undefined;
}
export const joinBoats = (under, over) => parseBoats(Object.fromEntries([...new Set([...Object.keys(under || {}), ...Object.keys(over || {})])].map((k) => [k, { ...under?.[k], ...over?.[k] }])));
// { "rowboat.wood": colour, … } → { rowboat: { wood: colour }, … }
export const boatsAmong = (parts) => { const out = {}; for (const [k, c] of Object.entries(parts || {})) { const [boat, part] = k.split('.'); if (part) (out[boat] ||= {})[part] = c; } return out; };

// → { note(shape, as(…), its corners, the first of them), hint(shape, as(…), how much of it) of what is only there from close by, of(shape): { part: { runs: [from, to, …], hues: { colour: how much of it there is } } } }
export function createMarks() {
  const all = {};
  return {
    note(to, { part, c, counts }, p, first) {
      const q = ((all[to] ||= {})[part] ||= { runs: [], hues: new Map() }), end = p.length / 3; if (end <= first) return; let area = 0;
      if (q.runs.at(-1) === first) q.runs[q.runs.length - 1] = end; else q.runs.push(first, end);
      for (let i = first * 3; i < end * 3; i += 9) { const a = p[i + 3] - p[i], b = p[i + 4] - p[i + 1], d = p[i + 5] - p[i + 2], e = p[i + 6] - p[i], f = p[i + 7] - p[i + 1], g = p[i + 8] - p[i + 2]; area += Math.hypot(b * g - d * f, d * e - a * g, a * f - b * e); }
      q.hues.set(c, (q.hues.get(c) || 0) + area * counts);
    },
    hint(to, { part, c }, n) { const q = ((all[to] ||= {})[part] ||= { runs: [], hues: new Map() }); q.hues.set(c, (q.hues.get(c) || 0) + n); },
    of: (to) => all[to],
  };
}

const C = new THREE.Color(), kept = new WeakMap(), light = (r, g, b) => r * 0.3 + g * 0.6 + b * 0.1;
// the colour the material of a building's glass lays over all of it (see `mats` in buildings.js)
export const glassOver = (type, sea = false) => ({ glass: sea ? '#ffffff' : type === 'ship' ? '#efe6d2' : type === 'starship' ? '#5fa3c4' : GLASS_DARK, clear: GLASS_TINT });
// The parts there are in a building's shapes, each with the colour most of it has: { wood: '#6b4c32', … }
//   over: from glassOver
export function partsIn(geo, over = {}) {
  let out = kept.get(geo); if (out) return out; const all = {};
  for (const [k, g] of Object.entries(geo)) for (const [part, { hues }] of Object.entries(g.userData.parts || {})) for (const [c, n] of hues) { const m = (all[part] ||= new Map()), hue = (typeof c === 'number' ? C.setRGB(c, c, c) : C.set(c)) && over[k] ? `#${C.multiply(new THREE.Color(over[k])).getHexString()}` : `#${C.getHexString()}`; m.set(hue, (m.get(hue) || 0) + n * (k === 'clear' ? 0.01 : 1)); } // (panes are what one thinks of first, not a glass roof)
  out = Object.fromEntries([...PART_KEYS.filter((k) => all[k]), ...Object.keys(all).filter((k) => k.includes('.'))].map((k) => [k, [...all[k]].sort((a, b) => b[1] - a[1])[0][0]])); kept.set(geo, out); return out;
}
// only these, of anything that holds colours
export const partHues = (r) => { const boats = parseBoats(r?.boats); return { ...Object.fromEntries(PART_KEYS.filter((k) => r?.[k]).map((k) => [k, r[k]])), ...(boats ? { boats } : {}) }; };
// …each by the name it has among the parts of a shape
export const partsNamed = (r) => { const { boats = {}, ...rest } = partHues(r); return { ...rest, ...Object.fromEntries(Object.entries(boats).flatMap(([b, h]) => Object.entries(h).map(([k, c]) => [`${b}.${k}`, c]))) }; };
// what somebody chose: in a building's look, or for all of a ready-made one → null when nothing
export const chosenParts = (look, hues) => { const l = { ...partsNamed(hues), ...partsNamed(look) }; return Object.keys(l).length ? l : null; };

// The colours of one of its shapes with those parts in the ones chosen, light and dark as they were. → an attribute: its own where nothing was chosen
//   usual: from partsIn · over: a colour its material lays over all of it · dim: how bright glass is beside a wall of that colour
//   told: the panes of a town's houses are known to the shaders by their colour; in another they are told by one that no light has (see TOLD)
export const PANE = '#4c5560', PANE_MARK = 4;
const made = new WeakMap(), MOST = 6, P = new THREE.Color(PANE);
export function recoloured(g, chosen, usual, { over = null, dim = 1, told = false } = {}) {
  const { parts } = g.userData, was = g.attributes.color, mine = parts && chosen ? Object.keys(parts).filter((k) => chosen[k]) : []; if (!mine.length) return was;
  const key = `${mine.map((k) => `${k}${chosen[k]}${usual[k]}`).join()}|${over || ''}|${dim}|${told}`; let l = made.get(g); if (!l) made.set(g, (l = new Map())); let out = l.get(key); if (out) { l.delete(key); l.set(key, out); return out; }
  const a = was.array.slice(), [x, y, z] = over ? C.set(over).toArray() : [1, 1, 1];
  for (const k of mine) {
    C.set(usual[k] || chosen[k]); const base = Math.max(0.004, light(C.r, C.g, C.b)), pane = k === 'glass' || k.endsWith('.glass'); C.set(chosen[k]); if (pane) C.multiplyScalar(dim); const { r, g: gr, b } = C, { runs } = parts[k];
    for (let q = 0; q < runs.length; q += 2) for (let i = runs[q] * 3; i < runs[q + 1] * 3; i += 3) { const t = pane ? 1 : Math.max(0.4, Math.min(1.6, light(a[i], a[i + 1], a[i + 2]) / base)), m = pane && told && Math.abs(a[i] - P.r) + Math.abs(a[i + 1] - P.g) + Math.abs(a[i + 2] - P.b) < 0.003 ? PANE_MARK : 0; a[i] = Math.min(1, r * t) / x + m; a[i + 1] = Math.min(1, gr * t) / y + m; a[i + 2] = Math.min(1, b * t) / z + m; }
  }
  out = new THREE.BufferAttribute(a, 3); l.set(key, out); while (l.size > MOST) l.delete(l.keys().next().value); return out;
}
// for a shader that asks whether it is at a pane (`vToldPane`), before anything else goes by its colour. s: the shader
export const TOLD = (s) => { if (s.vertexShader.includes('vToldPane')) return; const say = '#include <common>\nvarying float vToldPane;'; s.vertexShader = s.vertexShader.replace('#include <common>', say).replace('#include <color_vertex>', `#include <color_vertex>\nvToldPane = 0.;\n#ifdef USE_COLOR\nvToldPane = step( ${PANE_MARK - 0.5}, vColor.r ); vColor.rgb -= ${PANE_MARK}. * vToldPane;\n#endif`); s.fragmentShader = s.fragmentShader.replace('#include <common>', say); };
