// Furniture and fixtures for floorplans, drawn top-down in the same inked
// style as the walls. Each item has a size in squares (w × h) and a draw
// function working in pixels, centred on 0, 0, in a box of w × h.
// `col` is the item's main colour (its own, or the one picked for it);
// k(part, colour) gives the colour of each other part (wood, linen, metal…),
// which can be changed per item (item.colors).

import { isStage, railsOf, stageShape } from './room/decor/stages';
import { WORLD_GROUPS, WORLD_LABELS, worldItems } from './worldItems';
import { CROP_GROUP, TREE_GROUP, TREE_LABELS, treeItems } from './treeItems';
import { SHOP_GROUPS, SHOP_LABELS, shopItems } from './shopItems';
import { TOWN_GROUPS, TOWN_LABELS, townItems } from './townItems';
import { FARM_GROUPS, FARM_LABELS, farmItems } from './farmItems';
import { HARBOUR_GROUPS, HARBOUR_LABELS, harbourItems } from './harbourItems';
import { HOME_GROUPS, HOME_LABELS, homeItems } from './homeItems';
import { DEEP_GROUPS, DEEP_LABELS, deepItems } from './deepItems';
import { REALM_GROUPS, REALM_LABELS, realmItems } from './realmItems';
import { SCI_GROUPS, SCI_LABELS, sciItems } from './sciItems';
import { NO_RAIL, RAIL_SIDES, across, isPathed, onStairs, patch, runsOf } from './stairs';
import { fenceColour } from './fences';

const INK = '#2d2722';
const C = {
  wood: '#a8743f', light: '#c99a5e', dark: '#6e4a28', cloth: '#8b3a3a', linen: '#efe7d6', stone: '#a39d92',
  metal: '#7a7f87', gold: '#c9a227', fire: '#e8742c', water: '#7fb0cf', leaf: '#5f8f4e', straw: '#d9c27a',
  soil: '#6b4a2e', bloom: '#d9475f', petal: '#f0c24a', moss: '#7fa35a', gravel: '#b9b2a4', bark: '#5b3f26',
};

// ── drawing helpers (all in pixels) ──
function shape(ctx, fill, lw) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke();
}
const rect = (ctx, x, y, w, h, fill, lw, r = 0) => {
  ctx.beginPath();
  if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  shape(ctx, fill, lw);
};
const circ = (ctx, x, y, r, fill, lw) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); shape(ctx, fill, lw); };
const ell = (ctx, x, y, rx, ry, fill, lw) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); shape(ctx, fill, lw); };
const lines = (ctx, segs, lw, color = INK) => {
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of segs) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
};
const poly = (ctx, pts, fill, lw) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  shape(ctx, fill, lw);
};
const star = (ctx, x, y, r, n, fill, lw) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2; const rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  poly(ctx, pts, fill, lw);
};
// planks across a box
const planks = (ctx, x, y, w, h, n, lw) => {
  const segs = [];
  for (let i = 1; i < n; i++) segs.push([x, y + (h * i) / n, x + w, y + (h * i) / n]);
  lines(ctx, segs, lw * 0.6);
};

// The item library, grouped for the picker.
// ── raised floors, as they are in the room (see room/decor/stages.js); a square is taken as 5 ft ──
const stageOn = (item, key, w, h) => { const wide = (item?.w || (key === 'stage_half' ? 2.8 : 2.4)) * 1.524, s = item?.d3?.s || 1; return { L: stageShape(key, wide / s, (wide * h) / w / s, item?.d3?.hi, item?.d3?.st), k: (w / wide) * s }; };
// the colour of a railing chosen like a fence; '' when there is none, undefined when it is the usual one
const railCol = (item) => { const rl = item?.d3?.rl; return rl && (rl.fence === NO_RAIL ? '' : fenceColour(rl, { up: true })); };
const rails = (ctx, g, k, lw, own) => { for (const line of railsOf(g.L)) lines(ctx, line.slice(1).map((q, i) => [line[i][0] * g.k, line[i][1] * g.k, q[0] * g.k, q[1] * g.k]), lw * (own ? 2.4 : 1.8), own || k('metal', C.metal)); };
const roundStage = (ctx, g, col, lw, k, item) => {
  const { L } = g, side = k('wood', C.wood), at = (q, fill, t) => { ctx.beginPath(); ctx.ellipse(0, L.z * g.k, L.a * q * g.k, L.b * q * g.k, 0, 0, L.half ? Math.PI : Math.PI * 2); ctx.closePath(); shape(ctx, fill, t); }; k('metal', C.metal);
  if (L.in < 1) for (let i = L.n; i >= 1; i--) at(L.in + ((1 - L.in) * i) / L.n, i % 2 ? side : col, lw * 0.6); at(L.in, col, lw * 1.3); if (item?.d3?.ra) rails(ctx, g, k, lw, railCol(item));
};
// ── stairs of other shapes, along the runs they are built of (see stairs.js) ──
// an arrow along the way they lead: up along the line, down back along it, or both · r: how big its head is
const leads = (ctx, line, to, lw, r) => {
  const go = (list) => { const e = list[list.length - 1], a = list[Math.max(0, list.length - 4)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, x = (e[0] - a[0]) / l, y = (e[1] - a[1]) / l; ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(e[0] - x * r - y * r * 0.55, e[1] - y * r + x * r * 0.55); ctx.lineTo(e[0] - x * r + y * r * 0.55, e[1] - y * r - x * r * 0.55); ctx.closePath(); ctx.fill(); };
  lines(ctx, line.slice(1).map((p, i) => [...line[i], ...p]), lw * 0.9); if (to !== 'down') go(line); if (to === 'down' || to === 'both') go([...line].reverse());
};
const stairsOn = (key, side, runner = false) => (ctx, w, h, col, lw, k, item) => {
  const wide = (item?.w || 2) * 1.524, s = w / wide, runs = runsOf(key, wide, (wide * h) / w, item?.d3), at = (p) => [p[0] * s, p[1] * s], rail = side && k(side === 'stone' ? 'carving' : 'metal', side === 'stone' ? '#cfc8ba' : C.metal), own = railCol(item);
  for (const [i, R] of runs.entries()) {
    const n = R.flat ? 1 : Math.max(3, Math.round(R.len / 0.29)); poly(ctx, patch(R, 0, 1).map(at), col, lw); if (runner) poly(ctx, patch(R, 0, 1, [0.2, 0.8]).map(at), k('cloth', C.cloth), lw * 0.3);
    lines(ctx, Array.from({ length: n - 1 }, (_, i) => across(R, (i + 1) / n).flatMap(at)), lw * 0.6); if (own !== undefined) { if (own && !R.flat) for (const e of RAIL_SIDES[key][i] || '') lines(ctx, R[e].slice(1).map((p, j) => [...at(R[e][j]), ...at(p)]), lw * 2.4, own); } else if (rail && !R.flat) for (const q of side === 'inner' ? [R.b] : [R.a, R.b]) lines(ctx, q.slice(1).map((p, i) => [...at(q[i]), ...at(p)]), lw * 1.6, rail);
  }
  if (!item?.to || Math.min(w, h) < 8) return;
  const mids = runs.flatMap((R, i) => (i > 2 ? [] : Array.from({ length: 13 }, (_, q) => { const [a, b] = across(R, q / 12); return at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); })));
  leads(ctx, mids.slice(1, -1), item.to, lw, Math.min(9, Math.max(3, s * 0.3)));
};
// stairs of the future: a strip of light along each step, or down both sides
const sciStairsOn = (key) => {
  const base = stairsOn(key, ''); return (ctx, w, h, col, lw, k, item) => {
    base(ctx, w, h, col, lw, k, item?.to ? { ...item, to: null } : item); const wide = (item?.w || 2) * 1.524, s = w / wide, runs = runsOf(key, wide, (wide * h) / w, item?.d3), at = (p) => [p[0] * s, p[1] * s], lit = k('lumen', '#2fd3f7'), side = k('panel', '#39424d');
    for (const R of runs) {
      if (key === 'stairs_grate') { k('hazard', '#f2b51d'); for (const f of [0.25, 0.5, 0.75]) lines(ctx, Array.from({ length: 8 }, (_, i) => [...at(across(R, i / 8, [f, f])[0]), ...at(across(R, (i + 1) / 8, [f, f])[0])]), lw * 0.4); }
      else if (!R.flat) { const n = Math.max(3, Math.round(R.len / 0.29)); lines(ctx, Array.from({ length: n - 1 }, (_, i) => across(R, (i + 1) / n, [0.12, 0.88]).flatMap(at)), lw * 1.1, lit); }
      if (key === 'stairs_moving' || key === 'stairs_grate') for (const e of [R.a, R.b]) lines(ctx, e.slice(1).map((p, i) => [...at(e[i]), ...at(p)]), lw * 2.4, side);
    }
    if (key === 'stairs_helix') circ(ctx, 0, 0, w * 0.09, lit, lw * 0.6);
    if (item?.to && Math.min(w, h) >= 8) leads(ctx, runs.flatMap((R, i) => (i > 2 ? [] : Array.from({ length: 13 }, (_, q) => { const [a, b] = across(R, q / 12); return at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }))).slice(1, -1), item.to, lw, Math.min(9, Math.max(3, s * 0.3)));
  };
};
// What is drawn first and pointed at last: floors under furniture, the largest at the bottom
export const layered = (items) => { const st = items.filter((it) => isStage(it)); return st.length ? [...st.sort((a, b) => b.w * b.h - a.w * a.h), ...items.filter((it) => !isStage(it))] : items; };

// what hangs from the ceiling is drawn with a broken line, as plans do
const TAU2 = Math.PI * 2, overhead = (draw) => (ctx, w, h, ...rest) => { ctx.save(); const s = Math.max(1.5, Math.min(w, h) * 0.09); ctx.setLineDash?.([s, s * 0.8]); draw(ctx, w, h, ...rest); ctx.restore(); };
// stairs and raised floors can be made of the floor they stand on: d3.fl
export const canMatchFloor = (kind) => /^(stairs|stage|ramp)/.test(kind) && kind !== 'stairs_log';
export const HANGING = new Set(['stalactite', 'stalactites', 'rock_curtain']);
export const ITEM_GROUPS = ['Furniture', ...HOME_GROUPS, 'Kitchen & hearth', 'Tavern & storage', ...SHOP_GROUPS, ...TOWN_GROUPS, 'Temple & hall', 'Castle & dungeon', ...REALM_GROUPS, 'Ship', 'Spaceship', ...SCI_GROUPS, 'Vehicles', ...HARBOUR_GROUPS, ...DEEP_GROUPS, 'Nature & cave', 'Garden & landscape', ...FARM_GROUPS, CROP_GROUP, TREE_GROUP, ...WORLD_GROUPS, 'Stairs & levels'];

export const ITEMS = [
  // ── Furniture ──
  { key: 'bed', label: 'Bed', group: 'Furniture', w: 1, h: 2, col: C.cloth, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, k('wood', C.wood), lw, 2);
    rect(ctx, -w / 2 + lw * 2, -h / 2 + h * 0.3, w - lw * 4, h * 0.68, col, lw);
    rect(ctx, -w * 0.35, -h / 2 + h * 0.06, w * 0.7, h * 0.18, k('linen', C.linen), lw, 3);
    lines(ctx, [[-w / 2 + lw * 2, -h / 2 + h * 0.42, w / 2 - lw * 2, -h / 2 + h * 0.42]], lw * 0.7);
  } },
  { key: 'bed_double', label: 'Double bed', group: 'Furniture', w: 2, h: 2, col: C.cloth, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, k('wood', C.wood), lw, 2);
    rect(ctx, -w / 2 + lw * 2, -h / 2 + h * 0.3, w - lw * 4, h * 0.68, col, lw);
    rect(ctx, -w * 0.44, -h / 2 + h * 0.06, w * 0.4, h * 0.18, k('linen', C.linen), lw, 3);
    rect(ctx, w * 0.04, -h / 2 + h * 0.06, w * 0.4, h * 0.18, k('linen', C.linen), lw, 3);
  } },
  { key: 'maptable', label: 'Map table', group: 'Furniture', w: 2.2, h: 1.4, col: C.wood, decor: { k: 'maptable', t: 0.86 }, draw(ctx, w, h, col, lw) { drawMapTable(ctx, w, h, col, lw, {}); } }, // (kept as a piece of decor, like one put in the room)
  { key: 'table', label: 'Table', group: 'Furniture', w: 2, h: 1, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); planks(ctx, -w / 2, -h / 2, w, h, 3, lw);
  } },
  { key: 'table_round', label: 'Round table', group: 'Furniture', w: 1.5, h: 1.5, col: C.wood, draw(ctx, w, h, col, lw, k) {
    ell(ctx, 0, 0, w / 2, h / 2, col, lw); ell(ctx, 0, 0, w * 0.3, h * 0.3, null, lw * 0.5);
  } },
  { key: 'chair', label: 'Chair', group: 'Furniture', w: 0.6, h: 0.6, col: C.light, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2 + h * 0.2, w, h * 0.8, col, lw, 1.5); rect(ctx, -w / 2, -h / 2, w, h * 0.22, k('dark', C.dark), lw);
  } },
  { key: 'stool', label: 'Stool', group: 'Furniture', w: 0.5, h: 0.5, col: C.light, draw(ctx, w, h, col, lw, k) { circ(ctx, 0, 0, w / 2, col, lw); } },
  { key: 'bench', label: 'Bench', group: 'Furniture', w: 2, h: 0.5, col: C.light, draw(ctx, w, h, col, lw, k) { rect(ctx, -w / 2, -h / 2, w, h, col, lw, 1.5); planks(ctx, -w / 2, -h / 2, w, h, 2, lw); } },
  { key: 'desk', label: 'Desk', group: 'Furniture', w: 1.5, h: 0.8, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2);
    rect(ctx, -w * 0.3, -h * 0.25, w * 0.25, h * 0.35, k('linen', C.linen), lw * 0.6); circ(ctx, w * 0.25, -h * 0.1, Math.min(w, h) * 0.08, INK, lw * 0.5);
  } },
  { key: 'wardrobe', label: 'Wardrobe', group: 'Furniture', w: 1.5, h: 0.7, col: C.dark, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); lines(ctx, [[0, -h / 2, 0, h / 2]], lw * 0.7);
  } },
  { key: 'bookshelf', label: 'Bookshelf', group: 'Furniture', w: 2, h: 0.5, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw);
    const books = ['#8b3a3a', '#1f4e79', '#2f6b3a', '#b7841c', '#6d3f99'];
    const n = Math.max(4, Math.round(w / (h * 0.35)));
    for (let i = 0; i < n; i++) { const bw = (w - lw * 4) / n; rect(ctx, -w / 2 + lw * 2 + i * bw, -h / 2 + lw * 2, bw * 0.85, h * 0.55, books[i % books.length], lw * 0.4); }
  } },
  { key: 'chest', label: 'Chest', group: 'Furniture', w: 1, h: 0.6, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); lines(ctx, [[-w * 0.3, -h / 2, -w * 0.3, h / 2], [w * 0.3, -h / 2, w * 0.3, h / 2]], lw * 1.2, k('metal', C.metal));
    rect(ctx, -w * 0.06, -h * 0.12, w * 0.12, h * 0.24, k('gold', C.gold), lw * 0.5);
  } },
  { key: 'rug', label: 'Rug', group: 'Furniture', w: 2, h: 3, col: C.cloth, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw * 0.6, 3); rect(ctx, -w / 2 + w * 0.1, -h / 2 + h * 0.07, w * 0.8, h * 0.86, null, lw * 0.5);
    poly(ctx, [[0, -h * 0.3], [w * 0.25, 0], [0, h * 0.3], [-w * 0.25, 0]], 'rgba(255,255,255,0.15)', lw * 0.5);
  } },
  { key: 'bathtub', label: 'Bathtub', group: 'Furniture', w: 1, h: 2, col: '#d8dde2', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, w * 0.3); rect(ctx, -w * 0.38, -h * 0.42, w * 0.76, h * 0.84, k('water', C.water), lw * 0.6, w * 0.25);
  } },
  { key: 'lamp', label: 'Lamp or candle', group: 'Furniture', w: 0.4, h: 0.4, col: C.gold, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w / 5, k('fire', C.fire), lw * 0.4);
  } },
  { key: 'plant', label: 'Potted plant', group: 'Furniture', w: 0.7, h: 0.7, col: C.leaf, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.32, k('pot', '#9a5b3a'), lw); star(ctx, 0, 0, w / 2, 6, col, lw * 0.7);
  } },

  // ── Kitchen & hearth ──
  { key: 'fireplace', label: 'Fireplace', group: 'Kitchen & hearth', w: 2, h: 0.8, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); rect(ctx, -w * 0.3, -h * 0.1, w * 0.6, h * 0.6, k('hearth', '#3a2e26'), lw);
    ell(ctx, 0, h * 0.2, w * 0.15, h * 0.2, k('fire', C.fire), lw * 0.4);
  } },
  { key: 'oven', label: 'Oven or stove', group: 'Kitchen & hearth', w: 1, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); ell(ctx, 0, h * 0.05, w * 0.3, h * 0.3, k('hearth', '#3a2e26'), lw); circ(ctx, 0, h * 0.1, w * 0.12, k('fire', C.fire), lw * 0.4);
  } },
  { key: 'counter', label: 'Counter', group: 'Kitchen & hearth', w: 2, h: 0.8, col: C.light, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); circ(ctx, w * 0.25, 0, h * 0.25, k('porcelain', '#d8dde2'), lw * 0.6); rect(ctx, -w * 0.35, -h * 0.2, w * 0.3, h * 0.4, k('wood', C.wood), lw * 0.5);
  } },
  { key: 'campfire', label: 'Fire pit', group: 'Kitchen & hearth', w: 1, h: 1, col: C.fire, draw(ctx, w, h, col, lw, k) {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; circ(ctx, Math.cos(a) * w * 0.38, Math.sin(a) * h * 0.38, w * 0.1, k('stone', C.stone), lw * 0.6); }
    star(ctx, 0, 0, w * 0.26, 5, col, lw * 0.5); circ(ctx, 0, 0, w * 0.08, k('flame', '#ffd27a'), lw * 0.3);
  } },
  { key: 'well', label: 'Well', group: 'Kitchen & hearth', w: 1.5, h: 1.5, col: C.stone, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.3, k('depths', '#2a3a48'), lw); lines(ctx, [[-w / 2, 0, w / 2, 0]], lw * 1.5, k('dark', C.dark));
  } },
  { key: 'cauldron', label: 'Cauldron', group: 'Kitchen & hearth', w: 0.9, h: 0.9, col: '#3a3d42', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.36, k('brew', '#6a9a4e'), lw * 0.6);
  } },

  // ── Tavern & storage ──
  { key: 'bar', label: 'Bar counter', group: 'Tavern & storage', w: 3, h: 0.8, col: C.dark, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); rect(ctx, -w / 2 + lw * 2, -h / 2 + lw * 2, w - lw * 4, h * 0.35, k('light', C.light), lw * 0.5);
    for (let i = 0; i < 3; i++) circ(ctx, -w * 0.3 + i * w * 0.3, h * 0.18, h * 0.12, k('linen', C.linen), lw * 0.4);
  } },
  { key: 'barrel', label: 'Barrel', group: 'Tavern & storage', w: 0.8, h: 0.8, col: C.wood, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.4, null, lw * 0.8); circ(ctx, 0, 0, w * 0.08, k('dark', C.dark), lw * 0.4);
  } },
  { key: 'crate', label: 'Crate', group: 'Tavern & storage', w: 0.9, h: 0.9, col: C.light, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); lines(ctx, [[-w / 2, -h / 2, w / 2, h / 2], [w / 2, -h / 2, -w / 2, h / 2]], lw * 0.7);
  } },
  { key: 'sack', label: 'Sacks', group: 'Tavern & storage', w: 0.8, h: 0.6, col: C.straw, draw(ctx, w, h, col, lw, k) {
    ell(ctx, -w * 0.18, 0, w * 0.3, h * 0.45, col, lw); ell(ctx, w * 0.2, h * 0.05, w * 0.28, h * 0.42, col, lw);
  } },
  { key: 'shelves', label: 'Shelves', group: 'Tavern & storage', w: 2, h: 0.5, col: C.light, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); for (let i = 0; i < 4; i++) circ(ctx, -w * 0.36 + i * w * 0.24, 0, h * 0.22, ['#7a5a9a', '#5f8f4e', '#c9a227', '#8b3a3a'][i], lw * 0.5);
  } },
  { key: 'hay', label: 'Hay pile', group: 'Tavern & storage', w: 1.5, h: 1.2, col: C.straw, draw(ctx, w, h, col, lw, k) {
    ell(ctx, 0, 0, w / 2, h / 2, col, lw);
    lines(ctx, [[-w * 0.3, -h * 0.1, -w * 0.1, -h * 0.25], [0, h * 0.1, w * 0.2, -h * 0.05], [-w * 0.2, h * 0.2, 0, h * 0.05], [w * 0.15, h * 0.25, w * 0.3, h * 0.1]], lw * 0.5);
  } },

  // ── Temple & hall ──
  { key: 'altar', label: 'Altar', group: 'Temple & hall', w: 2, h: 1, col: '#ddd6c6', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); rect(ctx, -w / 2 + lw * 3, -h / 2 + lw * 3, w - lw * 6, h - lw * 6, null, lw * 0.5);
    circ(ctx, -w * 0.3, 0, h * 0.12, k('gold', C.gold), lw * 0.4); circ(ctx, w * 0.3, 0, h * 0.12, k('gold', C.gold), lw * 0.4);
  } },
  { key: 'pew', label: 'Pew', group: 'Temple & hall', w: 3, h: 0.6, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); rect(ctx, -w / 2, -h / 2, w, h * 0.3, k('dark', C.dark), lw * 0.7);
  } },
  { key: 'statue', label: 'Statue', group: 'Temple & hall', w: 1, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, k('plinth', '#8a847a'), lw); circ(ctx, 0, 0, w * 0.3, col, lw); circ(ctx, 0, -h * 0.05, w * 0.12, k('carving', '#cfc9be'), lw * 0.6);
  } },
  { key: 'pillar', label: 'Pillar', group: 'Temple & hall', w: 1, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw * 1.2); circ(ctx, 0, 0, w * 0.32, null, lw * 0.5);
  } },
  { key: 'pillar_square', label: 'Square pillar', group: 'Temple & hall', w: 1, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw * 1.2); rect(ctx, -w * 0.3, -h * 0.3, w * 0.6, h * 0.6, null, lw * 0.5);
  } },
  { key: 'brazier', label: 'Brazier', group: 'Temple & hall', w: 0.8, h: 0.8, col: C.metal, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); star(ctx, 0, 0, w * 0.32, 5, k('fire', C.fire), lw * 0.4);
  } },
  { key: 'font', label: 'Font or basin', group: 'Temple & hall', w: 1, h: 1, col: '#ddd6c6', draw(ctx, w, h, col, lw, k) {
    poly(ctx, [...Array(8)].map((_, i) => [Math.cos((i * Math.PI) / 4 + Math.PI / 8) * w / 2, Math.sin((i * Math.PI) / 4 + Math.PI / 8) * h / 2]), col, lw);
    circ(ctx, 0, 0, w * 0.3, k('water', C.water), lw * 0.6);
  } },
  { key: 'throne', label: 'Throne', group: 'Temple & hall', w: 1.2, h: 1.2, col: C.gold, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 3); rect(ctx, -w * 0.32, -h * 0.15, w * 0.64, h * 0.6, k('cloth', C.cloth), lw * 0.7, 2);
    rect(ctx, -w / 2, -h / 2, w, h * 0.22, k('back', '#a8841e'), lw * 0.7);
  } },
  { key: 'coffin', label: 'Coffin', group: 'Temple & hall', w: 0.8, h: 2, col: C.dark, draw(ctx, w, h, col, lw, k) {
    poly(ctx, [[-w * 0.3, -h / 2], [w * 0.3, -h / 2], [w / 2, -h * 0.2], [w * 0.3, h / 2], [-w * 0.3, h / 2], [-w / 2, -h * 0.2]], col, lw);
    lines(ctx, [[0, -h * 0.3, 0, h * 0.1], [-w * 0.18, -h * 0.15, w * 0.18, -h * 0.15]], lw * 0.8, k('gold', C.gold));
  } },
  { key: 'sarcophagus', label: 'Sarcophagus', group: 'Temple & hall', w: 1.2, h: 2.4, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 3); ell(ctx, 0, -h * 0.3, w * 0.2, h * 0.1, k('carving', '#cfc9be'), lw * 0.6);
    rect(ctx, -w * 0.25, -h * 0.18, w * 0.5, h * 0.6, k('carving', '#cfc9be'), lw * 0.6, 4);
  } },
  { key: 'banner', label: 'Banner', group: 'Temple & hall', w: 1, h: 0.3, col: C.cloth, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); lines(ctx, [[-w / 2, -h / 2, w / 2, -h / 2]], lw * 1.5, k('gold', C.gold));
  } },

  // ── Castle & dungeon ──
  { key: 'weapon_rack', label: 'Weapon rack', group: 'Castle & dungeon', w: 2, h: 0.5, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw);
    const segs = []; for (let i = 0; i < 5; i++) { const x = -w * 0.4 + i * w * 0.2; segs.push([x, -h * 0.4, x + w * 0.06, h * 0.4]); }
    lines(ctx, segs, lw * 1.1, k('metal', C.metal));
  } },
  { key: 'armor_stand', label: 'Armour stand', group: 'Castle & dungeon', w: 0.8, h: 0.8, col: C.metal, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, k('wood', C.wood), lw); ell(ctx, 0, 0, w * 0.32, h * 0.22, col, lw * 0.7); circ(ctx, 0, 0, w * 0.12, k('steel', '#9aa0a8'), lw * 0.5);
  } },
  { key: 'cage', label: 'Cage or cell', group: 'Castle & dungeon', w: 1.5, h: 1.5, col: C.metal, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, null, lw * 1.2);
    const segs = []; for (let i = 1; i < 6; i++) { const x = -w / 2 + (w * i) / 6; segs.push([x, -h / 2, x, h / 2]); }
    lines(ctx, segs, lw * 0.8, col);
  } },
  { key: 'torch', label: 'Torch or sconce', group: 'Castle & dungeon', w: 0.4, h: 0.4, col: C.fire, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, k('dark', C.dark), lw); star(ctx, 0, 0, w * 0.38, 5, col, lw * 0.4);
  } },
  { key: 'anvil', label: 'Anvil', group: 'Castle & dungeon', w: 0.8, h: 0.6, col: '#4a4e55', draw(ctx, w, h, col, lw, k) {
    poly(ctx, [[-w / 2, -h * 0.2], [-w * 0.2, -h / 2], [w / 2, -h / 2], [w / 2, h * 0.1], [w * 0.15, h * 0.1], [w * 0.25, h / 2], [-w * 0.25, h / 2], [-w * 0.1, h * 0.1], [-w / 2, h * 0.1]], col, lw);
  } },
  { key: 'forge', label: 'Forge', group: 'Castle & dungeon', w: 1.5, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, 2); rect(ctx, -w * 0.3, -h * 0.3, w * 0.6, h * 0.6, k('hearth', '#3a2e26'), lw); star(ctx, 0, 0, h * 0.22, 5, k('fire', C.fire), lw * 0.4);
  } },
  { key: 'chains', label: 'Shackles', group: 'Castle & dungeon', w: 0.8, h: 0.4, col: C.metal, draw(ctx, w, h, col, lw, k) {
    for (let i = 0; i < 4; i++) ell(ctx, -w * 0.33 + i * w * 0.22, 0, w * 0.12, h * 0.25, null, lw * 0.8);
  } },
  { key: 'bones', label: 'Bones', group: 'Castle & dungeon', w: 0.8, h: 0.6, col: '#ece4d0', draw(ctx, w, h, col, lw, k) {
    lines(ctx, [[-w * 0.35, -h * 0.3, w * 0.3, h * 0.25], [-w * 0.3, h * 0.3, w * 0.35, -h * 0.2]], lw * 2.4, INK);
    lines(ctx, [[-w * 0.35, -h * 0.3, w * 0.3, h * 0.25], [-w * 0.3, h * 0.3, w * 0.35, -h * 0.2]], lw * 1.4, col);
    circ(ctx, w * 0.05, -h * 0.05, w * 0.15, col, lw * 0.7);
  } },

  // ── Ship ──
  { key: 'mast', label: 'Mast', group: 'Ship', w: 1, h: 1, col: C.dark, draw(ctx, w, h, col, lw, k) {
    lines(ctx, [[-w / 2, 0, w / 2, 0]], lw * 2, k('wood', C.wood)); circ(ctx, 0, 0, w * 0.25, col, lw);
  } },
  { key: 'cannon', label: 'Cannon', group: 'Ship', w: 0.8, h: 1.6, col: '#3a3d42', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, h * 0.05, w, h * 0.45, k('wood', C.wood), lw, 2); rect(ctx, -w * 0.2, -h / 2, w * 0.4, h * 0.85, col, lw, w * 0.15);
  } },
  { key: 'helm', label: 'Ship’s wheel', group: 'Ship', w: 1, h: 1, col: C.wood, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.38, null, lw * 1.4);
    const segs = []; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; segs.push([0, 0, Math.cos(a) * w / 2, Math.sin(a) * h / 2]); }
    lines(ctx, segs, lw, col); circ(ctx, 0, 0, w * 0.1, k('dark', C.dark), lw * 0.5);
  } },
  { key: 'hammock', label: 'Hammock', group: 'Ship', w: 0.8, h: 2, col: C.linen, draw(ctx, w, h, col, lw, k) {
    lines(ctx, [[0, -h / 2, 0, -h * 0.38], [0, h * 0.38, 0, h / 2]], lw);
    ell(ctx, 0, 0, w / 2, h * 0.4, col, lw); lines(ctx, [[0, -h * 0.4, 0, h * 0.4]], lw * 0.5);
  } },
  { key: 'rope', label: 'Rope coil', group: 'Ship', w: 0.7, h: 0.7, col: C.straw, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.32, null, lw * 0.6); circ(ctx, 0, 0, w * 0.15, null, lw * 0.6);
  } },

  { key: 'capstan', label: 'Capstan', group: 'Ship', w: 1, h: 1, col: C.wood, draw(ctx, w, h, col, lw, k) {
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; lines(ctx, [[0, 0, Math.cos(a) * w * 0.5, Math.sin(a) * h * 0.5]], lw * 1.8, k('dark', C.dark)); }
    circ(ctx, 0, 0, w * 0.26, col, lw); circ(ctx, 0, 0, w * 0.1, k('metal', C.metal), lw * 0.6);
  } },
  { key: 'funnel', label: 'Ship’s funnel', group: 'Ship', w: 1.4, h: 1.4, col: '#b5432f', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.46, col, lw); circ(ctx, 0, 0, w * 0.32, k('dark', C.dark), lw);
  } },
  { key: 'boiler', label: 'Steam engine', group: 'Ship', w: 1.6, h: 2.6, col: C.metal, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w * 0.42, -h * 0.46, w * 0.84, h * 0.66, col, lw, w * 0.18); lines(ctx, [-0.3, -0.1, 0.1].map((t) => [-w * 0.42, h * t, w * 0.42, h * t]), lw * 0.7, k('gold', C.gold));
    rect(ctx, -w * 0.26, h * 0.2, w * 0.52, h * 0.24, k('fire', C.fire), lw, 2);
  } },

  // ── Spaceship ──
  { key: 'lift', label: 'Lift', group: 'Spaceship', w: 1.1, h: 1.1, col: '#cfd8de', link: true, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.48, col, lw); circ(ctx, 0, 0, w * 0.38, k('beam', '#7fd4f5'), lw * 0.6); circ(ctx, 0, 0, w * 0.3, col, lw * 0.5);
  } },
  { key: 'console', label: 'Control console', group: 'Spaceship', w: 1.6, h: 0.7, col: '#8d99a5', draw(ctx, w, h, col, lw, k) {
    poly(ctx, [[-w * 0.5, -h * 0.5], [w * 0.5, -h * 0.5], [w * 0.4, h * 0.45], [-w * 0.4, h * 0.45]], col, lw);
    for (const x of [-0.27, 0, 0.27]) rect(ctx, (x - 0.11) * w, -h * 0.34, w * 0.22, h * 0.36, k('beam', '#7fd4f5'), lw * 0.6, 1);
  } },
  { key: 'flightseat', label: 'Flight seat', group: 'Spaceship', w: 0.7, h: 0.7, col: '#2f5f8f', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.44, k('metal', C.metal), lw * 0.7); rect(ctx, -w * 0.3, -h * 0.24, w * 0.6, h * 0.56, col, lw, w * 0.12); rect(ctx, -w * 0.32, -h * 0.4, w * 0.64, h * 0.2, col, lw, w * 0.08);
  } },
  { key: 'sleeppod', label: 'Sleeping pod', group: 'Spaceship', w: 0.9, h: 1.6, col: '#e4e9ec', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w * 0.46, -h * 0.48, w * 0.92, h * 0.96, col, lw, w * 0.4); rect(ctx, -w * 0.32, -h * 0.36, w * 0.64, h * 0.72, k('beam', '#7fd4f5'), lw * 0.7, w * 0.28);
  } },
  { key: 'reactor', label: 'Reactor core', group: 'Spaceship', w: 1.8, h: 1.8, col: '#8d99a5', draw(ctx, w, h, col, lw, k) {
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; lines(ctx, [[Math.cos(a) * w * 0.3, Math.sin(a) * h * 0.3, Math.cos(a) * w * 0.5, Math.sin(a) * h * 0.5]], lw * 2.2, k('dark', '#56616c')); }
    circ(ctx, 0, 0, w * 0.38, col, lw); circ(ctx, 0, 0, w * 0.22, k('beam', '#7fd4f5'), lw);
  } },
  { key: 'cargo', label: 'Cargo crates', group: 'Spaceship', w: 1.2, h: 1.2, col: '#ff8a3c', draw(ctx, w, h, col, lw, k) {
    for (const [x, y, s, c] of [[-0.48, -0.48, 0.52, col], [0.08, -0.42, 0.4, k('metal', C.metal)], [-0.4, 0.08, 0.4, k('metal', C.metal)], [0.04, 0.04, 0.44, col]]) { rect(ctx, x * w, y * h, s * w, s * h, c, lw, 2); lines(ctx, [[(x + s / 2) * w, y * h, (x + s / 2) * w, (y + s) * h]], lw * 0.5); }
  } },
  { key: 'lightpost', label: 'Light column', group: 'Spaceship', w: 0.4, h: 0.4, col: '#cfd8de', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.44, col, lw); circ(ctx, 0, 0, w * 0.24, k('beam', '#7fd4f5'), lw * 0.6);
  } },

  // ── Vehicles ──
  { key: 'coachseat', label: 'Passenger seats', group: 'Vehicles', w: 0.8, h: 0.5, col: '#7a2430', draw(ctx, w, h, col, lw, k) {
    const n = Math.max(1, Math.round((w / h) * 0.75)); rect(ctx, -w / 2, -h / 2, w, h * 0.26, k('wood', C.wood), lw, h * 0.08);
    for (let i = 0; i < n; i++) rect(ctx, -w / 2 + (w * i) / n + w * 0.02, -h * 0.24, w / n - w * 0.04, h * 0.7, col, lw * 0.8, h * 0.14);
  } },
  { key: 'bunk', label: 'Bunk beds', group: 'Vehicles', w: 0.6, h: 1.3, col: '#2f4a6b', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, k('wood', C.wood), lw, 2); rect(ctx, -w * 0.42, -h * 0.46, w * 0.84, h * 0.92, k('linen', C.linen), lw * 0.7, 2); rect(ctx, -w * 0.42, -h * 0.16, w * 0.84, h * 0.62, col, lw * 0.7, 2); lines(ctx, [[-w * 0.42, h * 0.02, w * 0.42, h * 0.02], [-w * 0.42, h * 0.2, w * 0.42, h * 0.2]], lw * 0.5);
  } },
  { key: 'drivewheel', label: 'Driver’s controls', group: 'Vehicles', w: 1, h: 0.45, col: '#4a5058', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h * 0.5, col, lw, h * 0.1); for (const x of [-0.3, 0.3]) circ(ctx, x * w, -h * 0.26, h * 0.13, k('porcelain', '#f2f1ec'), lw * 0.6); circ(ctx, 0, h * 0.16, h * 0.32, null, lw * 1.6); lines(ctx, [[-h * 0.32, h * 0.16, h * 0.32, h * 0.16]], lw); circ(ctx, 0, h * 0.16, h * 0.08, k('dark', C.dark), lw * 0.5);
  } },
  { key: 'locobox', label: 'Steam engine controls', group: 'Vehicles', w: 1.2, h: 0.5, col: '#33383c', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h * 0.7, col, lw, h * 0.1); rect(ctx, -w * 0.16, h * 0.02, w * 0.32, h * 0.3, k('fire', C.fire), lw, 2); for (const x of [-0.34, -0.22, 0.22, 0.34]) circ(ctx, x * w, -h * 0.2, h * 0.12, k('gold', C.gold), lw * 0.6);
  } },
  { key: 'coalheap', label: 'Coal', group: 'Vehicles', w: 1, h: 1, col: '#2c2d30', draw(ctx, w, h, col, lw, k) {
    ell(ctx, 0, 0, w / 2, h / 2, col, lw); for (const [x, y, r] of [[-0.2, -0.15, 0.12], [0.1, -0.24, 0.1], [0.22, 0.06, 0.13], [-0.08, 0.1, 0.12], [-0.26, 0.2, 0.09], [0.08, 0.28, 0.1]]) circ(ctx, x * w, y * h, r * Math.min(w, h), k('dark', '#1c1d20'), lw * 0.6);
  } },
  { key: 'luggage', label: 'Luggage', group: 'Vehicles', w: 0.7, h: 0.5, col: '#7a4a2c', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w * 0.48, -h * 0.46, w * 0.6, h * 0.5, col, lw, 2); rect(ctx, -w * 0.1, -h * 0.02, w * 0.56, h * 0.46, k('leather', '#4f3a2a'), lw, 2); rect(ctx, w * 0.18, -h * 0.42, w * 0.28, h * 0.34, k('cloth', C.cloth), lw, 3); lines(ctx, [[-w * 0.34, -h * 0.46, -w * 0.34, h * 0.04], [0, -h * 0.46, 0, h * 0.04]], lw * 0.7);
  } },
  { key: 'grabpole', label: 'Pole to hold', group: 'Vehicles', w: 0.25, h: 0.25, col: '#c9a227', draw(ctx, w, h, col, lw) { circ(ctx, 0, 0, w * 0.4, null, lw * 0.6); circ(ctx, 0, 0, w * 0.2, col, lw); } },
  { key: 'burner', label: 'Balloon burner', group: 'Vehicles', w: 0.5, h: 0.5, col: '#c8472f', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.46, col, lw); circ(ctx, 0, 0, w * 0.3, k('metal', C.metal), lw * 0.8); circ(ctx, 0, 0, w * 0.15, k('fire', C.fire), lw * 0.6);
  } },
  { key: 'periscope', label: 'Periscope', group: 'Vehicles', w: 0.55, h: 0.55, col: '#8d979f', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.44, k('dark', C.dark), lw); circ(ctx, 0, 0, w * 0.22, col, lw); rect(ctx, -w * 0.46, -h * 0.06, w * 0.92, h * 0.12, k('gold', C.gold), lw * 0.7, 2);
  } },

  // ── Nature & cave ──
  { key: 'boulder', label: 'Boulder', group: 'Nature & cave', w: 1.2, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    poly(ctx, [[-w * 0.5, -h * 0.05], [-w * 0.3, -h * 0.45], [w * 0.15, -h * 0.5], [w * 0.5, -h * 0.15], [w * 0.4, h * 0.4], [-w * 0.1, h * 0.5], [-w * 0.45, h * 0.3]], col, lw);
    lines(ctx, [[-w * 0.15, -h * 0.2, w * 0.1, h * 0.05]], lw * 0.5);
  } },
  { key: 'stalagmite', label: 'Stalagmite', group: 'Nature & cave', w: 0.8, h: 0.8, col: '#b8afa2', draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, w * 0.05, -h * 0.05, w * 0.25, k('tip', '#d4ccc0'), lw * 0.5); circ(ctx, w * 0.08, -h * 0.08, w * 0.08, k('tip', '#ece6dc'), lw * 0.3);
  } },
  { key: 'stalagmites', label: 'Group of stalagmites', group: 'Nature & cave', w: 1.3, h: 1.1, col: '#b8afa2', draw(ctx, w, h, col, lw, k) {
    for (const [x, y, r] of [[-0.26, 0.17, 0.2], [0.27, 0.12, 0.2], [0.2, -0.26, 0.2], [-0.16, -0.27, 0.18], [0, 0, 0.27]]) { circ(ctx, x * w, y * h, r * Math.min(w, h), col, lw * 0.8); circ(ctx, x * w, y * h, r * Math.min(w, h) * 0.4, '#d4ccc0', lw * 0.4); }
  } },
  { key: 'rock_column', label: 'Rock column, floor to ceiling', group: 'Nature & cave', w: 0.7, h: 0.7, col: '#a89f91', draw(ctx, w, h, col, lw, k) {
    poly(ctx, Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU2, q = 0.46 + Math.sin(a * 5) * 0.035; return [Math.cos(a) * w * q, Math.sin(a) * h * q]; }), col, lw * 1.3); ell(ctx, 0, 0, w * 0.27, h * 0.27, null, lw * 0.6);
  } },
  { key: 'rock_columns', label: 'Joined rock columns', group: 'Nature & cave', w: 1.7, h: 1, col: '#a89f91', draw(ctx, w, h, col, lw, k) {
    for (const [x, y, r] of [[0.37, -0.2, 0.1], [0.2, 0.08, 0.18], [-0.24, -0.04, 0.24]]) { ell(ctx, x * w, y * h, r * w, Math.min(h * 0.46, r * w * 1.1), col, lw * 1.2); ell(ctx, x * w, y * h, r * w * 0.55, Math.min(h * 0.26, r * w * 0.6), null, lw * 0.5); }
  } },
  { key: 'stalactite', label: 'Stalactite', group: 'Nature & cave', w: 0.4, h: 0.4, col: '#c4bbae', draw: overhead((ctx, w, h, col, lw, k) => { circ(ctx, 0, 0, w * 0.46, col, lw); circ(ctx, 0, 0, w * 0.12, '#ece6dc', lw * 0.4); }) },
  { key: 'stalactites', label: 'Cluster of stalactites', group: 'Nature & cave', w: 1, h: 0.9, col: '#c4bbae', draw: overhead((ctx, w, h, col, lw, k) => {
    for (const [x, y, r] of [[-0.26, 0.17, 0.15], [0.27, 0.12, 0.14], [0.2, -0.24, 0.14], [-0.13, -0.27, 0.13], [0, 0, 0.2]]) { circ(ctx, x * w, y * h, r * Math.min(w, h), col, lw * 0.8); circ(ctx, x * w, y * h, r * Math.min(w, h) * 0.25, '#ece6dc', lw * 0.3); }
  }) },
  { key: 'rock_curtain', label: 'Curtain of flowstone', group: 'Nature & cave', w: 1.5, h: 0.35, col: '#c9b79c', draw: overhead((ctx, w, h, col, lw, k) => {
    const at = (t, s) => [(t - 0.5) * w, Math.sin((t - 0.5) * 13) * h * 0.24 + Math.sin((t - 0.5) * 5 + 1) * h * 0.14 + s * h * 0.12], T = Array.from({ length: 31 }, (_, i) => i / 30); poly(ctx, [...T.map((t) => at(t, -1)), ...T.reverse().map((t) => at(t, 1))], col, lw);
  }) },
  { key: 'mushrooms', label: 'Mushrooms', group: 'Nature & cave', w: 1, h: 1, col: '#b0527a', draw(ctx, w, h, col, lw, k) {
    circ(ctx, -w * 0.2, -h * 0.15, w * 0.2, col, lw); circ(ctx, w * 0.22, 0, w * 0.16, col, lw); circ(ctx, -w * 0.05, h * 0.25, w * 0.13, col, lw);
  } },
  { key: 'tree', label: 'Tree', group: 'Nature & cave', w: 2, h: 2, col: C.leaf, draw(ctx, w, h, col, lw, k) {
    star(ctx, 0, 0, w / 2, 9, col, lw); circ(ctx, 0, 0, w * 0.1, k('dark', C.dark), lw * 0.5);
  } },
  { key: 'bush', label: 'Bush', group: 'Nature & cave', w: 1, h: 1, col: '#6f9a55', draw(ctx, w, h, col, lw, k) {
    circ(ctx, -w * 0.15, 0, w * 0.3, col, lw); circ(ctx, w * 0.18, -h * 0.1, w * 0.28, col, lw); circ(ctx, w * 0.05, h * 0.2, w * 0.26, col, lw);
  } },
  { key: 'pool', label: 'Pool', group: 'Nature & cave', w: 2, h: 1.5, col: C.water, draw(ctx, w, h, col, lw, k) {
    ell(ctx, 0, 0, w / 2, h / 2, col, lw); ell(ctx, -w * 0.1, -h * 0.05, w * 0.25, h * 0.15, null, lw * 0.4);
  } },
  { key: 'rubble', label: 'Rubble', group: 'Nature & cave', w: 1.2, h: 1, col: C.stone, draw(ctx, w, h, col, lw, k) {
    const pts = [[-0.3, -0.2, 0.18], [0.15, -0.25, 0.14], [0.3, 0.15, 0.17], [-0.15, 0.25, 0.15], [0.02, 0.02, 0.1]];
    for (const [x, y, r] of pts) circ(ctx, x * w, y * h, r * w, col, lw * 0.7);
  } },

  // ── Garden & landscape ──
  { key: 'flower_bed', label: 'Flower bed', group: 'Garden & landscape', w: 2, h: 1, col: C.soil, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, h * 0.3);
    const blooms = [k('bloom', C.bloom), k('petal', C.petal), '#e8e3f2', k('bloom', C.bloom)];
    for (let i = 0; i < 7; i++) {
      const x = -w * 0.4 + (i * w * 0.8) / 6, y = (i % 2 ? 0.18 : -0.18) * h;
      circ(ctx, x, y, h * 0.16, k('leaf', C.leaf), lw * 0.4); circ(ctx, x, y, h * 0.08, blooms[i % 4], lw * 0.3);
    }
  } },
  { key: 'flowers', label: 'Flowers', group: 'Garden & landscape', w: 1, h: 1, col: C.bloom, draw(ctx, w, h, col, lw, k) {
    const pts = [[-0.22, -0.2], [0.2, -0.15], [0, 0.18], [-0.25, 0.22], [0.25, 0.25]];
    for (const [x, y] of pts) circ(ctx, x * w, y * h, w * 0.17, k('leaf', C.leaf), lw * 0.4);
    pts.forEach(([x, y], i) => star(ctx, x * w, y * h, w * 0.12, 5, i % 2 ? k('petal', C.petal) : col, lw * 0.3));
  } },
  { key: 'rose_bush', label: 'Rose bush', group: 'Garden & landscape', w: 1, h: 1, col: C.bloom, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.46, k('leaf', '#4f7d43'), lw);
    for (const [x, y] of [[-0.18, -0.15], [0.17, -0.1], [0, 0.18], [0.05, -0.02]]) circ(ctx, x * w, y * h, w * 0.1, col, lw * 0.4);
  } },
  { key: 'hedge', label: 'Hedge', group: 'Garden & landscape', w: 3, h: 0.8, col: '#4f7d43', draw(ctx, w, h, col, lw) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw, h * 0.45);
    const segs = []; for (let i = 1; i < 6; i++) { const x = -w / 2 + (w * i) / 6; segs.push([x, -h * 0.25, x + h * 0.15, h * 0.2]); }
    lines(ctx, segs, lw * 0.5);
  } },
  { key: 'topiary', label: 'Topiary', group: 'Garden & landscape', w: 1, h: 1, col: '#4f7d43', draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w * 0.42, -h * 0.42, w * 0.84, h * 0.84, k('stone', C.stone), lw, 2);
    circ(ctx, 0, 0, w * 0.34, col, lw); circ(ctx, -w * 0.08, -h * 0.08, w * 0.1, 'rgba(255,255,255,0.18)', lw * 0.2);
  } },
  { key: 'veg_patch', label: 'Vegetable patch', group: 'Garden & landscape', w: 2, h: 2, col: C.soil, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, k('wood', C.wood), lw);
    rect(ctx, -w / 2 + lw * 3, -h / 2 + lw * 3, w - lw * 6, h - lw * 6, col, lw * 0.5);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) circ(ctx, -w * 0.36 + (i * w * 0.72) / 4, -h * 0.33 + (r * h * 0.66) / 3, w * 0.06, k('leaf', C.leaf), lw * 0.3);
  } },
  { key: 'planter', label: 'Herb planter', group: 'Garden & landscape', w: 1.5, h: 0.6, col: C.wood, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); rect(ctx, -w / 2 + lw * 2, -h / 2 + lw * 2, w - lw * 4, h - lw * 4, k('soil', C.soil), lw * 0.4);
    for (let i = 0; i < 4; i++) star(ctx, -w * 0.33 + i * w * 0.22, 0, h * 0.28, 6, k('leaf', C.moss), lw * 0.3);
  } },
  { key: 'stepping_stones', label: 'Stepping stones', group: 'Garden & landscape', w: 1, h: 3, col: C.stone, draw(ctx, w, h, col, lw) {
    for (let i = 0; i < 4; i++) ell(ctx, (i % 2 ? 0.12 : -0.12) * w, -h * 0.375 + (i * h) / 4, w * 0.34, h * 0.09, col, lw * 0.7);
  } },
  { key: 'gravel_path', label: 'Gravel path', group: 'Garden & landscape', w: 1, h: 3, col: C.gravel, draw(ctx, w, h, col, lw) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw * 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 40; i++) { const x = (((i * 37) % 100) / 100 - 0.5) * w * 0.9, y = (((i * 61) % 100) / 100 - 0.5) * h * 0.95; ctx.fillRect(x, y, lw * 0.9, lw * 0.9); }
  } },
  { key: 'fountain', label: 'Fountain', group: 'Garden & landscape', w: 2, h: 2, col: C.stone, draw(ctx, w, h, col, lw, k) {
    poly(ctx, [...Array(8)].map((_, i) => [Math.cos((i * Math.PI) / 4 + Math.PI / 8) * w / 2, Math.sin((i * Math.PI) / 4 + Math.PI / 8) * h / 2]), col, lw);
    circ(ctx, 0, 0, w * 0.4, k('water', C.water), lw * 0.6);
    circ(ctx, 0, 0, w * 0.13, col, lw * 0.6); circ(ctx, 0, 0, w * 0.05, k('water', C.water), lw * 0.3);
  } },
  { key: 'birdbath', label: 'Birdbath', group: 'Garden & landscape', w: 0.8, h: 0.8, col: C.stone, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.32, k('water', C.water), lw * 0.5);
  } },
  { key: 'arbor', label: 'Arbor or trellis', group: 'Garden & landscape', w: 2, h: 1, col: C.light, draw(ctx, w, h, col, lw, k) {
    for (const x of [-w * 0.42, w * 0.42]) for (const y of [-h * 0.38, h * 0.38]) rect(ctx, x - w * 0.05, y - h * 0.08, w * 0.1, h * 0.16, k('wood', C.wood), lw * 0.6);
    const segs = []; for (let i = 0; i < 6; i++) { const x = -w * 0.42 + (i * w * 0.84) / 5; segs.push([x, -h * 0.45, x, h * 0.45]); }
    lines(ctx, segs, lw * 0.9, col);
    star(ctx, -w * 0.2, 0, h * 0.3, 7, k('leaf', C.leaf), lw * 0.3); star(ctx, w * 0.22, 0.05 * h, h * 0.26, 7, k('leaf', C.leaf), lw * 0.3);
  } },
  { key: 'pine', label: 'Pine tree', group: 'Garden & landscape', w: 2, h: 2, col: '#3f6b45', draw(ctx, w, h, col, lw, k) {
    star(ctx, 0, 0, w / 2, 12, col, lw); star(ctx, 0, 0, w * 0.32, 10, '#4f8155', lw * 0.6); circ(ctx, 0, 0, w * 0.07, k('bark', C.bark), lw * 0.4);
  } },
  { key: 'fruit_tree', label: 'Fruit tree', group: 'Garden & landscape', w: 2, h: 2, col: C.leaf, draw(ctx, w, h, col, lw, k) {
    circ(ctx, 0, 0, w * 0.46, col, lw);
    for (const [x, y] of [[-0.2, -0.15], [0.18, -0.2], [0.05, 0.2], [-0.22, 0.15], [0.25, 0.1]]) circ(ctx, x * w, y * h, w * 0.05, k('fruit', '#c8372d'), lw * 0.3);
  } },
  { key: 'willow', label: 'Willow', group: 'Garden & landscape', w: 2.5, h: 2.5, col: '#7fa35a', draw(ctx, w, h, col, lw) {
    circ(ctx, 0, 0, w * 0.47, col, lw);
    const segs = []; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; segs.push([Math.cos(a) * w * 0.12, Math.sin(a) * h * 0.12, Math.cos(a + 0.2) * w * 0.44, Math.sin(a + 0.2) * h * 0.44]); }
    lines(ctx, segs, lw * 0.5, '#4f6b3a');
  } },
  { key: 'palm', label: 'Palm tree', group: 'Garden & landscape', w: 2, h: 2, col: '#5f8f4e', draw(ctx, w, h, col, lw, k) {
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      ctx.save(); ctx.rotate(a); ell(ctx, w * 0.25, 0, w * 0.25, h * 0.07, col, lw * 0.6); ctx.restore();
    }
    circ(ctx, 0, 0, w * 0.07, k('bark', C.bark), lw * 0.5);
  } },
  { key: 'lily_pond', label: 'Lily pond', group: 'Garden & landscape', w: 2, h: 1.5, col: C.water, draw(ctx, w, h, col, lw, k) {
    ell(ctx, 0, 0, w / 2, h / 2, k('stone', C.stone), lw); ell(ctx, 0, 0, w * 0.44, h * 0.42, col, lw * 0.6);
    for (const [x, y] of [[-0.18, -0.1], [0.15, 0.12], [0.05, -0.15]]) circ(ctx, x * w, y * h, w * 0.07, k('leaf', C.leaf), lw * 0.3);
    circ(ctx, -0.18 * w, -0.1 * h, w * 0.025, k('bloom', '#f2a0c0'), lw * 0.2);
  } },
  { key: 'beehive', label: 'Beehive', group: 'Garden & landscape', w: 0.8, h: 0.8, col: C.straw, draw(ctx, w, h, col, lw) {
    circ(ctx, 0, 0, w / 2, col, lw); circ(ctx, 0, 0, w * 0.34, null, lw * 0.6); circ(ctx, 0, 0, w * 0.17, null, lw * 0.6);
  } },
  { key: 'garden_bench', label: 'Garden bench', group: 'Garden & landscape', w: 2, h: 0.6, col: C.light, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h * 0.3, k('metal', '#3a3d42'), lw * 0.7, 1.5);
    rect(ctx, -w / 2, -h * 0.15, w, h * 0.65, col, lw, 1.5); planks(ctx, -w / 2, -h * 0.15, w, h * 0.65, 3, lw);
  } },

  // ── Stairs & levels (can lead to another floor) ──
  { key: 'stage', label: 'Raised floor or stage', group: 'Stairs & levels', w: 2.4, h: 1.8, col: C.light, draw(ctx, w, h, col, lw, k, item) {
    const g = stageOn(item, 'stage', w, h), { x0, x1, z0, z1 } = g.L.deck, X = (v) => v * g.k, side = k('wood', C.wood); k('metal', C.metal);
    for (const f of g.L.flights) for (let i = g.L.n; i >= 1; i--) { const far = X((f.run * i) / g.L.n), wide = X(f.wide); if (f.dz) rect(ctx, X(f.x) - wide / 2, f.dz > 0 ? X(f.z) : X(f.z) - far, wide, far, i % 2 ? side : col, lw * 0.6); else rect(ctx, f.dx > 0 ? X(f.x) : X(f.x) - far, X(f.z) - wide / 2, far, wide, i % 2 ? side : col, lw * 0.6); }
    rect(ctx, X(x0), X(z0), X(x1 - x0), X(z1 - z0), col, lw * 1.3); planks(ctx, X(x0), X(z0), X(x1 - x0), X(z1 - z0), Math.max(3, Math.round((z1 - z0) / 0.3)), lw * 0.5); if (item?.d3?.ra) rails(ctx, g, k, lw, railCol(item));
  } },
  { key: 'stage_round', label: 'Round stage', group: 'Stairs & levels', w: 2.4, h: 2.4, col: C.light, draw(ctx, w, h, col, lw, k, item) { roundStage(ctx, stageOn(item, 'stage_round', w, h), col, lw, k, item); } },
  { key: 'stage_half', label: 'Half-round stage', group: 'Stairs & levels', w: 2.8, h: 1.5, col: C.light, draw(ctx, w, h, col, lw, k, item) { roundStage(ctx, stageOn(item, 'stage_half', w, h), col, lw, k, item); } },
  { key: 'stairs', label: 'Stairs', group: 'Stairs & levels', w: 1, h: 3, col: C.light, link: true, draw(ctx, w, h, col, lw, k, item) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw);
    const n = Math.max(4, Math.round(h * 2.2 / w * 2)), own = railCol(item);
    const segs = []; for (let i = 1; i < n; i++) segs.push([-w / 2, -h / 2 + (h * i) / n, w / 2, -h / 2 + (h * i) / n]);
    lines(ctx, segs, lw * 0.7); if (own) lines(ctx, [-1, 1].map((q) => [q * w * 0.46, -h / 2, q * w * 0.46, h / 2]), lw * 2.4, own);
  } },
  { key: 'stairs_spiral', label: 'Spiral stairs', group: 'Stairs & levels', w: 2, h: 2, col: C.stone, link: true, draw(ctx, w, h, col, lw, k, item) {
    circ(ctx, 0, 0, w / 2, col, lw);
    const segs = []; for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; segs.push([Math.cos(a) * w * 0.1, Math.sin(a) * h * 0.1, Math.cos(a) * w / 2, Math.sin(a) * h / 2]); }
    lines(ctx, segs, lw * 0.6); circ(ctx, 0, 0, w * 0.1, k('dark', C.dark), lw * 0.6); const own = railCol(item); if (own) lines(ctx, Array.from({ length: 36 }, (_, i) => [i, i + 1].flatMap((n) => [Math.cos(n * TAU2 / 36) * w * 0.465, Math.sin(n * TAU2 / 36) * h * 0.465])), lw * 2.4, own);
    if (item?.to && w >= 16) leads(ctx, Array.from({ length: 25 }, (_, i) => { const a = 0.3 + (i / 24) * 5.2; return [Math.cos(a) * w * 0.32 * (item.d3?.mi ? -1 : 1), Math.sin(a) * w * 0.32]; }), item.to, lw, Math.min(9, Math.max(3, w * 0.13))); // round the way they wind
  } },
  { key: 'stairs_winding', label: 'Spiral stairs along the wall', group: 'Stairs & levels', w: 4, h: 4, col: C.stone, link: true, draw: stairsOn('stairs_winding', 'inner') },
  { key: 'stairs_tower', label: 'Stone tower stairs', group: 'Stairs & levels', w: 2.2, h: 2.2, col: C.stone, link: true, draw: stairsOn('stairs_tower', '') },
  { key: 'stairs_curved', label: 'Curved stairs', group: 'Stairs & levels', w: 2.6, h: 2.6, col: C.stone, link: true, draw: stairsOn('stairs_curved', 'both') },
  { key: 'stairs_stone', label: 'Stone steps', group: 'Stairs & levels', w: 1.3, h: 3.2, col: C.stone, link: true, draw: stairsOn('stairs_stone', '') },
  { key: 'stairs_corner', label: 'Corner stairs', group: 'Stairs & levels', w: 2.6, h: 2.6, col: C.light, link: true, draw: stairsOn('stairs_corner', '') },
  { key: 'stairs_turn', label: 'Stairs that turn back', group: 'Stairs & levels', w: 2.2, h: 3, col: C.light, link: true, draw: stairsOn('stairs_turn', '') },
  { key: 'stairs_grand', label: 'Grand staircase', group: 'Stairs & levels', w: 2.6, h: 3.8, col: '#cfc8ba', link: true, draw: stairsOn('stairs_grand', 'stone', true) },
  { key: 'stairs_split', label: 'Grand staircase, two ways up', group: 'Stairs & levels', w: 5, h: 3.6, col: '#cfc8ba', link: true, draw: stairsOn('stairs_split', 'stone', true) },
  { key: 'stairs_ship', label: 'Steep ship’s stairs', group: 'Stairs & levels', w: 0.8, h: 1.6, col: C.light, link: true, draw: stairsOn('stairs_ship', '') },
  { key: 'stairs_glow', label: 'Floating steps of light (sci-fi)', group: 'Stairs & levels', w: 1.1, h: 3.2, col: '#e8edf2', link: true, draw: sciStairsOn('stairs_glow') },
  { key: 'stairs_glowturn', label: 'Steps of light that turn back (sci-fi)', group: 'Stairs & levels', w: 2.2, h: 3, col: '#e8edf2', link: true, draw: sciStairsOn('stairs_glowturn') },
  { key: 'stairs_glowcurve', label: 'Curved steps of light (sci-fi)', group: 'Stairs & levels', w: 2.6, h: 2.6, col: '#e8edf2', link: true, draw: sciStairsOn('stairs_glowcurve') },
  { key: 'stairs_helix', label: 'Spiral stairs round a column of light (sci-fi)', group: 'Stairs & levels', w: 2.2, h: 2.2, col: '#e8edf2', link: true, draw: sciStairsOn('stairs_helix') },
  { key: 'stairs_glass', label: 'Glass stairs (sci-fi)', group: 'Stairs & levels', w: 1.1, h: 3.2, col: '#bfe3ee', link: true, draw: sciStairsOn('stairs_glass') },
  { key: 'stairs_grate', label: 'Metal grating stairs (sci-fi)', group: 'Stairs & levels', w: 1, h: 2.8, col: '#69747f', link: true, draw: sciStairsOn('stairs_grate') },
  { key: 'stairs_moving', label: 'Moving stairs, escalator (sci-fi)', group: 'Stairs & levels', w: 1.1, h: 3.6, col: '#69747f', link: true, draw: sciStairsOn('stairs_moving') },
  ...worldItems({ rect, circ, ell, lines, poly }),
  ...treeItems({ circ, star }),
  ...shopItems({ rect, circ, ell, lines, poly }),
  ...sciItems({ rect, circ, ell, lines, poly }),
  ...townItems({ rect, circ, ell, lines, poly }),
  ...realmItems({ rect, circ, ell, lines, poly }),
  ...farmItems({ rect, circ, ell, lines, poly }),
  ...harbourItems({ rect, circ, ell, lines, poly }),
  ...homeItems({ rect, circ, ell, lines, poly }),
  ...deepItems({ rect, circ, ell, lines, poly }),
  { key: 'stairs_log', label: 'Notched log', group: 'Stairs & levels', w: 0.5, h: 1.4, col: C.bark, link: true, draw(ctx, w, h, col, lw, k) { rect(ctx, -w * 0.3, -h / 2, w * 0.6, h, col, lw, w * 0.2); const c = k('light', C.light); for (let i = 0; i < 6; i++) rect(ctx, -w * 0.3, -h * 0.44 + (h * 0.9 * i) / 6, w * 0.6, h * 0.05, c, lw * 0.5); } },
  { key: 'ladder_rope', label: 'Rope ladder', group: 'Stairs & levels', w: 0.6, h: 0.6, col: C.wood, link: true, draw(ctx, w, h, col, lw, k) { const c = k('straw', C.straw); for (const y of [-0.3, 0, 0.3]) rect(ctx, -w * 0.42, y * h - h * 0.05, w * 0.84, h * 0.1, col, lw * 0.6); lines(ctx, [[-w * 0.3, -h / 2, -w * 0.3, h / 2], [w * 0.3, -h / 2, w * 0.3, h / 2]], lw * 1.6, c); } },
  { key: 'ladder', label: 'Ladder', group: 'Stairs & levels', w: 0.6, h: 1.2, col: C.wood, link: true, draw(ctx, w, h, col, lw, k) {
    lines(ctx, [[-w * 0.35, -h / 2, -w * 0.35, h / 2], [w * 0.35, -h / 2, w * 0.35, h / 2]], lw * 1.3, col);
    const segs = []; for (let i = 1; i < 6; i++) segs.push([-w * 0.35, -h / 2 + (h * i) / 6, w * 0.35, -h / 2 + (h * i) / 6]);
    lines(ctx, segs, lw * 0.9, col);
  } },
  { key: 'trapdoor', label: 'Trapdoor', group: 'Stairs & levels', w: 1, h: 1, col: C.wood, link: true, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw); planks(ctx, -w / 2, -h / 2, w, h, 4, lw); circ(ctx, w * 0.25, 0, w * 0.08, null, lw * 0.8);
  } },
  { key: 'ramp', label: 'Ramp or slope', group: 'Stairs & levels', w: 1.5, h: 3, col: C.stone, link: true, draw(ctx, w, h, col, lw, k) {
    rect(ctx, -w / 2, -h / 2, w, h, col, lw);
    lines(ctx, [[-w / 2, h / 2, 0, -h / 2], [w / 2, h / 2, 0, -h / 2]], lw * 0.5);
  } },
];

// A piece of decor put in while standing in the room (see planSync.js): `d3`
// says what it is. It is drawn like whatever on the plan it is most like, or as
// a plain outline; things on the walls as a thin mark.
const LIKE = {
  armchair: 'chair', highchair: 'chair', stool: 'stool', pouf: 'stool', bench: 'bench', table: 'table', roundtable: 'table_round', sidetable: 'table_round', chest: 'chest', crate: 'crate', barrel: 'barrel', shelfunit: 'bookshelf', case: 'bookshelf',
  palm: 'plant', fern: 'plant', tree: 'plant', cactus: 'plant', flowers: 'plant', candle: 'lamp', candles: 'lamp', candelabra: 'lamp', lantern: 'lamp', floorlamp: 'lamp', tablelamp: 'lamp', orb: 'lamp', torch: 'torch', brazier: 'brazier', banner: 'banner',
  statue: 'statue', bust: 'statue', armour: 'armor_stand', rug: 'rug', roundrug: 'rug',
};
// a table with maps on it, as they lie there
const drawMapTable = (ctx, w, h, col, lw, d) => {
  const W = d.w > 0 ? d.w : 2.2, D = d.dp > 0 ? d.dp : 1.4, k = w / W; if (d.sh === 'round') { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = '#2d2722'; ctx.stroke(); } else rect(ctx, -w / 2, -h / 2, w, h, col, lw, Math.min(w, h) * 0.04);
  for (const q of d.ms?.length ? d.ms : [{ x: 0, y: 0, w: Math.min(W, D * 1.25) * 0.8 }]) { const s = (q.w || 0.6) * k, t = s / 1.25; ctx.save(); ctx.translate((q.x || 0) * k, ((q.y || 0) * h) / D); ctx.rotate(-(q.r || 0)); rect(ctx, -s / 2, -t / 2, s, t, '#e6d3a3', lw * 0.5); rect(ctx, -s * 0.42, -t * 0.4, s * 0.84, t * 0.8, null, lw * 0.4); ctx.beginPath(); ctx.moveTo(-s * 0.28, t * 0.1); ctx.bezierCurveTo(-s * 0.25, -t * 0.35, s * 0.02, -t * 0.28, s * 0.1, -t * 0.2); ctx.bezierCurveTo(s * 0.36, -t * 0.18, s * 0.3, t * 0.25, s * 0.05, t * 0.22); ctx.bezierCurveTo(-s * 0.1, t * 0.34, -s * 0.28, t * 0.3, -s * 0.28, t * 0.1); ctx.strokeStyle = '#7a5326'; ctx.lineWidth = lw * 0.6; ctx.stroke(); ctx.restore(); }
};
// one of your characters, from above: shoulders and a head, facing the bottom of the plan until they are turned
const drawPerson = (ctx, r, lw) => { ctx.lineWidth = lw * 0.7; ctx.strokeStyle = '#2d2722'; ctx.fillStyle = '#8d7bb8'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8cdb0'; ctx.beginPath(); ctx.moveTo(-r * 0.16, r * 0.4); ctx.lineTo(0, r * 0.66); ctx.lineTo(r * 0.16, r * 0.4); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, r * 0.06, r * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
// a living creature from above: its body, head, legs and tail
const drawCreature = (ctx, w, h, lw) => { const L = h / 2, B = Math.min(w / 2, h * 0.17); ctx.lineWidth = lw * 0.7; ctx.strokeStyle = '#2d2722'; ctx.fillStyle = '#a98a63'; for (const [x, y] of [[-1, 0.36], [1, 0.36], [-1, -0.34], [1, -0.34]]) { ctx.beginPath(); ctx.ellipse(x * B * 0.85, y * L, B * 0.3, L * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(0, -L * 0.5); ctx.quadraticCurveTo(B * 0.9, -L * 0.8, 0, -L); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, B, L * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, L * 0.74, B * 0.62, L * 0.26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
const DECOR = {
  key: 'decor', label: 'Decor', group: '', w: 0.5, h: 0.5, col: C.light,
  draw(ctx, w, h, col, lw, k, item) {
    const d = item?.d3 || {}, like = LIKE[d.k] || (/rug/.test(d.k || '') ? 'rug' : null), def = like && ITEMS.find((i) => i.key === like);
    if (def) { def.draw(ctx, w, h, item.color || def.col, lw * 0.8, k); return; }
    if (d.k === 'maptable') { drawMapTable(ctx, w, h, item.color || C.wood, lw * 0.8, d); return; }
    if (d.k === 'creature') { drawCreature(ctx, w, h, lw); return; }
    if (d.k === 'person') { drawPerson(ctx, Math.min(w / 2, h * 0.9), lw); return; }
    if (d.k === 'picture') { rect(ctx, -w / 2, -Math.max(h, lw * 2) / 2, w, Math.max(h, lw * 2), C.gold, lw * 0.6); return; }
    if (d.up) { ctx.save(); ctx.globalAlpha *= 0.55; ctx.setLineDash([lw * 3, lw * 2.5]); rect(ctx, -w / 2, -h / 2, w, h, null, lw * 0.7, Math.min(w, h) * 0.2); ctx.restore(); return; } // it hangs overhead
    ctx.save(); ctx.globalAlpha *= 0.85; rect(ctx, -w / 2, -h / 2, w, h, col, lw * 0.7, Math.min(w, h) * 0.2); ctx.restore();
  },
};
export const itemDef = (key) => (key === 'decor' ? DECOR : ITEMS.find((i) => i.key === key) || ITEMS[0]);
// How big one is when it is new, in metres, on the plan and in the 3D room alike. The first furniture is listed
// in metres (a bed is 1 by 2); everything else, and what is outdoors or climbed, in squares of the usual plan (5 ft).
const IN_METRES = new Set(['Furniture', 'Kitchen & hearth', 'Tavern & storage', 'Temple & hall', 'Castle & dungeon']), ALSO_METRES = new Set(['hammock', 'flightseat']);
export const realSize = (key) => { const D = itemDef(key), k = IN_METRES.has(D.group) || ALSO_METRES.has(key) ? 1 : 1.524; return [D.w, D.h].map((v) => Math.round(v * k * 1000) / 1000); };
export const itemName = (it) => it.label || (it.kind === 'decor' ? it.d3?.n || it.d3?.nm || (it.d3?.k === 'maptable' ? 'Map table' : DECOR.label) : itemDef(it.kind).label);

// The parts of an item that can be coloured: 'main', then each named part
// its drawing uses, with their usual colours.
const PART_LABELS = {
  ...TOWN_LABELS, ...SHOP_LABELS, ...SCI_LABELS, ...REALM_LABELS, ...FARM_LABELS, ...HARBOUR_LABELS, ...DEEP_LABELS, ...HOME_LABELS,
  main: 'Main', wood: 'Wood', light: 'Light wood', dark: 'Dark wood', cloth: 'Cloth', linen: 'Linen', stone: 'Stone',
  metal: 'Metal', gold: 'Gold', fire: 'Fire', water: 'Water', leaf: 'Leaves', straw: 'Straw', hearth: 'Hearth',
  porcelain: 'Porcelain', carving: 'Carving', brew: 'Brew', plinth: 'Plinth', back: 'Back', steel: 'Steel', pot: 'Pot',
  flame: 'Flame', depths: 'Depths', tip: 'Tip', 'stone top': 'Stone top', beam: 'Lights',
  ...WORLD_LABELS, soil: 'Soil', bloom: 'Blooms', petal: 'Petals', bark: 'Trunk', fruit: 'Fruit', ...TREE_LABELS,
};
export const partLabel = (key) => PART_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
const partsCache = new Map();
export function itemParts(kind) {
  if (partsCache.has(kind)) return partsCache.get(kind);
  const def = itemDef(kind);
  const found = [{ key: 'main', col: def.col }];
  const k = (part, col) => { if (!found.some((f) => f.key === part)) found.push({ key: part, col }); return col; };
  try {
    const cv = document.createElement('canvas');
    cv.width = 8; cv.height = 8;
    def.draw(cv.getContext('2d'), 40, 40, def.col, 1, k);
  } catch { /* drawing only to find the parts */ }
  partsCache.set(kind, found);
  return found;
}
export const isLink = (item) => !!itemDef(item.kind).link;
// The ways stairs lead: to 'up', 'down' or 'both'.
export const linkDirs = (item) => (item.to === 'both' ? ['up', 'down'] : [item.to || (item.kind === 'trapdoor' ? 'down' : 'up')]);

// Draw an item ({ kind, x, y, w, h, rot, color }) at c pixels per square.
// faded: drawn faintly (stairs arriving from another floor).
export function drawItem(ctx, item, c, { faded = false, label = null, linked = false, floorCol = null, hues = null } = {}) { // hues: the usual colours of its parts here, where they are not its own
  const def = itemDef(item.kind); if (floorCol) item = { ...item, color: floorCol };
  const w = (item.w || def.w) * c, h = (item.h || def.h) * c;
  const lw = Math.max(0.8, Math.min(2.2, c * 0.06));
  ctx.save();
  ctx.translate(item.x * c, item.y * c);
  ctx.rotate(((item.rot || 0) * Math.PI) / 180);
  if (faded) ctx.globalAlpha *= 0.4;
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  const k = (part, col) => item.colors?.[part] || hues?.[part] || col;
  def.draw(ctx, w, h, item.color || hues?.main || def.col, lw, k, item);
  // Stairs say which way they go: an arrow pointing up the stairs.
  if (def.link && item.to && c >= 8 && !isPathed(item.kind) && item.kind !== 'stairs_spiral') {
    const dir = item.to === 'down' ? 1 : -1;
    const L = Math.min(h * 0.32, c * 0.9);
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(0, -dir * L); ctx.lineTo(0, dir * L * 0.6); ctx.stroke();
    for (const s of item.to === 'both' ? [dir, -dir] : [dir]) { ctx.beginPath(); ctx.moveTo(0, s * L); ctx.lineTo(-L * 0.35, s * L * 0.45); ctx.lineTo(L * 0.35, s * L * 0.45); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
  // linked to a lore card: a small book mark at its corner
  if (linked && !faded) {
    const r = Math.max(4, Math.min(8, c * 0.18));
    ctx.save();
    ctx.fillStyle = '#6d3f99'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.25);
    const mx = item.x * c + Math.max(w, h) * 0.45, my = item.y * c - Math.max(w, h) * 0.45;
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineWidth = Math.max(0.8, r * 0.18);
    ctx.beginPath(); ctx.moveTo(mx, my - r * 0.45); ctx.lineTo(mx, my + r * 0.45); ctx.moveTo(mx - r * 0.5, my - r * 0.3); ctx.lineTo(mx, my - r * 0.45); ctx.lineTo(mx + r * 0.5, my - r * 0.3); ctx.stroke();
    ctx.restore();
  }
  if (label && c >= 10) {
    ctx.save();
    ctx.font = `600 ${Math.max(9, Math.min(13, c * 0.35))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239, 230, 210, 0.95)'; ctx.fillStyle = INK;
    const y = item.y * c + Math.max(w, h) / 2 + 2;
    ctx.strokeText(label, item.x * c, y); ctx.fillText(label, item.x * c, y);
    ctx.restore();
  }
}

// Is plan point p on the item?
export function hitItem(item, p) {
  const def = itemDef(item.kind);
  const a = (-(item.rot || 0) * Math.PI) / 180;
  const dx = p[0] - item.x, dy = p[1] - item.y;
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  const w = item.w || def.w, h = item.h || def.h;
  if (item.kind === 'stairs_winding') return onStairs({ q: item.kind, w: w * 1.524, d: h * 1.524, ...item.d3 }, lx * 1.524, ly * 1.524); // what stands in the middle of them can still be picked
  return Math.abs(lx) <= Math.max(w, 0.4) / 2 && Math.abs(ly) <= Math.max(h, 0.4) / 2;
}