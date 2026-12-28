// How the Akashic Records are furnished and coloured. It is kept with the settings on the account
// (map_settings.kept), so it has no record of its own: a backup takes it along and puts it back here.
import { packShelf, unpackShelf } from '@/lib/models/shelfPack';
import { filesIn, through } from './links';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** → { look, stock } as they are kept, opened · null when nothing was done to the hall */
export function hallOf(settings) {
  const kept = settings?.map_settings?.kept ?? settings?.kept, look = isObject(kept?.multiverse_hall) ? kept.multiverse_hall : null; let stock = null;
  if (isObject(kept?.multiverse_furniture)) { const s = unpackShelf(kept.multiverse_furniture); if (isObject(s) && Array.isArray(s.items) && (s.items.length || Object.keys(s.skin || {}).length)) stock = s; }
  return look || stock ? { look, stock } : null;
}
/** The uploaded files it shows: pictures on the walls, patterns in the paint */
export const hallFiles = (hall) => (hall ? filesIn('User', { hall }) : new Map());
/** What to keep on the account, with its links as they are now (`link`: see relinker) */
export function hallKept(hall, link) {
  const now = through(hall, link), out = {}; if (now.look) out.multiverse_hall = now.look;
  if (now.stock) { const packed = packShelf(now.stock); if (!packed) throw new Error('its furniture is more than can be kept'); out.multiverse_furniture = packed; }
  return out;
}
