import { screenVars } from '@/lib/room/screenTheme';

// What the things in a room become when they are opened, and what they are made of.

// What each part of the library opens as. (Documents: only one chosen from the shelf; the desk itself is for writing.)
const FORMS = { lore: 'books', languages: 'books', economy: 'books', careers: 'books', taxonomy: 'books', images: 'books', documents: 'document', timeline: 'scroll', map: 'maps', boards: 'board' };
export const formOf = (role, doc) => (role === 'documents' && !doc ? null : FORMS[role] || null);
// A spaceship's screens run the app itself, unless its owner asks for holograms.
export const insideOn = (design) => (design.inside ? design.inside === 'objects' : design.theme !== 'ship');

export const MADE_OF = [['leather', 'Leather and parchment'], ['cloth', 'Cloth and clean paper'], ['stone', 'Carved stone tablets'], ['light', 'Light: holograms']];
const USUAL = { ship: 'light', ancient: 'stone', office: 'cloth' };
export const materialOf = (design) => (MADE_OF.some(([k]) => k === design.inside_look) ? design.inside_look : USUAL[design.theme] || 'leather');

// ── colours ──
const hex = (c, or) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : or), parts = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const p = parts(a), q = parts(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const bright = (h) => { const [r, g, b] = parts(h).map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [bright(a), bright(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// a colour moved towards the ink until it can be read on that paper
export const readable = (colour, paper, ink, least = 4.5) => { for (let k = 0; k <= 1; k += 0.1) { const c = mix(colour, ink, k); if (contrast(c, paper) >= least) return c; } return contrast(ink, paper) >= least ? ink : bright(paper) > 0.18 ? '#1a1208' : '#fdf8ee'; };

const COVERS = ['accent', 'fabric', 'seats', 'wood', 'cloth', 'dome', 'leaf', 'columns', 'metal', 'shell', 'clay', 'trim', 'hull'];
// Everything a page needs to know about the room it is in.
//   → { material, paper, ink, main, accent, metal, covers: [colours], titles, words, size, vars (for the app's own pieces), dark }
export function skinOf(design) {
  const material = materialOf(design), light = material === 'light', stone = material === 'stone';
  const own = hex(design.paper, '#f3ead6'), sky = hex(design.sky1, '#0c2350'), pen = hex(design.ink, '#2f2216');
  const paper = light ? mix(sky, '#04070f', 0.62) : stone ? mix(hex(design.clay, hex(design.walls, '#a08d74')), '#cbb898', 0.55) : material === 'cloth' ? mix(own, '#fdfaf3', 0.55) : own;
  const ink = readable(light ? '#eaf7ff' : pen, paper, light ? '#ffffff' : '#120b05', 7), glow = hex(design.holo, hex(design.glow, hex(design.screens, '#5fdcff')));
  const main = readable(light ? glow : hex(design.screens, '#7a4a14'), paper, ink), accent = readable(hex(design.accent, '#8d3a2c'), paper, ink);
  const metal = hex(design.metal, light ? glow : '#c9a253'), covers = [];
  for (const k of COVERS) { let c = hex(design[k]); if (!c) continue; while (bright(c) > 0.16) c = mix(c, '#1a100a', 0.18); if (!covers.some((x) => parts(x).reduce((s, v, i) => s + Math.abs(v - parts(c)[i]), 0) < 36)) covers.push(c); }
  for (const c of ['#6b2a22', '#23405f', '#2f5238', '#5c4020', '#4b2a55']) if (covers.length < 6) covers.push(c);
  const { dark, ...vars } = screenVars({ glass: paper, text: ink, main, accent });
  return { material, paper, ink, main, accent, metal: light ? glow : metal, wood: light ? '#0a1424' : hex(design.wood, '#5a3a26'), covers, titles: design.font_title, words: design.font_text, size: Math.max(0.7, Math.min(1.6, Number(design.font_size) || 1)), vars, dark };
}
// The words on a cover of that colour.
export const onCover = (cover, metal) => readable(metal, cover, bright(cover) > 0.3 ? '#1a1208' : '#fff3d6', 3.2);
