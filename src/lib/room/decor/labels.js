import * as THREE from 'three';
import { boxUv } from '../builder';
import { finishOf, patternOf } from '../finishes';

// A label for a wall, made of any material: its shape, its words, and how they are written.
//   it: { mt: material, sh: shape, w, ht: size in metres, c: colour, t: words, ft: font, ls: lettering, d: its colour, nb: 1 without a border }
//   [key, name, pattern, colour or one of the room's, { rough, metal, thick, clear, glow }]
export const MATERIALS = [
  ['wood', 'Wood', 'grain', 'wood', { rough: 0.5 }], ['boards', 'Old boards', 'boards', '#9a835f', {}], ['ebony', 'Ebony', 'grain', '#3a2b22', { rough: 0.35 }], ['bark', 'Bark', 'bark', '#7a5c40', {}],
  ['brass', 'Brass', null, '#c9a04a', { rough: 0.28, metal: 0.92 }], ['gold', 'Gold', null, '#e6b740', { rough: 0.22, metal: 0.95 }], ['silver', 'Silver', null, '#d5d9de', { rough: 0.22, metal: 0.95 }], ['copper', 'Copper', null, '#c4713f', { rough: 0.3, metal: 0.92 }], ['verdigris', 'Green copper', 'rock', '#6fa595', { rough: 0.7, metal: 0.3 }], ['iron', 'Iron', 'rock', '#5b5e64', { rough: 0.55, metal: 0.75 }], ['rust', 'Rusty iron', 'rock', '#9a5a34', { rough: 0.85, metal: 0.35 }], ['plating', 'Ship plating', 'plating', '#c9d1d8', { rough: 0.4, metal: 0.5 }],
  ['stone', 'Stone', 'rock', '#a9a298', {}], ['slate', 'Slate', 'rock', '#4c535b', { rough: 0.7 }], ['sandstone', 'Sandstone', 'rock', '#d2b184', {}], ['marble', 'Marble', 'marble', '#efece6', { rough: 0.2 }], ['blackmarble', 'Black marble', 'marble', '#3a3a40', { rough: 0.18 }], ['brick', 'Brick', 'bricks', '#b5614a', {}], ['clay', 'Terracotta', 'plaster', '#bd6f49', { rough: 0.8 }], ['tiles', 'Tiles', 'tiles', '#dfe6e6', { rough: 0.2 }], ['moss', 'Mossy stone', 'paving', '#8f9a70', {}],
  ['paper', 'Paper', null, 'paper', { rough: 0.95, thick: 0.004 }], ['parchment', 'Parchment', 'plaster', '#e2cd9c', { rough: 0.95, thick: 0.005 }], ['leather', 'Leather', 'plaster', '#7d4c2c', { rough: 0.6, thick: 0.012 }], ['cloth', 'Cloth', 'cloth', 'fabric', { thick: 0.008 }], ['velvet', 'Velvet', 'shag', '#7a1f38', { thick: 0.01 }], ['brocade', 'Brocade', 'brocade', '#b08a45', { thick: 0.008 }], ['fur', 'Fur', 'fur', '#8a6a4c', { thick: 0.02 }], ['wicker', 'Wicker', 'wicker', '#c2a06a', {}], ['straw', 'Straw', 'straw', '#d9bd72', {}], ['bone', 'Bone', 'plaster', '#e6dcc4', { rough: 0.5 }],
  ['glass', 'Glass', null, '#cfe6ec', { rough: 0.05, clear: 0.28, thick: 0.012 }], ['stained', 'Coloured glass', null, '#4a76d6', { rough: 0.05, clear: 0.6, thick: 0.012 }], ['ice', 'Ice', 'marble', '#cdeaf7', { rough: 0.08, clear: 0.75 }], ['crystal', 'Crystal', null, '#a77be0', { rough: 0.05, metal: 0.1, glow: 0.35 }], ['mirror', 'Mirror', null, '#e6edf0', { rough: 0.03, metal: 1 }], ['screen', 'Lit panel', null, 'glow', { rough: 0.4, glow: 0.8, thick: 0.015 }],
];
export const SHAPES = [['plate', 'Rectangle'], ['round', 'Rounded'], ['oval', 'Oval'], ['plaque', 'Plaque with cut corners'], ['banner', 'Ribbon'], ['arrow', 'Arrow to the right'], ['arrowl', 'Arrow to the left']];
export const LETTERING = [['paint', 'Painted'], ['carved', 'Carved'], ['metal', 'Metal letters'], ['glow', 'Glowing']];
export const SIZE = [0.8, 0.26];
const BY = new Map(MATERIALS.map((m) => [m[0], m])), materialOf = (it) => BY.get(it.mt) || BY.get('wood');
export const labelColour = (it, tones) => { const c = materialOf(it)[3]; return c[0] === '#' ? c : tones[c] || '#b8aa98'; };
const luma = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
export const letterColour = (it, tones) => ({ metal: tones.gold, glow: tones.glow, carved: '#1c1610' }[it.ls] || (luma(it.c || labelColour(it, tones)) < 0.25 ? tones.paper : tones.ink));

// its outline, about its middle; less: how much smaller all round
function outline(sh, W, H, less = 0) {
  const w = W / 2 - less, h = H / 2 - less, arc = (cx, cy, rx, ry, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }), Q = Math.PI / 2;
  if (sh === 'oval') return arc(0, 0, w, h, 0, Q * 4, 56).slice(0, -1); const r = Math.min(w, h) * 0.45;
  if (sh === 'round') return [...arc(w - r, h - r, r, r, 0, Q), ...arc(-w + r, h - r, r, r, Q, Q * 2), ...arc(-w + r, -h + r, r, r, Q * 2, Q * 3), ...arc(w - r, -h + r, r, r, Q * 3, Q * 4)];
  if (sh === 'plaque') return [...arc(w, h, r, r, Q * 3, Q * 2), ...arc(-w, h, r, r, Q * 4, Q * 3), ...arc(-w, -h, r, r, Q, 0), ...arc(w, -h, r, r, Q * 2, Q)];
  const p = Math.min(w * 0.5, h); if (sh === 'banner') return [[-w, -h], [w, -h], [w - p * 0.7, 0], [w, h], [-w, h], [-w + p * 0.7, 0]]; if (sh === 'arrow') return [[-w, -h], [w - p, -h], [w, 0], [w - p, h], [-w, h]]; if (sh === 'arrowl') return [[w, h], [-w + p, h], [-w, 0], [-w + p, -h], [w, -h]];
  return [[-w, -h], [w, -h], [w, h], [-w, h]];
}

// Words over as many lines as fit best, as large as they go. → the size used
export function fitWords(x, text, wide, high, font, { most = 150, weight = 400, step = 4 } = {}) {
  let fs = most + step, lines; const rows = (l) => { const out = []; let line = ''; for (const word of l.split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (!line || x.measureText(t).width <= wide) line = t; else { out.push(line); line = word; } } return [...out, line]; };
  do { fs -= step; x.font = `${weight} ${fs}px ${font}`; lines = text.split('\n').flatMap(rows); } while (fs > 22 && (lines.length * fs * 1.2 > high || lines.some((l) => x.measureText(l).width > wide))); return { fs, lines };
}

// → { group, box } · own: remembers what to throw away later
export function buildLabel(it, { tones, own, font }) {
  const [, , pattern, , o] = materialOf(it), W = it.w || SIZE[0], H = it.ht || SIZE[1], thick = o.thick || 0.026, bevel = Math.min(0.004, thick * 0.3), g = new THREE.Group(), pts = outline(it.sh, W, H), hex = it.c || labelColour(it, tones);
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), geo = own(new THREE.ExtrudeGeometry(s, { depth: thick - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 })); geo.translate(0, 0, bevel);
  const map = pattern ? patternOf(pattern) : null, deep = map ? finishOf(pattern)[3] || 0 : 0; if (map) boxUv(geo, finishOf(pattern)[2] * 0.6); const colour = new THREE.Color(hex);
  const m = own(new THREE.MeshStandardMaterial({ color: colour, map, bumpMap: deep ? map : null, bumpScale: deep || 1, roughness: o.rough ?? 0.9, metalness: o.metal || 0, ...(o.clear ? { transparent: true, opacity: o.clear, depthWrite: false } : {}), ...(o.glow ? { emissive: colour, emissiveIntensity: o.glow } : {}) }));
  const plate = new THREE.Mesh(geo, m); plate.name = 'main'; plate.castShadow = plate.receiveShadow = !o.clear; g.add(plate);

  const k = Math.min(1400 / W, 900 / H, 1100), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.max(32, Math.round(W * k)); c.height = Math.max(32, Math.round(H * k));
  const text = (it.t || 'Your words').trim(), ls = it.ls || 'paint', ink = it.d || letterColour(it, tones), white = ls === 'metal' || ls === 'glow', side = { arrow: 0.74, arrowl: 0.74, banner: 0.74, oval: 0.72, plaque: 0.78 }[it.sh] || 0.86, off = { arrow: -0.05, arrowl: 0.05 }[it.sh] || 0;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const { fs, lines } = fitWords(x, text, c.width * side, c.height * 0.72, font, { most: Math.min(400, Math.round(c.height * 0.62)) });
  const put = (style, dx, dy, a = 1) => { x.save(); x.translate(dx, dy); x.globalAlpha = a; x.fillStyle = x.strokeStyle = style; lines.forEach((l, i) => x.fillText(l, c.width * (0.5 + off), c.height * 0.515 + (i - (lines.length - 1) / 2) * fs * 1.2)); if (!it.nb) { x.globalAlpha = a * 0.75; x.lineWidth = Math.max(2, 0.004 * k); x.beginPath(); outline(it.sh, W, H, Math.min(W, H) * 0.07).forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](c.width / 2 + p * k, c.height / 2 - q * k)); x.closePath(); x.stroke(); } x.restore(); };
  if (ls === 'carved') { const e = Math.max(1.5, fs * 0.022); put('#ffffff', e, e, 0.4); put('#000000', -e * 0.6, -e * 0.6, 0.45); put(ink, 0, 0, 0.82); } else put(white ? '#ffffff' : ink, 0, 0);
  const tex = own(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = own(ls === 'glow' ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(ink).multiplyScalar(1.6) }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, color: white ? ink : '#ffffff', roughness: ls === 'metal' ? 0.25 : 0.75, metalness: ls === 'metal' ? 0.9 : 0 })); Object.assign(face, { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const front = new THREE.Mesh(own(new THREE.PlaneGeometry(W, H)), face); front.name = 'letters'; front.position.z = thick + 0.0008; front.receiveShadow = true; front.renderOrder = 2; g.add(front);
  return { group: g, box: new THREE.Box3(new THREE.Vector3(-W / 2, -H / 2, 0), new THREE.Vector3(W / 2, H / 2, thick + 0.002)) };
}
