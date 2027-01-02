// What of a lore card other people get, on the community page or in a card file. The same cleaning is done again on
// everything that comes in: whoever sent it may have used something else than this app.
//
// Left out: links to other cards, recipes and planets (they mean nothing in another library, and would tell of cards that
// aren't shared), pictures that sit on other websites (those could see who looks at them), and uploaded 3D models (their
// files are private). Names written in the text stay as they are.
import { harmless } from '@/lib/backup/harmless';
import { parseLoreDate, makeLoreDate } from '@/lib/loreDates';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

const TEXTS = ['title', 'category', 'custom_category', 'species_subtype', 'structured_fields', 'field_types', 'removed_fields', 'ingredients', 'body', 'gallery', 'cover_image', 'cover_crop', 'appearance', 'citation'];
export const KEPT = [...TEXTS, 'is_sentient']; // (the same list as in base44/functions/community/entry.ts)
export const KINDS = ['character', 'location', 'faction', 'artifact', 'event', 'history', 'religion', 'deity', 'species', 'magic_system', 'recipe', 'spell', 'illness', 'curse', 'custom'];
const read = (s, or) => { try { const v = JSON.parse(s || ''); return v ?? or; } catch { return or; } };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// A picture that was uploaded to this app, online or on a computer, or that is held in the card itself. Only the very
// places where Base44 keeps uploads count: a place that merely looks alike could note down who opens a card.
const HELD = /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/i, KEEPS = /^(base44\.app|([\w-]+\.)*base44\.com|qtrypzzcjebvfcihiynt\.supabase\.co|guardian\.localhost(:\d+)?)$/i;
export function ourPicture(url) {
  if (typeof url !== 'string' || !url) return false; if (HELD.test(url)) return true;
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) && !u.username && (KEEPS.test(u.host) || (typeof window !== 'undefined' && u.host === window.location.host)) && /\/(files|storage|public|images)\//.test(u.pathname) && !/\/functions\//.test(u.pathname); } catch { return false; }
}

// The text of a card: safe, without links into the sharer's own library, and with this app's pictures only
function cleanText(html, lost) {
  if (!html) return ''; const page = new DOMParser().parseFromString(sanitizeHtml(html), 'text/html');
  for (const a of page.querySelectorAll('a')) { const to = a.getAttribute('href') || ''; if (a.hasAttribute('data-auto-link') || !/^(https?:|mailto:)/i.test(to) || (typeof window !== 'undefined' && to.startsWith(window.location.origin))) { if (a.hasAttribute('data-auto-link') || /^\/|^https?:/i.test(to)) lost.links += 1; a.replaceWith(...a.childNodes); } } // (sanitizeHtml has links elsewhere open in a tab of their own)
  for (const el of page.querySelectorAll('[data-world-id],[data-auto-link]')) { el.removeAttribute('data-world-id'); el.removeAttribute('data-auto-link'); }
  for (const i of page.querySelectorAll('img')) if (!ourPicture(i.getAttribute('src') || '')) { lost.pictures += 1; i.remove(); }
  return page.body.innerHTML;
}

// A 3D look without what needs an uploaded file. All else in it is names, numbers and colours.
function cleanLook(raw, lost) {
  const from = read(raw, null); if (!isObj(from)) return ''; let whole = false; // (whole: an uploaded model is all there is of it)
  const file = (v) => isObj(v) && (v.asset_id || v.file_uri || v.asset);
  const deep = (v) => {
    if (Array.isArray(v)) return v.filter((x) => { if (file(x)) { lost.models += 1; if (x.slot === 'body') whole = true; } return !file(x); }).map(deep);
    if (typeof v === 'string' && /^(https?:|asset:)/i.test(v.trim())) { lost.models += 1; return ''; } if (!isObj(v)) return v;
    const out = {}; for (const [k, x] of Object.entries(v)) { if (file(x)) { lost.models += 1; continue; } if (k === 'look' && /^asset:/.test(x || '')) { lost.models += 1; continue; } if (k === 'from' && isObj(x)) continue; /* (which species card it was begun from) */ out[k] = deep(x); }
    if (/^asset:/.test(v.look || '')) for (const k of ['alive', 'turn', 'paint', 'pic']) delete out[k]; return out;
  };
  const out = deep(from); if (whole) for (const k of Object.keys(out)) if (k !== 'creature') delete out[k];
  if (isObj(out.creature) && !out.creature.of && !out.creature.look) delete out.creature; return Object.keys(out).length ? JSON.stringify(out) : '';
}

// entry: a lore card, or one that came in · → { card, left: what stays behind, in words }
export function packCard(entry, { pictures = true, look = true } = {}) {
  const from = harmless(Object.fromEntries(TEXTS.filter((k) => typeof entry?.[k] === 'string' && entry[k]).map((k) => [k, entry[k]])))[0], lost = { links: 0, pictures: 0, models: 0 }, card = {};
  card.title = (from.title || '').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Untitled'; card.category = KINDS.includes(from.category) ? from.category : 'custom';
  if (card.category === 'custom' && from.custom_category) card.custom_category = from.custom_category.slice(0, 100);
  if (['plant', 'animal'].includes(from.species_subtype)) card.species_subtype = from.species_subtype; if (entry?.is_sentient === true) card.is_sentient = true;

  const fields = {}; for (const [k, v] of Object.entries(isObj(read(from.structured_fields, 0)) ? read(from.structured_fields, {}) : {})) {
    if (v === null || v === undefined || v === '' || v === '{"sections":[{"title":"","text":""}]}') continue; const s = typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v), d = parseLoreDate(s);
    fields[k] = d?.planetId ? makeLoreDate(d.year, d.month, d.day, d.era) : s; // (a date says which planet's calendar it is in)
  }
  if (Object.keys(fields).length) card.structured_fields = JSON.stringify(fields);
  for (const k of ['field_types', 'removed_fields']) if (read(from[k], null)) card[k] = from[k];
  const things = read(from.ingredients, null); if (Array.isArray(things) && things.length) card.ingredients = JSON.stringify(things.filter(isObj).map(({ quantity = '', name = '', type = '', note = '' }) => ({ quantity, name, type, good_id: '', note })));
  if (from.citation) card.citation = from.citation.slice(0, 2000);

  const words = cleanText(from.body, lost); if (words) card.body = pictures ? words : words.replace(/<img\b[^>]*>/gi, '');
  if (pictures) {
    const all = (Array.isArray(read(from.gallery, 0)) ? read(from.gallery, []) : []).filter((p) => isObj(p) && typeof p.url === 'string'), good = all.filter((p) => ourPicture(p.url)).map((p) => ({ url: p.url, caption: typeof p.caption === 'string' ? p.caption : '' }));
    lost.pictures += all.length - good.length; if (good.length) card.gallery = JSON.stringify(good);
    if (from.cover_image) { if (ourPicture(from.cover_image)) { card.cover_image = from.cover_image; if (from.cover_crop) card.cover_crop = from.cover_crop; } else if (!all.some((p) => p.url === from.cover_image)) lost.pictures += 1; }
    if (!card.cover_image && good.length) card.cover_image = good[0].url;
  }
  if (look) { const l = cleanLook(from.appearance, lost); if (l) card.appearance = l; }

  for (const v of [entry?.relationships, entry?.linked_recipe_ids]) { const l = typeof v === 'string' ? read(v, []) : v; if (Array.isArray(l)) lost.links += l.length; }
  const n = (count, one, many) => count > 0 && `${count === 1 ? one : `${count} ${many}`}`;
  return { card, left: [n(lost.links, 'a link to another card', 'links to other cards'), n(lost.pictures, 'a picture from another website', 'pictures from other websites'), n(lost.models, 'an uploaded 3D model', 'uploaded 3D models')].filter(Boolean) };
}
// A card from someone else, as this app may show and keep it
export const openCard = (raw) => packCard(isObj(raw) ? raw : {}).card;

// → what makes it a card of your own, on that planet. Who shared it is written under Citation, where you can change it.
export function asEntry(card, world, by = '') {
  const thanks = by ? `Shared by ${by} with the community` : ''; return { ...openCard(card), world_id: world.id, universe_id: world.universe_id || '', auto_link: true, citation: [card.citation, thanks].filter(Boolean).join(' · ') };
}
export const listed = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
