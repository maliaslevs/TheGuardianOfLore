import { base44 } from '@/api/base44Client';

// The Images library: every picture uploaded to a lore card is kept here too,
// shared across all of your universes, so it can be reused on any card.

const measure = (url) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
  img.onerror = () => resolve({});
  img.src = url;
});

// Uploads a picture and records it in the library. Returns the library record.
export async function uploadToLibrary(file, meta = {}) {
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  const dims = await measure(file_url);
  return base44.entities.MediaAsset.create({
    url: file_url, name: (file.name || 'Picture').replace(/\.[^.]+$/, ''), kind: 'image',
    mime: file.type || '', size: file.size || 0, ...dims, ...meta,
  });
}

export const listLibrary = () => base44.entities.MediaAsset.list('-created_date', 1000);

// The pictures on these cards (covers and galleries) that aren't in the library
// yet, as the records that would add them.
export function missingFromLibrary(entries, existing) {
  const have = new Set(existing.map((a) => a.url));
  const add = [];
  for (const e of entries) {
    for (const p of gallery(e)) {
      if (p.url && !have.has(p.url)) {
        have.add(p.url);
        add.push({ url: p.url, name: e.title || 'Picture', kind: 'image', universe_id: e.universe_id || '', world_id: e.world_id || '', lore_entry_id: e.id });
      }
    }
  }
  return add;
}

// Adds them, so earlier uploads are backed up too. Returns how many were added.
export async function backfillLibrary(entries, existing) {
  const add = missingFromLibrary(entries, existing);
  if (add.length) await base44.entities.MediaAsset.bulkCreate(add);
  return add.length;
}

// A card's pictures: its gallery, with its cover first if the cover isn't in it
// (cards made before galleries only have a cover).
export function gallery(entry) {
  let list = [];
  try { list = entry?.gallery ? JSON.parse(entry.gallery) : []; } catch { list = []; }
  if (!Array.isArray(list)) list = [];
  list = list.filter((p) => p && p.url);
  if (entry?.cover_image && !list.some((p) => p.url === entry.cover_image)) list = [{ url: entry.cover_image, caption: '' }, ...list];
  return list;
}
