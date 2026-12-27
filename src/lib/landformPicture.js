import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as THREE from 'three';
import LandformGlyph from '@/components/map/LandformGlyph';

// The picture of a landform in a map's style, as a texture for the globe and the flat world: the same one as on the maps.
const SIDE = 96, ROOM = 1.3; // (some of them stick out of their box)
const drawn = new Map(); // what has been drawn so far: key → an image, or a promise of one

function imageOf(type, state, themeId) {
  const key = `${type}|${state || ''}|${themeId}`; if (drawn.has(key)) return drawn.get(key);
  const job = (async () => {
    await Promise.resolve(); // (never in the middle of drawing something else)
    const box = document.createElement('div'), root = createRoot(box); flushSync(() => root.render(React.createElement(LandformGlyph, { type, state, themeId, size: SIDE })));
    const svg = box.querySelector('svg').cloneNode(true); setTimeout(() => root.unmount());
    const over = (32 * (ROOM - 1)) / 2; svg.setAttribute('viewBox', `${-over} ${-over} ${32 * ROOM} ${32 * ROOM}`); svg.setAttribute('width', SIDE * ROOM); svg.setAttribute('height', SIDE * ROOM); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`; await img.decode(); drawn.set(key, img); return img;
  })().catch((err) => { console.warn('landform picture', err); drawn.delete(key); return null; });
  drawn.set(key, job); return job;
}

const INK = { ancient: ['#3a2612', 'rgba(255,250,235,0.9)'], political: ['#2d2a26', 'rgba(255,250,235,0.9)'] };
/**
 * A sprite's material with a landform on it, and its name underneath if it has one of its own.
 * → { mat, size: [w, h] in screen pixels, center: [x, y] of the picture, 0–1 from the bottom left }; onReady once it is drawn
 */
export function landformSprite({ type, state, themeId = 'atlas', name = '', size = 1 }, onReady) {
  const K = 2, G = Math.round(30 * size), P = Math.round(G * ROOM), font = `600 ${Math.round(12 * Math.sqrt(size))}px Georgia, "Times New Roman", serif`, probe = document.createElement('canvas').getContext('2d'); probe.font = font;
  const line = name ? Math.round(16 * Math.sqrt(size)) : 0, w = Math.max(P, name ? Math.ceil(probe.measureText(name).width) + 8 : 0), h = P + line, c = document.createElement('canvas'); c.width = w * K; c.height = h * K;
  const x = c.getContext('2d'); x.scale(K, K); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const paint = (img) => {
    if (img) x.drawImage(img, (w - P) / 2, 0, P, P);
    if (name) { const [ink, halo] = INK[themeId] || ['#ffffff', 'rgba(0,0,0,0.75)']; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = halo; x.strokeText(name, w / 2, P + line / 2 - 2); x.fillStyle = ink; x.fillText(name, w / 2, P + line / 2 - 2); }
    tex.needsUpdate = true; onReady?.();
  };
  const img = imageOf(type, state, themeId); if (img instanceof Promise) img.then(paint); else paint(img);
  return { mat: new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }), size: [w, h], center: [0.5, 1 - P / 2 / h] };
}

/** How large to draw them, against their size on the map: smaller while the whole world is in view. wide: how many pixels their landmass is across */
export const pictureScale = (wide) => Math.max(0.42, Math.min(1, (wide / 800) * 1.5));

/** Which of these have room: [{ id, x, y, r, first }] in screen pixels → a set of ids. Named and larger ones go first. */
export function withRoom(items) {
  const CELL = 48, grid = new Map(), out = new Set();
  for (const it of [...items].sort((a, b) => b.first - a.first || (a.id < b.id ? -1 : 1))) {
    const cx = Math.floor(it.x / CELL), cy = Math.floor(it.y / CELL); let free = true;
    for (let j = -1; j <= 1 && free; j++) for (let i = -1; i <= 1 && free; i++) for (const q of grid.get(`${cx + i},${cy + j}`) || []) if (Math.hypot(q.x - it.x, q.y - it.y) < (q.r + it.r) * 0.62) { free = false; break; }
    if (!free) continue; out.add(it.id); const key = `${cx},${cy}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(it);
  }
  return out;
}
