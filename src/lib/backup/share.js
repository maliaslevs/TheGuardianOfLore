// One universe out of an account, to give to someone else (see download.js).
//
// It goes with what it uses of the things all universes share (3D models, saved buildings,
// categories), and with nothing of the other universes: also not their names, which some
// things keep beside a link (a door to another planet says where it leads).
import { filesIn, through } from './links';
import { TYPES, universeFinder } from './records';

const PAPERS = ['Document', 'DocumentFolder', 'DocumentLink'], PLANS = ['BookSeries', 'Mislead'];
const PARENTS = ['language_id', 'writing_system_id', 'document_id', 'board_id', 'map_id'];
const ID = /[0-9a-f]{24}/g, NAMES = ['n', 'name', 'title', 'label'];
// Cards on a board that are about something that stays behind go too, and so do the lines to them
const PINNED = { TimelineBoardCard: ['document_id', 'lore_entry_id', 'map_id', 'event_id'], FamilyBoardCard: ['entry_id'], DocumentLink: ['document_id', 'target_id'] };
const LINES = { TimelineBoardLink: 'TimelineBoardCard', FamilyBoardLink: 'FamilyBoardCard' };
const low = (v) => String(v || '').trim().toLowerCase();
const parsed = (s) => { if (!/^\s*[[{]/.test(s)) return undefined; try { return JSON.parse(s); } catch { return undefined; } };

function mentions(r) { // every id and text in a record, looking inside squeezed ones
  const ids = new Set(), texts = []; through(r, (s) => { for (const m of s.match(ID) || []) ids.add(m); texts.push(s); return s; }); return { ids, text: texts.join('\n') };
}

// Takes out what a value says about things that stay behind.
function cut(v, gone) {
  const lost = (x) => typeof x === 'string' && x.length < 200 && (x.match(ID) || []).some((id) => gone.has(id));
  if (typeof v === 'string') { if (!(v.match(ID) || []).some((id) => gone.has(id))) return v; const o = parsed(v); return o && typeof o === 'object' ? JSON.stringify(cut(o, gone)) : v; }
  if (Array.isArray(v)) {
    const plain = v.length && v.every((x) => typeof x === 'string' && /^[0-9a-f]{24}$/.test(x));
    return v.filter((x) => !(plain && gone.has(x)) && !(x && typeof x === 'object' && gone.has(x.entry_id))).map((x) => cut(x, gone));
  }
  if (!v || typeof v !== 'object') return v;
  const about = Object.values(v).some((x) => lost(x) && parsed(x) === undefined), out = {};
  for (const [k, x] of Object.entries(v)) {
    if (lost(k) || (about && NAMES.includes(k) && typeof x === 'string')) continue;
    if (k === 'tp' && x && typeof x === 'object') { const doors = Object.fromEntries(Object.entries(x).filter(([, l]) => !(l && Object.values(l).some(lost)))); if (Object.keys(doors).length) out[k] = cut(doors, gone); continue; } // (doors that lead elsewhere: doorLinks.js)
    out[k] = cut(x, gone);
  }
  return out;
}

// what: { id: the universe, documents, plans: whether those go along }
// → { recs, left: [what stayed behind, in words] }
export function partOf(recs, { id, documents = true, plans = false }) {
  const find = universeFinder(recs), no = new Set([...(documents ? [] : PAPERS), ...(plans ? [] : PLANS)]), kept = Object.fromEntries(TYPES.map((t) => [t, new Map()])), free = new Map(), everyone = [];
  for (const type of TYPES) for (const r of recs[type]) { const u = find(type, r); everyone.push(r.id); if (no.has(type)) continue; if (u === id) kept[type].set(r.id, r); else if (!u && type !== 'Universe') free.set(r.id, [type, r]); }
  const all = () => Object.values(kept).flatMap((m) => [...m.values()]), has = (x) => Object.values(kept).some((m) => m.has(x));

  // boards: without the cards of what stays behind
  const known = new Set(everyone), away = (x) => !!x && known.has(x) && !has(x) && !free.has(x);
  for (const [type, keys] of Object.entries(PINNED)) for (const r of [...kept[type].values()]) if (keys.some((k) => away(r[k]) || (r[k] && free.has(r[k]) && no.has(free.get(r[k])[0])))) kept[type].delete(r.id);
  for (const [type, of] of Object.entries(LINES)) for (const r of [...kept[type].values()]) if (!kept[of].has(r.from_card_id) || !kept[of].has(r.to_card_id)) kept[type].delete(r.id);
  // pictures that only the documents use stay with them
  if (!documents) {
    const theirs = new Set(recs.Document.filter((d) => find('Document', d) === id).flatMap((d) => [...filesIn('Document', d).keys()])); 
    if (theirs.size) { for (const type of TYPES) if (type !== 'MediaAsset') for (const r of kept[type].values()) for (const u of filesIn(type, r).keys()) theirs.delete(u); for (const m of [...kept.MediaAsset.values()]) if (theirs.has(m.url)) kept.MediaAsset.delete(m.id); }
  }

  // what is used of the shared things, and what those use themselves
  const names = { LoreCategory: new Set(kept.LoreEntry.size ? [...kept.LoreEntry.values()].flatMap((e) => [low(e.custom_category), low(e.category)]) : []), ResourceCategory: new Set([...kept.TradeGood.values()].flatMap((g) => [low(g.custom_category), low(g.category)])) };
  const files = new Map([...free.values()].flatMap(([t, r]) => (t === 'CharacterAsset' && r.file_uri ? [[r.file_uri, r.id]] : t === 'MediaAsset' && r.url ? [[r.url, r.id]] : [])));
  let todo = all(); const take = (x) => { const f = free.get(x); if (!f) return; free.delete(x); kept[f[0]].set(x, f[1]); todo.push(f[1]); };
  while (todo.length) {
    const now = todo; todo = [];
    for (const r of now) { const { ids, text } = mentions(r); for (const x of ids) take(x); for (const [file, x] of files) if (free.has(x) && text.includes(file)) take(x); }
    for (const [x, [type, r]] of [...free]) if (PARENTS.some((k) => r[k] && has(r[k])) || names[type]?.has(low(r.name))) take(x);
  }

  // what is said about things that stay behind
  const gone = new Set(everyone.filter((x) => !has(x))), out = {}; let ties = 0;
  for (const type of TYPES) out[type] = [...kept[type].values()].map((r) => {
    const next = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === 'id') { next[k] = v; continue; }
      if (type === 'Universe' && ['parent_universe_id', 'branch_stardate', 'branch_note'].includes(k)) continue; // (as for a copy: duplicateUniverse.js)
      if (typeof v === 'string' && gone.has(v)) continue;
      if (k === 'time_flow' && typeof v === 'string' && gone.has(parsed(v)?.to)) { ties += 1; continue; } // (time tied to that of another universe)
      next[k] = typeof v === 'string' ? through(v, (s) => cut(s, gone)) : cut(v, gone);
    }
    return next;
  });

  const inIt = (types) => types.reduce((n, t) => n + recs[t].filter((r) => find(t, r) === id && !kept[t].has(r.id)).length, 0), left = [], docs = inIt(['Document']), secret = inIt(PLANS);
  if (docs) left.push(docs === 1 ? '1 document' : `${docs.toLocaleString()} documents`); if (secret) left.push(secret === 1 ? '1 series plan or mislead' : `${secret.toLocaleString()} series plans and misleads`);
  if (ties) left.push(ties === 1 ? '1 time tie to another universe' : `${ties} time ties to other universes`);
  return { recs: out, left };
}
