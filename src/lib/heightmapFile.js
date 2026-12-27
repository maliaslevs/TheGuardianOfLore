// Terrain grids (heightmaps) are stored as uploaded files rather than inline in
// the record: a full grid is far too large for an entity field, and a file keeps
// sculpted terrain available to the map canvas, the globe and the 3D view.
import { base44 } from '@/api/base44Client';

// Two bytes a height, the greater first: with one, gentle slopes came back as steps.
export const heightmapToBytes = (heightmap, cols, rows) => {
  const arr = new Uint8Array(cols * rows * 2);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = Math.round(Math.max(0, Math.min(1, heightmap[y]?.[x] || 0)) * 65535), i = (y * cols + x) * 2;
      arr[i] = v >> 8; arr[i + 1] = v & 255;
    }
  }
  return arr;
};

// (files from before hold one byte a height)
export const bytesToHeightmap = (bytes, cols, rows) => {
  const grid = [], fine = bytes.length >= cols * rows * 2;
  for (let y = 0; y < rows; y++) {
    const row = new Float32Array(cols);
    for (let x = 0; x < cols; x++) { const i = y * cols + x; row[x] = fine ? ((bytes[i * 2] << 8) | bytes[i * 2 + 1]) / 65535 : (bytes[i] || 0) / 255; }
    grid.push(row);
  }
  return grid;
};

// Content signature, so a changed grid never reuses a URL a reader may have
// cached (which would show an older continent on the globe or 3D view).
const signature = (bytes) => {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += 3) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

export const uploadHeightmap = async (heightmap, cols, rows, name) => {
  const bytes = heightmapToBytes(heightmap, cols, rows);
  const base = (name || 'map').replace(/[^\w-]+/g, '_');
  const file = new File([bytes], `${base}_${signature(bytes)}.bin`, { type: 'application/octet-stream' });
  const res = await base44.integrations.Core.UploadPublicFile({ file });
  return res.file_url;
};

export const fetchHeightmapBytes = async (url) => {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`heightmap fetch failed: ${resp.status}`);
  return new Uint8Array(await resp.arrayBuffer());
};