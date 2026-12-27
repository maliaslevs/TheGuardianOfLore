import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { uploadToLibrary } from '@/lib/imageLibrary';
import { modelIn } from './scene';
import { createStage, toBlob } from './stage';

// Takes pictures of scenes that are not on show, one after the other.
let line = Promise.resolve(), models = null;
const needsModels = (scene, lore) => scene.cast.some((f) => modelIn(f) || /"customs":\[\{|asset:/.test(lore[f.from.slice(7)]?.appearance || ''));
//   lore: { id: lore card } → a canvas, or null when someone could not be shown
export function drawScene(scene, lore, { long = 1000, clear = false } = {}) {
  const run = line.then(async () => {
    const assets = needsModels(scene, lore) ? await (models ||= fetchAll(base44.entities.CharacterAsset, null, '-created_date').finally(() => { setTimeout(() => { models = null; }, 20000); })) : []; let state = {};
    const stage = createStage({ onState: (s) => { state = s; } });
    try { stage.show(scene, { cards: lore, assets, ready: true }); await stage.ready(); return state.lost?.length || state.back ? null : stage.shoot(long, clear); } finally { stage.dispose(); }
  }); line = run.catch(() => {}); return run;
}

export const SIZES = [[800, 'Small'], [1600, 'Large'], [3200, 'Huge']];
// Keeps a picture of a scene in the Images library.
export async function keepPicture(canvas, name, meta, clear) {
  const type = clear ? 'image/png' : 'image/jpeg', blob = await toBlob(canvas, type, 0.93);
  return uploadToLibrary(new File([blob], `${name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Scene'}.${clear ? 'png' : 'jpg'}`, { type }), meta);
}
// the card's own small picture, to upload → a file
export const cardPictureFile = async (canvas) => { const blob = await toBlob(canvas, 'image/webp', 0.9); return new File([blob], `scene.${blob.type === 'image/webp' ? 'webp' : 'png'}`, { type: blob.type }); };
