import * as THREE from 'three';
import { bilinearSample, smoothGrid } from '@/lib/noise';
import { buildContinentTexture } from '@/lib/globeTexture';
import { buildRibbonGeometry } from '@/lib/rivers';

export const RELIEF_WIDTH = 40; // scene units across the landmass
const ELEV = 2.4;               // base vertical scale (was 6, which made peaks far too tall)
const MAX_SEG = 320;

// Displaced terrain mesh textured with the same shaded colours as the 2D map,
// plus the landmass's rivers draped on the surface.
export function buildReliefGroup(terrain, riverLines, exaggeration, { floating = false, maxDepth = Infinity } = {}) {
  const { cols, rows, seaLevel: sl } = terrain;
  const hm = smoothGrid(terrain.heightmap, cols, rows, 2);
  const w = RELIEF_WIDTH, d = RELIEF_WIDTH * (rows / cols);
  const heightAt = (gx, gy) => (bilinearSample(hm, cols, rows, gx, gy) - sl) * ELEV * exaggeration;

  const segX = Math.min(MAX_SEG, cols - 1), segY = Math.max(1, Math.round(segX * (rows / cols)));
  const geo = new THREE.PlaneGeometry(w, d, segX, segY);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const gx = (pos.getX(i) / w + 0.5) * (cols - 1);
    const gy = (pos.getZ(i) / d + 0.5) * (rows - 1);
    pos.setY(i, heightAt(gx, gy));
  }
  geo.computeVertexNormals();

  const tex = new THREE.CanvasTexture(buildContinentTexture(terrain, Math.max(1, Math.min(2, 1400 / cols))));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const group = new THREE.Group();
  // A floating island has no sea round it: only its land is drawn, with rock
  // hanging beneath it.
  const mask = floating ? landMaskTexture(terrain) : null;
  group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial(mask ? { map: tex, alphaMap: mask, alphaTest: 0.5, side: THREE.DoubleSide } : { map: tex })));
  if (floating) group.add(buildUnderside(terrain, w, d, segX, segY, mask, heightAt, maxDepth));

  for (const r of riverLines) {
    if (r.points.length < 2) continue;
    const pts = [], normals = [], halves = [];
    for (const p of r.points) {
      pts.push(new THREE.Vector3((p.x / (cols - 1) - 0.5) * w, Math.max(0, heightAt(p.x, p.y)) + 0.04, (p.y / (rows - 1) - 0.5) * d));
      normals.push(new THREE.Vector3(0, 1, 0));
      halves.push(Math.max(0.02, (p.w ?? 0.5) * 1.2 * (w / cols)));
    }
    const rg = buildRibbonGeometry(pts, normals, halves, 0.02);
    if (rg) group.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: new THREE.Color(r.color || '#8fe0ff') })));
  }
  return group;
}

// The open sea round an island: water cells joined to the map's edge. Lakes
// and ponds inside the island are not sea: they belong to the island (water on
// top, rock beneath), so they never leave a hole through it.
export function oceanCells({ heightmap, cols, rows, seaLevel }) {
  const ocean = new Uint8Array(cols * rows);
  const queue = [];
  const push = (x, y) => { const i = y * cols + x; if (!ocean[i] && heightmap[y][x] <= seaLevel) { ocean[i] = 1; queue.push(i); } };
  for (let x = 0; x < cols; x++) { push(x, 0); push(x, rows - 1); }
  for (let y = 0; y < rows; y++) { push(0, y); push(cols - 1, y); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % cols, y = (i / cols) | 0;
    if (x > 0) push(x - 1, y);
    if (x < cols - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < rows - 1) push(x, y + 1);
  }
  return ocean;
}

// White on the island (land and its lakes), black on the open sea.
export function landMaskTexture(terrain) {
  const { cols, rows } = terrain;
  const ocean = oceanCells(terrain);
  const c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = ocean[y * cols + x] ? 0 : 255;
      const i = (y * cols + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

// How far each cell of the island is from its outer coast, in cells (0 on
// the open sea; lakes count as part of the island).
export function coastDistance(terrain) {
  const { cols, rows } = terrain;
  const ocean = oceanCells(terrain);
  const dist = new Float32Array(cols * rows).fill(Infinity);
  const queue = [];
  for (let i = 0; i < cols * rows; i++) if (ocean[i]) { dist[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % cols, y = (i / cols) | 0;
    const d = dist[i] + 1;
    if (x < cols - 1 && dist[i + 1] > d) { dist[i + 1] = d; queue.push(i + 1); }
    if (x && dist[i - 1] > d) { dist[i - 1] = d; queue.push(i - 1); }
    if (y < rows - 1 && dist[i + cols] > d) { dist[i + cols] = d; queue.push(i + cols); }
    if (y && dist[i - cols] > d) { dist[i - cols] = d; queue.push(i - cols); }
  }
  // Land with no sea anywhere on the map: measure from the map's edge.
  if (!queue.length) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) dist[y * cols + x] = Math.min(x, y, cols - 1 - x, rows - 1 - y);
  return dist;
}

// The rock under a floating island: it hangs deepest beneath the middle of the
// land and rises to meet the coast, like an upturned mountain.
export function buildUnderside(terrain, w, d, segX, segY, mask, heightAt, maxDepth) {
  const { cols, rows } = terrain;
  const dist = coastDistance(terrain);
  let maxD = 1;
  for (const v of dist) if (v !== Infinity && v > maxD) maxD = v;
  // As deep as the island is wide (an upturned mountain), not the whole map,
  // and never reaching the clouds below.
  const depthScale = Math.min(maxD * (w / Math.max(1, cols - 1)) * 1.3, maxDepth);
  const geo = new THREE.PlaneGeometry(w, d, segX, segY);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const gx = (pos.getX(i) / w + 0.5) * (cols - 1);
    const gy = (pos.getZ(i) / d + 0.5) * (rows - 1);
    const k = Math.round(gy) * cols + Math.round(gx);
    const t = Math.min(1, (dist[k] || 0) / maxD);
    const top = Math.max(0, heightAt(gx, gy));
    const jag = (Math.sin(gx * 0.9) * Math.cos(gy * 1.1) + Math.sin(gx * 0.31 + gy * 0.47)) * 0.04 * t;
    pos.setY(i, Math.min(top, -(Math.pow(t, 0.6) + jag) * depthScale));
    const shade = 0.75 - 0.35 * t;
    colors.set([0.42 * shade, 0.34 * shade, 0.27 * shade], i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, alphaMap: mask, alphaTest: 0.5, side: THREE.DoubleSide }));
}

// A soft shadow of the island's land, for the clouds below it.
export function islandShadowTexture(terrain) {
  const { cols, rows } = terrain;
  const ocean = oceanCells(terrain);
  const c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 4;
    img.data[i + 3] = ocean[y * cols + x] ? 0 : 150;
  }
  ctx.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  out.width = cols; out.height = rows;
  const o = out.getContext('2d');
  o.filter = `blur(${Math.max(2, Math.round(cols / 60))}px)`;
  o.drawImage(c, 0, 0);
  return new THREE.CanvasTexture(out);
}

export function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.material) { o.material.map?.dispose(); o.material.alphaMap?.dispose(); o.material.dispose(); }
  });
}