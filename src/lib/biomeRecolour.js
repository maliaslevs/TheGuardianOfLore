// Recolouring (or erasing) everything painted with one biome. Biome paint is
// stored as images: each landmass's base paint (WorldMap.canvas_data.paintData)
// and each era's paint layer (MapEraLayer kind 'paint'). A pixel belongs to a
// biome when the biome lookup (nearest colour, as the map reads it) says so.
import { base44 } from '@/api/base44Client';
import { hexToRgb } from '@/lib/biomes';
import { storedPaint } from '@/lib/paintFile';
import { paintImageCanvas } from '@/lib/paintMask';

const parse = (s) => { try { return s ? JSON.parse(s) || {} : {}; } catch { return {}; } };

// Recolours one canvas in place. `toColor` null erases. Returns pixels changed.
export function recolourCanvas(canvas, lookup, biomeId, toColor) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const rgb = toColor ? hexToRgb(toColor) : null;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    if (lookup(d[i], d[i + 1], d[i + 2])?.id !== biomeId) continue;
    if (rgb) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; } else d[i + 3] = 0;
    n++;
  }
  if (n) ctx.putImageData(img, 0, 0);
  return n;
}

// An image URL or data URL on a canvas of its own size (fetched as a blob so
// the canvas can be read back).
async function loadCanvas(src) {
  let url = src, objectUrl = null;
  if (!src.startsWith('data:')) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    objectUrl = URL.createObjectURL(await res.blob());
    url = objectUrl;
  }
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    return paintImageCanvas(img, src, img.naturalWidth, img.naturalHeight);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

const upload = async (dataUrl, name) => {
  const blob = await (await fetch(dataUrl)).blob();
  const { file_url } = await base44.integrations.Core.UploadFile({ file: new File([blob], name, { type: blob.type }) });
  return file_url;
};

// Every planet in the universe. Returns the records it changed so open pages
// can update: { maps: [{ id, canvas_data }], layers: [{ id, image_url }], failed }.
// `skipBaseMapId`: a landmass whose base paint is open for editing (the page
// recolours that copy itself and saves it).
export async function recolourUniversePaint({ universeId, biomeId, lookup, toColor, skipBaseMapId = null, onProgress }) {
  const out = { maps: [], layers: [], failed: 0 };
  const worlds = await base44.entities.World.filter({ universe_id: universeId }).catch(() => []);
  let done = 0;
  for (const w of worlds) {
    onProgress?.(done++, worlds.length);
    const [maps, layers] = await Promise.all([
      base44.entities.WorldMap.filter({ world_id: w.id }).catch(() => []),
      base44.entities.MapEraLayer.filter({ world_id: w.id, kind: 'paint' }).catch(() => []),
    ]);
    for (const m of maps) {
      const data = parse(m.canvas_data);
      if (!data.paintData || m.id === skipBaseMapId) continue;
      try {
        const c = await loadCanvas(data.paintData);
        if (!recolourCanvas(c, lookup, biomeId, toColor)) continue;
        const canvas_data = JSON.stringify({ ...data, paintData: await storedPaint(c.toDataURL('image/png'), m.name) });
        await base44.entities.WorldMap.update(m.id, { canvas_data });
        out.maps.push({ id: m.id, canvas_data });
      } catch (err) { console.error(err); out.failed++; }
    }
    for (const l of layers) {
      if (!l.image_url) continue;
      try {
        const c = await loadCanvas(l.image_url);
        if (!recolourCanvas(c, lookup, biomeId, toColor)) continue;
        const image_url = await upload(c.toDataURL('image/png'), `paint-${l.map_id || 'planet'}-${l.era_id || 'base'}.png`);
        await base44.entities.MapEraLayer.update(l.id, { image_url });
        out.layers.push({ id: l.id, image_url });
      } catch (err) { console.error(err); out.failed++; }
    }
  }
  onProgress?.(worlds.length, worlds.length);
  return out;
}
