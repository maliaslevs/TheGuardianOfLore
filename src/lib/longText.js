import { fetchAll } from '@/lib/fetchAll';
import { base44 } from '@/api/base44Client';

// Base44 refuses records over 100 KB, so the long texts of a document are kept
// small on its record, whatever their real length:
//   short  as they are
//   long   zipped:             "zip:<base64>"
//   longer in several records: "parts:<id>,<id>,…", each a zipped DocumentPart
// Saving a long text again only writes the pieces that changed. New pieces are
// stored before the record points at them and old ones are removed after, so a
// save that fails halfway leaves the last good version in place.
// (Pieces are records and not uploaded files because every upload costs credits.)

const Doc = base44.entities.Document, Part = base44.entities.DocumentPart;
// Base44 refuses any one field over 20,000 characters, so everything stays under 19,000.
const ROOM = { body: 19000, sheet_data: 19000, text_content: 15000, annotations: 19000 }; // most bytes on the record itself
const PLAIN = 12000; // shorter ones aren't worth zipping
const PIECE = 14000, NEW_PIECE = 11000; // most bytes of text in one piece (zipped it still fits in a field even if zipping doesn't help at all), and in a new one, so there's room to type
const ZIP = 'zip:', PARTS = 'parts:';

const bytesIn = (s) => new Blob([s]).size;
export const isStored = (s) => typeof s === 'string' && (s.startsWith(ZIP) || s.startsWith(PARTS));
const idsOf = (s) => (typeof s === 'string' && s.startsWith(PARTS) ? s.slice(PARTS.length).split(',').filter(Boolean) : []);
const missing = () => new Error('Part of this document could not be loaded. Check your connection and try again.');

async function zip(text) {
  const z = new (await import('jszip')).default();
  z.file('cells', text);
  return ZIP + await z.generateAsync({ type: 'base64', compression: 'DEFLATE' });
}
async function unzip(s) {
  const z = await (await import('jszip')).default.loadAsync(s.slice(ZIP.length), { base64: true });
  return z.file('cells').async('string');
}

function cut(text) {
  const out = [];
  let from = 0;
  while (from < text.length) {
    let to = text.length, size = to - from > PIECE ? Infinity : bytesIn(text.slice(from));
    if (size > PIECE) {
      to = Math.min(to, from + NEW_PIECE);
      while ((size = bytesIn(text.slice(from, to))) > NEW_PIECE) to = from + Math.max(1, Math.floor((to - from) * Math.min(0.95, NEW_PIECE / size)));
    }
    if (to < text.length && /[\uD800-\uDBFF]/.test(text[to - 1])) to += 1; // never through the middle of a character
    out.push(text.slice(from, to));
    from = to;
  }
  return out;
}

// What is stored for each long text opened or saved here: { value, pieces: [{ id, text }] }
const known = new Map();

// Splits a text, keeping the pieces at its start and end that haven't changed.
function plan(text, old) {
  let a = 0, start = 0, b = old.length, end = text.length;
  while (a < b && text.startsWith(old[a].text, start)) { start += old[a].text.length; a += 1; }
  while (b > a && end - old[b - 1].text.length >= start && text.endsWith(old[b - 1].text, end)) { b -= 1; end -= old[b].text.length; }
  // a small leftover joins its neighbour, so pieces don't get smaller and smaller
  if (end > start && end - start < PIECE / 4) {
    if (b < old.length && old[b].text.length < PIECE * 0.75) { end += old[b].text.length; b += 1; }
    else if (a > 0 && old[a - 1].text.length < PIECE * 0.75) { a -= 1; start -= old[a].text.length; }
  }
  return [...old.slice(0, a), ...cut(text.slice(start, end)).map((t) => ({ text: t })), ...old.slice(b)];
}

const when = (d) => Date.parse(/Z|[+-]\d\d:?\d\d$/.test(d || '') ? d : `${d}Z`) || Date.now(); // the server's times are UTC
const some = async (list, n, fn) => { for (let i = 0; i < list.length; i += n) await Promise.all(list.slice(i, i + n).map(fn)); };

// Pieces nothing points at, left by a save that failed. Not the newest ones: another tab may be about to use them.
async function removeStrays(id, all) {
  const old = all.filter((p) => Date.now() - when(p.created_date) > 600000);
  if (!old.length) return;
  const d = await Doc.get(id), used = new Set(Object.keys(ROOM).flatMap((f) => idsOf(d[f])));
  await some(old.filter((p) => !used.has(p.id)), 3, (p) => Part.delete(p.id));
}

/** The full text of doc[field], however it is stored. Throws if a piece is missing. */
export async function readLong(doc, field) {
  const value = doc?.[field] || '';
  if (!isStored(value)) return value;
  if (value.startsWith(ZIP)) return unzip(value);
  const key = `${doc.id}:${field}`;
  if (known.get(key)?.value === value) return known.get(key).pieces.map((p) => p.text).join('');
  const all = await fetchAll(Part, { document_id: doc.id }, 'created_date'), found = Object.fromEntries(all.map((p) => [p.id, p.data]));
  const pieces = await Promise.all(idsOf(value).map(async (id) => { if (!found[id]) throw missing(); return { id, text: await unzip(found[id]) }; }));
  known.set(key, { value, pieces });
  removeStrays(doc.id, all).catch((err) => console.warn('Old pieces', err));
  return pieces.map((p) => p.text).join('');
}

/** Saves changes to a document, one save at a time; long texts in `patch` are given in full. Returns the patch as stored. */
const queues = new Map();
export function saveDoc(id, patch) {
  const turn = (queues.get(id) || Promise.resolve()).catch(() => {}).then(() => store(id, patch));
  queues.set(id, turn);
  return turn;
}
async function store(id, patch) {
  const out = { ...patch }, fresh = [], next = {}, before = {};
  const fields = Object.keys(ROOM).filter((f) => typeof patch[f] === 'string');
  try {
    for (const field of fields) {
      const text = patch[field], key = `${id}:${field}`, size = bytesIn(text);
      if (size <= PLAIN) { next[key] = null; continue; }
      if (size <= ROOM[field] * 12) {
        const z = await zip(text);
        if (z.length <= ROOM[field]) { out[field] = z; next[key] = null; continue; }
      }
      // pieces are only used again if nobody (another tab, say) has saved since
      let old = known.get(key);
      before[field] = (await Doc.get(id))[field];
      if (old && before[field] !== old.value) { known.delete(key); old = null; }
      const pieces = plan(text, old?.pieces || []);
      await some(pieces.filter((p) => !p.id), 3, async (p) => {
        const made = await Part.create({ document_id: id, field, data: await zip(p.text) });
        fresh.push(made.id);
        p.id = made.id;
      });
      out[field] = PARTS + pieces.map((p) => p.id).join(',');
      next[key] = { value: out[field], pieces };
    }
    if ('body' in patch && isStored(out.body)) out.text_content = snippetOf(patch.body); // its first words, for previews
    await Doc.update(id, out);
  } catch (err) {
    // tidy up, unless the save did arrive and only its answer was lost
    fields.forEach((f) => known.delete(`${id}:${f}`)); // the next save starts afresh
    if (fresh.length) {
      Doc.get(id).then((d) => { const used = new Set(fields.flatMap((f) => idsOf(d[f]))); return some(fresh.filter((p) => !used.has(p)), 3, (p) => Part.delete(p)); }).catch(() => {});
    }
    throw err;
  }
  for (const field of fields) {
    const key = `${id}:${field}`, had = known.get(key), now = next[key];
    if (now) known.set(key, now); else known.delete(key);
    if (!had && !now) continue;
    // remove the pieces this replaces
    try {
      const keep = new Set((now?.pieces || []).map((p) => p.id)), gone = new Set([...idsOf(before[field]), ...(had?.pieces || []).map((p) => p.id)]);
      await some([...gone].filter((x) => !keep.has(x)), 3, (x) => Part.delete(x));
    } catch (err) { console.warn('Old pieces', err); }
  }
  return out;
}

/** Creates a document, with long texts given in full. */
export async function createDoc(rec) {
  const long = Object.fromEntries(Object.keys(ROOM).filter((f) => typeof rec[f] === 'string' && bytesIn(rec[f]) > PLAIN).map((f) => [f, rec[f]]));
  if (!Object.keys(long).length) return Doc.create(rec);
  const made = await Doc.create({ ...rec, ...Object.fromEntries(Object.keys(long).map((f) => [f, ''])) });
  try { return { ...made, ...(await saveDoc(made.id, long)) }; }
  catch (err) { await Doc.delete(made.id).catch(() => {}); deleteParts(made.id); throw err; }
}

export const deleteParts = (id) => Part.deleteMany({ document_id: id }).catch(() => {});

// The first words of some HTML.
function snippetOf(html) {
  const d = new DOMParser().parseFromString(html.slice(0, 6000).replace(/<[^>]*$/, '').replace(/<\/(p|h[1-6]|li|blockquote)>/g, '$& '), 'text/html');
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 600) || ' ';
}