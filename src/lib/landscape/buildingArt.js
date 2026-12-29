import * as THREE from 'three';
import { coloursOf, partsOf, seenModel } from './buildings';
import { PART_KEYS, chosenParts, recoloured } from './parts';
import { parseLook } from './planBuilding';
import { loadShapes, shapesReady } from './realShapes';
import { outerOn } from './outerShape';
import { facadeReady, isFacade, isSkin, loadFacade } from './facade';

// Pictures of a building drawn from the very shape that stands on the 3D map: from
// straight above for the flat maps, or from the south-east for lists to choose from.
const SUN = new THREE.Vector3(-0.5, 0.78, -0.38).normalize(), srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
const PLAIN = { glass: '#7f9ea1', clear: '#c9dde2', trim: '#ffffff', inside: '#ffffff' }, SKIP = new Set(['pole', 'flag', 'soil']);

// → { canvas, cx, cy (where its middle is, in pixels) }, px: pixels to a metre
function render(map, look, px, yaw, pitch) {
  const l = parseLook(look), m = seenModel(map, l), usual = coloursOf(map), hue = { walls: l.wall || usual.wall, roof: l.roof || usual.roof }, want = m.outer ? null : chosenParts(l, map.hues), plain = want && partsOf(map, l).parts, over = (k) => hue[k] || (k === 'glass' && map.building_type === 'ship' ? '#e9d9a8' : PLAIN[k]) || '#ffffff';
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), parts = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [k, g] of Object.entries(m.geo)) {
    if (m.outer ? !isSkin(k) : SKIP.has(k) || (k === 'inside' && m.geo.roof && !map.airy)) continue; const a = g.attributes.position.array, n = a.length / 3, v = new Float32Array(a.length);
    for (let i = 0; i < n; i++) { const x = a[i * 3], y = Math.max(a[i * 3 + 1], m.sink || 0) - (m.sink || 0), z = a[i * 3 + 2], u = x * ca - z * sa, w = x * sa + z * ca, sx = u * px, sy = (w * sp - y * cp) * px; v[i * 3] = sx; v[i * 3 + 1] = sy; v[i * 3 + 2] = y * sp + w * cp; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    parts.push({ v, a, c: g.userData.art || recoloured(g, want, plain, { over: over(k) }).array, hue: new THREE.Color(over(k)) });
  }
  const W = Math.max(1, Math.ceil(x1 - x0) + 4), H = Math.max(1, Math.ceil(y1 - y0) + 4), ox = 2 - x0, oy = 2 - y0, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; if (!parts.length) return { canvas, cx: 0, cy: 0 };
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(W, H), deep = new Float32Array(W * H).fill(-1e9), A = new THREE.Vector3(), B = new THREE.Vector3();
  for (const { v, a, c, hue: q } of parts) for (let i = 0; i < v.length; i += 9) {
    const ax = v[i] + ox, ay = v[i + 1] + oy, bx = v[i + 3] + ox, by = v[i + 4] + oy, dx = v[i + 6] + ox, dy = v[i + 7] + oy, area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
    A.set(a[i + 3] - a[i], a[i + 4] - a[i + 1], a[i + 5] - a[i + 2]); B.set(a[i + 6] - a[i], a[i + 7] - a[i + 1], a[i + 8] - a[i + 2]); A.cross(B).normalize(); if (A.y * sp + (A.x * sa + A.z * ca) * cp < 0) A.negate();
    const lit = 0.42 + 0.72 * Math.max(0, A.dot(SUN)), rgb = [q.r * c[i] * lit, q.g * c[i + 1] * lit, q.b * c[i + 2] * lit].map(srgb);
    const xa = Math.max(0, Math.floor(Math.min(ax, bx, dx))), xb = Math.min(W - 1, Math.ceil(Math.max(ax, bx, dx))), ya = Math.max(0, Math.floor(Math.min(ay, by, dy))), yb = Math.min(H - 1, Math.ceil(Math.max(ay, by, dy)));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const X = x + 0.5, Y = y + 0.5, s = ((X - ax) * (dy - ay) - (dx - ax) * (Y - ay)) / area, t = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / area; if (s < 0 || t < 0 || s + t > 1) continue;
      const d = v[i + 2] * (1 - s - t) + v[i + 5] * s + v[i + 8] * t, o = y * W + x; if (d <= deep[o]) continue; deep[o] = d; img.data[o * 4] = rgb[0]; img.data[o * 4 + 1] = rgb[1]; img.data[o * 4 + 2] = rgb[2]; img.data[o * 4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0); return { canvas, cx: ox, cy: oy };
}
const outdoors = (m) => m?.building_type === 'dock' || !!m?.yards || !!m?.airy;
const cache = new Map(), keep = (key, make) => { let v = cache.get(key); if (v) { cache.delete(key); cache.set(key, v); return v; } v = make(); cache.set(key, v); while (cache.size > 700) cache.delete(cache.keys().next().value); return v; };
// a ready-made building with an outside of the person's own (a floorplan is drawn on flat maps by its rooms)
export const ownFace = (map, look = null) => { const o = map?.shell ? outerOn(look, map.canvas_data) : null; return isFacade(o) ? o : null; };
const keyOf = (map, l) => `${map.id}|${map.updated_date || ''}|${(map.canvas_data || '').length}|${l.wall}|${l.roof}|${PART_KEYS.map((k) => l[k] || '').join()}|${l.boats ? JSON.stringify(l.boats) : ''}|${l.inner}${outdoors(map) && shapesReady() ? '|real' : ''}${ownFace(map, l) ? `|${JSON.stringify(ownFace(map, l))}|${!!facadeReady(ownFace(map, l))}` : ''}`;
// boats, docks and what stands in the yard of a ready-made building are drawn as they really are once their shapes have been fetched: → true if they have only just been
export const readyFor = async (maps) => { const faces = maps.map((m) => ownFace(m)).filter((o) => o && !facadeReady(o)), [real, ...own] = await Promise.all([!shapesReady() && maps.some(outdoors) && loadShapes(), ...faces.map((o) => loadFacade(o).catch(() => false))]); return !!real || own.some(Boolean); };

const PX = 12; // pixels to a metre, kept sharp when the map is drawn at twice its size
// Draws it on a flat map, seen from above. unit: how much of the map is a metre
export function drawBuilding(ctx, map, look, x, y, unit, { alpha = 1 } = {}) {
  const l = parseLook(look), art = keep(`top|${keyOf(map, l)}`, () => render(map, l, PX, 0, Math.PI / 2)), k = (unit * l.size) / PX; if (!art.canvas.width) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate((l.turn * Math.PI) / 180); ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'rgba(15,20,10,0.5)'; ctx.shadowBlur = 5; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 5; ctx.drawImage(art.canvas, -art.cx, -art.cy); ctx.restore();
}
// how much of the ground it covers, in metres: { width, depth }
export const footprint = (map, look) => { const l = parseLook(look), m = seenModel(map, l); return { width: m.width * l.size, depth: m.depth * l.size }; };
// a small picture of it, for choosing: → data URL
export const pictureOf = (map, look, side = 72) => { const l = parseLook(look); return keep(`pic|${side}|${keyOf(map, l)}`, () => { const m = seenModel(map, l), art = render(map, l, (side * 1.7) / Math.max(4, Math.hypot(m.width, m.depth) * 0.92, m.height * 1.15), Math.PI * 0.2, 0.5), c = document.createElement('canvas'); c.width = c.height = side * 2; const x = c.getContext('2d'), k = Math.min(1.15, (side * 1.92) / Math.max(art.canvas.width, art.canvas.height)); x.imageSmoothingQuality = 'high'; x.drawImage(art.canvas, side - (art.canvas.width * k) / 2, side - (art.canvas.height * k) / 2, art.canvas.width * k, art.canvas.height * k); return c.toDataURL(); }); };
