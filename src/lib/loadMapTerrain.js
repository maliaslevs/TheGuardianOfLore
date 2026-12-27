import { generateTerrain } from '@/lib/tectonics';
import { generateMoisture, generateTemperature } from '@/lib/noise';
import { decodeHeightmap } from '@/lib/heightmapCodec';
import { fetchHeightmapBytes, bytesToHeightmap } from '@/lib/heightmapFile';

// Load a landmass map's terrain grid the same way the studio does: the stored
// heightmap file first, then an inline grid, then the procedural seed.
export async function loadMapTerrain(map) {
  let inline = null;
  try { inline = map?.canvas_data ? JSON.parse(map.canvas_data) : null; } catch (e) { inline = null; }
  const seed = map?.seed || inline?.seed || 'default';
  const seaLevel = map?.sea_level ?? inline?.seaLevel ?? 0.4;
  let heightmap, cols, rows;
  if (map?.heightmap_url && map.cols) {
    cols = map.cols; rows = map.rows;
    heightmap = bytesToHeightmap(await fetchHeightmapBytes(map.heightmap_url), cols, rows);
  } else if (inline && (inline.heightmap || inline.heightmapEncoded) && inline.cols) {
    cols = inline.cols; rows = inline.rows;
    heightmap = inline.heightmapEncoded ? decodeHeightmap(inline.heightmapEncoded, cols, rows) : inline.heightmap;
  } else {
    cols = 640; rows = Math.round(640 * ((map?.height || 600) / (map?.width || 800)));
    heightmap = generateTerrain(cols, rows, seed);
  }
  return {
    heightmap, cols, rows, seaLevel, seed,
    moisture: generateMoisture(cols, rows, seed, heightmap, seaLevel),
    temperature: generateTemperature(cols, rows, seed),
  };
}