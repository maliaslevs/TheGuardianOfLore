import { uploadToLibrary } from '@/lib/imageLibrary';

// The biggest flat (2D) canvas on screen: the map as it is drawn now.
function mapCanvas(root) {
  let best = null;
  for (const c of root?.querySelectorAll('canvas') || []) {
    if (!c.width || !c.height || !c.getContext('2d')) continue; // 3D views draw with WebGL
    if (!best || c.width * c.height > best.width * best.height) best = c;
  }
  return best;
}

// Saves a picture of the map into the Images library, remembering which map it shows.
export async function saveMapToLibrary(root, map, world) {
  const c = mapCanvas(root);
  let blob = c ? await new Promise((resolve) => c.toBlob(resolve, 'image/png')) : null;
  if (!blob && map.preview_url) blob = await (await fetch(map.preview_url)).blob();
  if (!blob) throw new Error('Switch the map to its flat 2D view first.');
  const file = new File([blob], `${map.name || 'Map'}.png`, { type: blob.type || 'image/png' });
  return uploadToLibrary(file, { world_id: world?.id || map.world_id || '', universe_id: world?.universe_id || '', map_id: map.id, tags: 'map' });
}