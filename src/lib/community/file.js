// Lore cards in a file of their own, to give to someone else without the community page. One zip:
//   cards.json    { kind, version, by, note, cards: [as packCard makes them], files: [{ path, url, type }] }
//   pictures/…    the pictures the cards show, by the address they have in the cards
import { base44 } from '@/api/base44Client';
import { relinker, through } from '@/lib/backup/links';
import { openZip, zipWriter } from '@/lib/zipFile';
import { openCard, ourPicture, packCard } from './pack';

const KIND = 'guardian-of-lore-cards', EXTENSION = 'lorecards', MOST = 500, LARGE = 3e7; // cards in a file, bytes for one picture
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const README = (cards, by, note) => `The Guardian of Lore: ${cards.length === 1 ? `the lore card “${cards[0].title}”` : `${cards.length} lore cards`}${by ? `\nshared by ${by}` : ''}
${note ? `\n${note}\n` : ''}
To open it: in The Guardian of Lore, choose Multiversal Library on the first page, then
Community, then Open a card file, and pick this file.
`;
const picturesIn = (card) => { const all = new Set(), add = (u) => { if (/^https?:/.test(u) && ourPicture(u)) all.add(u); }; add(card.cover_image || ''); try { for (const p of JSON.parse(card.gallery || '[]')) add(p.url); } catch { /* none */ } for (const m of (card.body || '').matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)) add(m[1].replace(/&amp;/g, '&')); return all; };
const swap = (card, urls) => { const f = relinker(new Map(), urls); return Object.fromEntries(Object.entries(card).map(([k, v]) => [k, typeof v === 'string' ? through(v, f) : v])); };
const asData = (blob) => new Promise((r, no) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => no(f.error); f.readAsDataURL(blob); });

// cards: from packCard · → { blob, name, missing: pictures that couldn't be put in }
export async function saveCards(cards, { by = '', note = '' } = {}) {
  const z = zipWriter(), files = []; let missing = 0; await z.add('Read me.txt', README(cards, by, note));
  for (const url of new Set(cards.flatMap((c) => [...picturesIn(c)]))) try { const res = await fetch(url); if (!res.ok) throw new Error(`${res.status}`); const b = await res.blob(), type = b.type.split(';')[0], path = `pictures/${String(files.length + 1).padStart(4, '0')}.${TYPES[type] || 'bin'}`; if (!TYPES[type]) throw new Error('not a picture'); await z.add(path, b); files.push({ path, url, type }); } catch { missing += 1; }
  await z.add('cards.json', JSON.stringify({ kind: KIND, version: 1, by, note, cards, files }, null, 1), { squeeze: true });
  const name = (cards.length === 1 ? cards[0].title : `${cards.length} lore cards`).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'Lore card'; return { blob: z.finish(), name: `${name}.${EXTENSION}`, missing };
}

// → { by, note, cards: [{ card: as it is shown, make(): the same with its pictures uploaded, to keep }] }
export async function openCards(file) {
  let z, info; try { z = await openZip(file); info = JSON.parse(await z.text('cards.json')); } catch { throw new Error('This isn’t a file with lore cards, or it is damaged.'); }
  if (info?.kind !== KIND || !Array.isArray(info.cards)) throw new Error('This isn’t a file with lore cards.'); if (info.version > 1) throw new Error('This file was made by a newer version of the app. Update yours to open it.');
  const say = (v, most) => (typeof v === 'string' ? v.trim().slice(0, most) : ''), shown = new Map(), held = new Map();
  for (const f of (Array.isArray(info.files) ? info.files : []).slice(0, 5000)) if (typeof f?.url === 'string' && TYPES[f.type] && ourPicture(f.url) && z.has(f.path)) try { const b = await z.blob(f.path, f.type); if (b.size > LARGE) continue; held.set(f.url, [b, f.path]); shown.set(f.url, await asData(b)); } catch { /* it shows without that picture */ }
  // a picture that isn't in the file can't be fetched from the other person's app: it goes
  const only = (card, urls) => { const has = (u) => urls.has(u) || u.startsWith('data:'), c = { ...card }; if (c.cover_image && !has(c.cover_image)) { delete c.cover_image; delete c.cover_crop; } if (c.gallery) c.gallery = JSON.stringify(JSON.parse(c.gallery).filter((p) => has(p.url))); if (c.body) c.body = c.body.replace(/<img\b[^>]*?\bsrc="([^"]+)"[^>]*>/gi, (m, u) => (has(u.replace(/&amp;/g, '&')) ? m : '')); return c; };
  const sent = new Map(), upload = async (url) => { if (!sent.has(url)) { const [b, path] = held.get(url); sent.set(url, base44.integrations.Core.UploadFile({ file: new File([b], path.split('/').pop(), { type: b.type }) }).then((r) => r.file_url).catch((err) => { sent.delete(url); throw err; })); } return sent.get(url); };
  const cards = info.cards.filter((c) => c && typeof c === 'object').slice(0, MOST).map((raw) => { const card = only(openCard(raw), held); return { card: swap(card, shown), make: async () => { const urls = new Map(); for (const u of picturesIn(card)) if (held.has(u)) urls.set(u, await upload(u)); return swap(card, urls); } }; });
  if (!cards.length) throw new Error('There are no lore cards in this file.'); return { by: say(info.by, 80), note: say(info.note, 2000), cards };
}
export const packed = (entries, opts) => entries.map((e) => packCard(e, opts));
