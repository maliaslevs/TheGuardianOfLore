import { base44 } from '@/api/base44Client';
import { serializePolylines, parsePolylines } from '@/lib/rivers';
import { parsePoints } from '@/lib/territoryTexture';

// Redraws a stored paint image moved and scaled the same way the map's own
// paint canvas is when the map grows, then uploads it.
async function shiftPaintImage(url, { W, H, s, sy, ox, oy }, name) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const objectUrl = URL.createObjectURL(await res.blob());
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = objectUrl; });
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false; // keep biome colours exact
    ctx.drawImage(img, ox, oy, W * s, H * sy);
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
    const { file_url } = await base44.integrations.Core.UploadFile({ file: new File([blob], name.replace(/\.webp$/, '.png'), { type: 'image/png' }) });
    return file_url;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// After a map's terrain grid grows, move its stored pins (map units), rivers
// (grid coords), the areas of sub-maps cut from it, and every era's biome paint
// so they stay on the same spot of land. `paintShift` describes how the paint
// canvas moved ({ W, H, s, sy, ox, oy }).
export async function shiftMapContent(mapId, moveGrid, moveMap, paintShift = null) {
  let pins = null, subMaps = null, territories = null, eraLayers = null;
  if (paintShift) {
    const layers = (await base44.entities.MapEraLayer.filter({ map_id: mapId })).filter((l) => l.kind === 'paint' && l.image_url);
    if (layers.length) {
      eraLayers = [];
      for (const l of layers) {
        const image_url = await shiftPaintImage(l.image_url, paintShift, `paint-${mapId}-${l.era_id}.webp`);
        await base44.entities.MapEraLayer.update(l.id, { image_url });
        eraLayers.push({ ...l, image_url });
      }
    }
  }
  if (moveMap) {
    // Kingdom borders (every era) stay on the same land
    const terrs = await base44.entities.Territory.filter({ map_id: mapId });
    if (terrs.length) {
      const r1 = (n) => Math.round(n * 10) / 10;
      territories = terrs.map((t) => ({
        ...t,
        points: JSON.stringify(parsePoints(t.points).map(([x, y]) => { const m = moveMap(x, y); return [r1(m.x), r1(m.y)]; })),
      }));
      await base44.entities.Territory.bulkUpdate(territories.map((t) => ({ id: t.id, points: t.points })));
    }
    const mapPins = await base44.entities.MapPin.filter({ map_id: mapId });
    if (mapPins.length) {
      pins = mapPins.map((p) => ({ ...p, ...moveMap(p.x, p.y) }));
      await base44.entities.MapPin.bulkUpdate(pins.map((p) => ({ id: p.id, x: p.x, y: p.y })));
    }
    const children = (await base44.entities.WorldMap.filter({ parent_map_id: mapId })).filter((m) => m.parent_rect);
    if (children.length) {
      subMaps = children.map((m) => {
        const r = JSON.parse(m.parent_rect);
        const a = moveMap(r.x, r.y), b = moveMap(r.x + r.w, r.y + r.h);
        return { ...m, parent_rect: JSON.stringify({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }) };
      });
      await base44.entities.WorldMap.bulkUpdate(subMaps.map((m) => ({ id: m.id, parent_rect: m.parent_rect })));
    }
  }
  const list = await base44.entities.River.filter({ continent_id: mapId });
  if (list.length) {
    await base44.entities.River.bulkUpdate(list.map((r) => ({
      id: r.id, points: serializePolylines(parsePolylines(r.points).map((pl) => pl.map(moveGrid))),
    })));
  }
  return { pins, subMaps, territories, eraLayers };
}