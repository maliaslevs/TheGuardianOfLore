import { base44 } from '@/api/base44Client';
import { createGroundLayers, rebuildGround, composeGround } from '@/lib/town/ground';
import { riversToStrokes } from '@/lib/town/terrainGround';
import { drawStampOnMap } from '@/lib/town/assets';
import { parseTownDoc, layerOf } from '@/lib/town/townDoc';
import { loadMapTerrain } from '@/lib/loadMapTerrain';
import { parsePolylines } from '@/lib/rivers';
import { drawStreetNames } from '@/lib/town/streets';
import { drawWall } from '@/lib/town/townWall';

// The terrain and rivers a town map was cut from.
export async function loadTownGround(map) {
  if (!map?.heightmap_url) return { terrain: null, strokes: [] };
  const terrain = await loadMapTerrain(map);
  const rivers = await base44.entities.River.filter({ continent_id: map.id });
  const lines = rivers.filter((r) => !r.hidden).flatMap((r) => parsePolylines(r.points));
  return { terrain, strokes: riversToStrokes(lines, terrain, map.width || 800, map.height || 600) };
}

const UNIT = 4; // map units to a metre (see TOWN_M in landscape/settlement.js)
export function drawTownScene(ctx, layers, doc) {
  composeGround(ctx, layers); drawStreetNames(ctx, doc); drawWall(ctx, doc, UNIT);
  const ordered = [...doc.stamps].sort((a, b) => layerOf(a) - layerOf(b));
  for (const s of ordered) drawStampOnMap(ctx, s);
}

// Soft edges so the town melts into the landmass it sits on.
function feather(c, f = 0.07) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  for (const [x1, y1] of [[c.width, 0], [0, c.height]]) {
    const g = ctx.createLinearGradient(0, 0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(f, '#000');
    g.addColorStop(1 - f, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// A finished town drawn once into a canvas, for showing it on its parent map.
const cache = new Map();
export function renderTownSnapshot(map, rs = 2) {
  const key = `${map.id}|${map.heightmap_url}|${map.canvas_data}`;
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const W = map.width || 800, H = map.height || 600; rs = Math.min(rs, Math.sqrt(7.7e6 / (W * H))); // (a large town is drawn a little coarser)
    const doc = parseTownDoc(map.canvas_data, map.seed || map.id);
    const { terrain, strokes } = await loadTownGround(map);
    const layers = createGroundLayers(W, H, rs);
    rebuildGround(layers, doc, terrain, strokes);
    const c = document.createElement('canvas');
    c.width = W * rs; c.height = H * rs;
    const ctx = c.getContext('2d');
    ctx.setTransform(rs, 0, 0, rs, 0, 0);
    drawTownScene(ctx, layers, doc);
    feather(c);
    return c;
  })();
  if (cache.size > 30) cache.clear();
  cache.set(key, job);
  return job;
}