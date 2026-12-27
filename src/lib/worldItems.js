// Columns, monuments and dwellings from many peoples and times, as they are listed and drawn on a plan.
// Their shapes are in room/decor/worldPieces.js, which rooms and the 3D map both use.
//   high: how tall one is in the open (a column goes up to the ceiling indoors) · main and parts: what it is made of
export const WORLD_HUES = { limestone: '#d9d0bc', sandstone: '#c8a272', granite: '#9a958b', redstone: '#b0694c', lacquer: '#a8322a', timber: '#6b4629', carved: '#8a5a34', thatch: '#b89c5e', felt: '#e8e1d0', hidecover: '#d3bd95', rooftile: '#4d5a54', gilt: '#cda03e', painted: '#2f6f86', earth: '#b98a5f', band: '#8c3b2e' };
export const WORLD_LABELS = { limestone: 'Limestone', sandstone: 'Sandstone', granite: 'Granite', redstone: 'Red stone', lacquer: 'Lacquer', timber: 'Timber', carved: 'Carved wood', thatch: 'Thatch', felt: 'Felt', hidecover: 'Hide cover', rooftile: 'Roof tiles', gilt: 'Gilding', painted: 'Painted parts', earth: 'Earthen wall', band: 'Woven bands' };
const COLS = 'Columns of the world', MONS = 'Monuments of the world', DWELL = 'Dwellings of the world', TAU = Math.PI * 2;
export const WORLD_GROUPS = [COLS, MONS, DWELL];
// [key, label, group, w, h (squares), high (metres), main, parts, how it is drawn]
const LIST = [
  ['col_doric', 'Doric column (Greece)', COLS, 0.6, 0.6, 4, 'limestone', [], 'fluted'],
  ['col_ionic', 'Ionic column (Greece)', COLS, 0.55, 0.55, 4, 'limestone', [], 'fluted'],
  ['col_corinth', 'Corinthian column (Rome)', COLS, 0.55, 0.55, 4.2, 'limestone', [], 'fluted'],
  ['col_papyrus', 'Papyrus column (Egypt)', COLS, 0.7, 0.7, 4.4, 'sandstone', ['painted', 'band'], 'lobed'],
  ['col_persian', 'Bull-headed column (Persia)', COLS, 0.65, 0.65, 4.8, 'limestone', [], 'bull'],
  ['col_minoan', 'Tapering red column (Minoan Crete)', COLS, 0.5, 0.5, 3.2, 'lacquer', ['painted', 'limestone'], 'rings'],
  ['col_dougong', 'Bracketed column (China)', COLS, 0.6, 0.6, 3.8, 'lacquer', ['painted', 'gilt', 'granite'], 'cross'],
  ['col_india', 'Carved temple pillar (India)', COLS, 0.65, 0.65, 3.6, 'sandstone', [], 'eight'],
  ['col_moorish', 'Paired slender columns (Al-Andalus)', COLS, 0.7, 0.35, 3, 'limestone', ['gilt'], 'pair'],
  ['col_stave', 'Knotwork post (Norse)', COLS, 0.4, 0.4, 3.4, 'timber', ['carved'], 'rings'],
  ['col_gothic', 'Clustered pier (Gothic)', COLS, 0.7, 0.7, 5, 'limestone', [], 'lobed'],
  ['col_twist', 'Twisted column (Baroque)', COLS, 0.5, 0.5, 4, 'limestone', ['gilt'], 'rings'],
  ['col_veranda', 'Carved veranda post (Yoruba, West Africa)', COLS, 0.45, 0.45, 2.8, 'carved', ['painted', 'band'], 'rings'],
  ['col_maya', 'Carved square pier (Maya)', COLS, 0.6, 0.6, 3, 'limestone', ['redstone'], 'square'],
  ['col_deco', 'Stepped pier (Art Deco)', COLS, 0.6, 0.6, 4, 'granite', ['gilt'], 'square'],
  ['obelisk', 'Obelisk (Egypt)', MONS, 0.9, 0.9, 6, 'redstone', ['gilt'], 'pyramid'],
  ['triumph_arch', 'Triumphal arch (Rome)', MONS, 4.4, 1.5, 6.2, 'limestone', ['gilt'], 'arch'],
  ['torii', 'Torii gateway (Japan)', MONS, 3, 0.5, 3.9, 'lacquer', ['timber', 'granite'], 'gate'],
  ['stone_lantern', 'Stone lantern (Japan)', MONS, 0.5, 0.5, 1.7, 'granite', ['gilt'], 'eight'],
  ['paifang', 'Memorial gateway (China)', MONS, 4.4, 0.7, 5, 'lacquer', ['rooftile', 'painted', 'gilt', 'granite'], 'gate4'],
  ['stupa', 'Domed stupa (South Asia)', MONS, 2.4, 2.4, 3.9, 'limestone', ['gilt'], 'dome'],
  ['chhatri', 'Domed pavilion, chhatri (Rajasthan)', MONS, 2.2, 2.2, 4, 'sandstone', ['gilt'], 'pavilion'],
  ['stele', 'Carved stele (Maya)', MONS, 0.8, 0.4, 2.6, 'limestone', ['redstone'], 'square'],
  ['step_pyramid', 'Stepped platform (Mesoamerica)', MONS, 4, 4, 3.4, 'limestone', ['redstone', 'timber'], 'steps'],
  ['standing_stone', 'Standing stone (Neolithic)', MONS, 0.8, 0.5, 2.8, 'granite', [], 'stone'],
  ['trilithon', 'Great trilithon (Neolithic Britain)', MONS, 2.6, 0.8, 4.2, 'granite', [], 'gate'],
  ['dolmen', 'Dolmen (Neolithic)', MONS, 2.2, 1.7, 2.1, 'granite', [], 'dolmen'],
  ['yurt', 'Felt yurt (Mongolia)', DWELL, 3.6, 3.6, 2.9, 'felt', ['band', 'lacquer', 'gilt'], 'tent'],
  ['tipi', 'Tipi (Great Plains)', DWELL, 2.8, 2.8, 5.2, 'hidecover', ['timber', 'band'], 'tent'],
  ['roundhouse', 'Thatched round house (Southern Africa)', DWELL, 3, 3, 3.8, 'earth', ['thatch', 'timber', 'band'], 'tent'],
  ['fale', 'Open thatched house, fale (Samoa)', DWELL, 4, 3, 4, 'thatch', ['timber', 'granite'], 'fale'],
  ['longhut', 'Turf-walled house (Iceland)', DWELL, 4, 2.4, 3.2, 'grassroof', ['timber', 'granite'], 'ridge'],
];
WORLD_HUES.grassroof = '#6f8a46'; WORLD_LABELS.grassroof = 'Turf';
export const WORLD_HIGH = Object.fromEntries(LIST.map(([k, , , , , high]) => [k, high]));
export const WORLD_MADE = Object.fromEntries(LIST.map(([k, , , , , , main, parts]) => [k, { main, parts }]));
export const worldItems = ({ rect, circ, ell, lines, poly }) => {
  const around = (n, f, off = 0) => { for (let i = 0; i < n; i++) { const a = off + (i / n) * TAU; f(Math.cos(a), Math.sin(a), i); } }, eight = (r, s = 1) => { const p = []; around(8, (c, q) => p.push([c * r, q * r * s]), TAU / 16); return p; };
  const DRAW = {
    fluted: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); circ(x, 0, 0, w * 0.4, c.main, lw); around(16, (p, q) => lines(x, [[p * w * 0.33, q * h * 0.33, p * w * 0.4, q * h * 0.4]], lw * 0.5)); circ(x, 0, 0, w * 0.32, null, lw * 0.5); },
    lobed: (x, w, h, c, lw) => { circ(x, 0, 0, w * 0.48, c.band || c.main, lw); around(8, (p, q) => circ(x, p * w * 0.27, q * h * 0.27, w * 0.12, c.main, lw * 0.6)); circ(x, 0, 0, w * 0.24, c.painted || c.main, lw * 0.6); },
    rings: (x, w, h, c, lw) => { const [a, b] = Object.values(c).slice(1); circ(x, 0, 0, w * 0.49, a || c.main, lw); circ(x, 0, 0, w * 0.36, c.main, lw * 0.8); circ(x, 0, 0, w * 0.16, b || a || c.main, lw * 0.5); },
    bull: (x, w, h, c, lw) => { circ(x, 0, 0, w * 0.42, c.main, lw); rect(x, -w * 0.3, -h * 0.13, w * 0.6, h * 0.26, c.main, lw * 0.8); for (const s of [-1, 1]) { ell(x, s * w * 0.4, 0, w * 0.1, h * 0.09, c.main, lw * 0.8); lines(x, [[s * w * 0.36, -h * 0.08, s * w * 0.42, -h * 0.24], [s * w * 0.36, h * 0.08, s * w * 0.42, h * 0.24]], lw); } },
    cross: (x, w, h, c, lw) => { for (const t of [0, 1]) for (const [k, q] of [[0.98, c.painted], [0.7, c.gilt]]) rect(x, (-w * (t ? 0.16 : k)) / 2, (-h * (t ? k : 0.16)) / 2, w * (t ? 0.16 : k), h * (t ? k : 0.16), q, lw * 0.6); circ(x, 0, 0, w * 0.27, c.granite, lw * 0.7); circ(x, 0, 0, w * 0.21, c.main, lw); },
    eight: (x, w, h, c, lw) => { rect(x, -w * 0.46, -h * 0.46, w * 0.92, h * 0.92, c.main, lw); poly(x, eight(w * 0.4, h / w), c.main, lw * 0.7); circ(x, 0, 0, w * 0.17, c.gilt || c.main, lw * 0.6); },
    pair: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); for (const s of [-1, 1]) { circ(x, s * w * 0.25, 0, h * 0.36, c.gilt, lw * 0.6); circ(x, s * w * 0.25, 0, h * 0.26, c.main, lw); } },
    square: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw * 1.2); rect(x, -w * 0.36, -h * 0.36, w * 0.72, h * 0.72, c.redstone || c.gilt || c.main, lw * 0.6); rect(x, -w * 0.26, -h * 0.26, w * 0.52, h * 0.52, c.main, lw * 0.5); },
    pyramid: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); rect(x, -w * 0.32, -h * 0.32, w * 0.64, h * 0.64, c.main, lw * 0.8); rect(x, -w * 0.12, -h * 0.12, w * 0.24, h * 0.24, c.gilt, lw * 0.6); lines(x, [[-w * 0.32, -h * 0.32, w * 0.32, h * 0.32], [w * 0.32, -h * 0.32, -w * 0.32, h * 0.32]], lw * 0.5); },
    arch: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, null, lw * 0.5); for (const s of [-1, 1]) { rect(x, s > 0 ? w * 0.18 : -w / 2, -h / 2, w * 0.32, h, c.main, lw * 1.2); for (const t of [-1, 1]) for (const p of [0.23, 0.45]) circ(x, s * w * p, t * h * 0.5, h * 0.09, c.main, lw * 0.6); } lines(x, [[-w * 0.18, 0, w * 0.18, 0]], lw * 0.8, c.gilt); },
    gate: (x, w, h, c, lw) => { rect(x, -w / 2, -h * 0.2, w, h * 0.4, c.timber || c.main, lw * 0.7); for (const s of [-1, 1]) circ(x, s * w * 0.36, 0, h * 0.42, c.main, lw * 1.2); },
    gate4: (x, w, h, c, lw) => { rect(x, -w / 2, -h * 0.42, w, h * 0.84, c.rooftile, lw); lines(x, [[-w / 2, 0, w / 2, 0]], lw * 1.4, c.gilt); for (const s of [-0.46, -0.2, 0.2, 0.46]) circ(x, s * w, 0, h * 0.17, c.main, lw); },
    dome: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); circ(x, 0, 0, w * 0.42, c.main, lw); circ(x, 0, 0, w * 0.36, c.main, lw * 0.6); rect(x, -w * 0.09, -h * 0.09, w * 0.18, h * 0.18, c.main, lw * 0.8); circ(x, 0, 0, w * 0.05, c.gilt, lw * 0.6); },
    pavilion: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.main, lw); circ(x, 0, 0, w * 0.4, null, lw * 0.8); circ(x, 0, 0, w * 0.06, c.gilt, lw * 0.6); for (const s of [-1, 1]) for (const t of [-1, 1]) circ(x, s * w * 0.38, t * h * 0.38, w * 0.06, c.main, lw); },
    steps: (x, w, h, c, lw) => { for (const k of [1, 0.8, 0.6, 0.4]) rect(x, (-w * k) / 2, (-h * k) / 2, w * k, h * k, c.main, lw); rect(x, -w * 0.09, h * 0.2, w * 0.18, h * 0.3, c.redstone, lw * 0.6); lines(x, Array.from({ length: 7 }, (_, i) => [-w * 0.09, h * (0.23 + i * 0.038), w * 0.09, h * (0.23 + i * 0.038)]), lw * 0.4); },
    stone: (x, w, h, c, lw) => { poly(x, Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, k = 0.46 + Math.sin(a * 3 + 1) * 0.035; return [Math.cos(a) * w * k, Math.sin(a) * h * k]; }), c.main, lw * 1.2); lines(x, [[-w * 0.15, -h * 0.1, w * 0.18, h * 0.08]], lw * 0.5); },
    dolmen: (x, w, h, c, lw) => { for (const [p, q] of [[-0.36, 0.3], [0.36, 0.3], [0, -0.38]]) ell(x, p * w, q * h, w * 0.12, h * 0.12, c.main, lw); poly(x, Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU, k = 0.45 + Math.sin(a * 3 + 1) * 0.04; return [Math.cos(a) * w * k, Math.sin(a) * h * k]; }), c.main, lw * 1.2); },
    tent: (x, w, h, c, lw) => { circ(x, 0, 0, w * 0.49, c.thatch || c.main, lw * 1.2); around(16, (p, q) => lines(x, [[p * w * 0.1, q * h * 0.1, p * w * 0.49, q * h * 0.49]], lw * 0.4)); circ(x, 0, 0, w * 0.1, c.timber || c.lacquer, lw * 0.7); rect(x, -w * 0.09, h * 0.42, w * 0.18, h * 0.08, c.timber || c.lacquer, lw * 0.7); if (c.band) { x.beginPath(); x.arc(0, 0, w * 0.43, 0, TAU); x.strokeStyle = c.band; x.lineWidth = lw * 1.2; x.stroke(); } },
    fale: (x, w, h, c, lw) => { ell(x, 0, 0, w / 2, h / 2, c.granite, lw * 0.7); ell(x, 0, 0, w * 0.47, h * 0.46, c.main, lw); lines(x, [[-w * 0.2, 0, w * 0.2, 0]], lw * 1.6, c.timber); around(14, (p, q) => lines(x, [[Math.max(-w * 0.2, Math.min(w * 0.2, p * w * 0.3)), 0, p * w * 0.47, q * h * 0.46]], lw * 0.4)); },
    ridge: (x, w, h, c, lw) => { rect(x, -w / 2, -h / 2, w, h, c.granite, lw, 3); rect(x, -w * 0.46, -h * 0.44, w * 0.92, h * 0.88, c.main, lw * 0.8, 2); lines(x, [[-w * 0.46, 0, w * 0.46, 0]], lw); rect(x, -w * 0.05, h * 0.4, w * 0.1, h * 0.1, c.timber, lw * 0.7); },
  };
  return LIST.map(([key, label, group, w, h, , main, parts, how]) => ({ key, label, group, w, h, col: WORLD_HUES[main], draw(ctx, pw, ph, col, lw, k) { const c = { main: col }; for (const p of parts) c[p] = k(p, WORLD_HUES[p]); DRAW[how](ctx, pw, ph, c, lw); } }));
};
