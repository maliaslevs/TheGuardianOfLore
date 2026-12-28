// The picture shown for a lore card: its own cover picture, or, for a
// character card without one, a default figure chosen by the character's
// pronouns (she/her: the slimmer figure; he/him and everyone else: the
// broader one). The default is only shown, never saved onto the card.
import characterHe from '@/assets/defaults/character-he.jpg';
import characterShe from '@/assets/defaults/character-she.jpg';
import { speciesPicture } from '@/lib/sea/cards';

function pronounsOf(entry) {
  let fields = entry?.structured_fields;
  if (typeof fields === 'string') { try { fields = JSON.parse(fields || '{}'); } catch { fields = {}; } }
  const v = fields?.Pronouns;
  return (Array.isArray(v) ? v.join(', ') : String(v || '')).toLowerCase();
}

export function defaultCharacterPicture(entry) {
  if (entry?.category !== 'character') return '';
  const p = pronounsOf(entry);
  const she = p.search(/\bshe\b/), he = p.search(/\bhe\b/);
  // whichever comes first when both are given
  if (she >= 0 && (he < 0 || she < he)) return characterShe;
  return characterHe;
}

// A species without a picture shows how it looks in 3D, if it was given a look.
export const cardPicture = (entry) => entry?.cover_image || defaultCharacterPicture(entry) || (entry?.category === 'species' ? speciesPicture(entry) : '');
// The default figures are tall: show them from the head down when cropped.
export const isDefaultPicture = (entry) => !entry?.cover_image && !!defaultCharacterPicture(entry);

// How the cover is framed in previews: { x, y } the part of the picture to
// keep in view (percent) and zoom (1 = the whole frame filled, up to 4).
// It belongs to one picture: a different cover starts centred.
export function parseCrop(raw, url) {
  let c = raw;
  if (typeof c === 'string') { try { c = JSON.parse(c || 'null'); } catch { c = null; } }
  if (!c || (url && c.url && c.url !== url)) return null;
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  return { url: c.url || url || '', x: Math.min(100, Math.max(0, n(c.x, 50))), y: Math.min(100, Math.max(0, n(c.y, 50))), zoom: Math.min(4, Math.max(1, n(c.zoom, 1))) };
}
export const cropStyle = (crop) => (crop ? {
  objectPosition: `${crop.x}% ${crop.y}%`,
  ...(crop.zoom > 1 ? { transform: `scale(${crop.zoom})`, transformOrigin: `${crop.x}% ${crop.y}%` } : {}),
} : undefined);
// The style for a card's preview picture (inside an overflow-hidden frame).
export function pictureStyle(entry) {
  if (isDefaultPicture(entry)) return { objectPosition: 'center top' };
  if (!entry?.cover_image && entry?.category === 'species') return { objectFit: 'contain' };
  return cropStyle(parseCrop(entry?.cover_crop, entry?.cover_image));
}
