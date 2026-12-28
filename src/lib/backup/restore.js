// Puts a backup (see download.js) back into an account.
//
// Everything in the file is matched with what the account has: by id; by the
// record it was brought back as before (RestoredRecords keeps those pairs); or,
// failing that, by being the same. What has no match can be added, so using the
// same file twice, or again after a lost connection, never doubles anything.
import { onDesktop } from '@/lib/desktop';
import { base44 } from '@/api/base44Client';
import { openZip } from '@/lib/zipFile';
import { createDoc, saveDoc } from '@/lib/longText';
import { deleteUniverse } from '@/lib/deleteUniverse';
import { saveMapSettings } from '@/hooks/useMapSettings';
import { saveMapKeybinds } from '@/hooks/useMapKeybinds';
import { filesIn, learnHosts, maskIds, opened, relinker, through } from './links';
import { harmless } from './harmless';
import { hallFiles, hallKept, hallOf } from './hall';
import { KIND, VERSION } from './download';
import { LONG, TYPES, codeOf, count, nameOf, pool, readAccount, steady, universeFinder } from './records';

const OWN = new Set(['id', 'created_date', 'updated_date', 'created_by', 'created_by_id', 'app_id', 'entity_name', 'is_sample', 'is_deleted', 'deleted_date', 'environment', 'drawing_missing', 'text_missing']); // the server's, or ours
const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !OWN.has(k) && !/^[_$]/.test(k) && v !== null && v !== undefined));
const isBig = (r) => LONG.some((f) => typeof r[f] === 'string' && r[f].length > 6000);

// ── opening the file ──
export async function openBackup(file) {
  const notOne = () => new Error('This isn’t a file from The Guardian of Lore. Choose a backup or a shared universe: its name ends in .lorebackup.');
  const zip = await openZip(file).catch((err) => { if (/damaged/.test(err.message) && !/backup/i.test(file.name || '')) throw notOne(); throw err; });
  const main = zip.names.filter((n) => /(^|\/)backup\.json$/.test(n) && !n.startsWith('__MACOSX')).sort((a, b) => a.length - b.length)[0]; if (!main) throw notOne();
  const root = main.slice(0, -'backup.json'.length); let info; try { info = JSON.parse(await zip.text(main)); } catch (err) { if (/damaged|too old/.test(err.message)) throw err; throw notOne(); }
  if (info?.kind !== KIND) throw notOne();
  if (info.version > VERSION) throw new Error('This backup was made by a newer version of the app. Reload the page and try again.');
  const recs = Object.fromEntries(TYPES.map((t) => [t, []])), said = info.share && typeof info.share === 'object' ? info.share : null, words = (v, most) => (typeof v === 'string' ? v.trim().slice(0, most) : ''); let cleaned = 0;
  for (const type of TYPES) {
    const names = zip.names.filter((n) => n.startsWith(`${root}records/${type}-`) && /-\d+\.json$/.test(n)).sort((a, b) => +a.match(/(\d+)\.json$/)[1] - +b.match(/(\d+)\.json$/)[1]);
    for (const n of names) recs[type].push(...JSON.parse(await zip.text(n)).filter((r) => r && typeof r === 'object' && typeof r.id === 'string').map((r) => { const [safe, hit] = harmless(r); if (hit) cleaned += 1; return safe; }));
    if (info.counts?.[type] && recs[type].length !== info.counts[type]) throw new Error('Part of this backup is missing. Use the file as it was downloaded.');
  }
  learnHosts(recs); const files = new Map((info.files || []).filter((f) => f?.url && zip.has(root + f.path)).map((f) => [f.url, f]));
  if (info.settings?.map_settings) info.settings.map_settings = harmless(info.settings.map_settings)[0];
  return { info, hall: said ? null : hallOf(info.settings), share: said && { by: words(said.by, 80), note: words(said.note, 2000) }, cleaned, recs, files, readFile: (f) => zip.blob(root + f.path, f.type) };
}

// ── matching ──
const OWNERS = ['universe_id', 'world_id', 'map_id', 'continent_id', 'language_id', 'writing_system_id', 'document_id', 'board_id', 'group_id'];
const FIRST = ['Universe', 'World', 'WorldMap', 'Language', 'WritingSystem', 'Document', 'Board', 'FamilyBoard', 'CareerGroup']; // what others belong to is matched before them
// There is one of each of these, whatever else it says
const ONLY = { LoreCategory: ['name'], ResourceCategory: ['name'], MediaAsset: ['url'], Calendar: ['scope', 'universe_id', 'world_id'], GlobeEraLayout: ['world_id', 'era_id'] };
const same = (v) => (typeof v === 'string' ? opened(v) : v && typeof v === 'object' ? JSON.stringify(v) : v);
const isEmpty = (v) => v === null || v === undefined || v === '';
function likeness(type, r, link) { // two records with the same likeness are the same thing (`link`: how ids are now)
  if (ONLY[type]) return ONLY[type].map((k) => link(String(r[k] || '')).trim().toLowerCase()).join('|');
  return JSON.stringify(Object.entries(bare(r)).filter(([, v]) => !isEmpty(v)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, OWNERS.includes(k) && typeof v === 'string' ? link(v) : typeof same(v) === 'string' ? maskIds(same(v)) : v]));
}
// The fields that differ → what an update should say to make `now` like `then`; null if none do.
function difference(then, now) {
  const a = bare(then), b = bare(now), patch = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!(isEmpty(a[k]) && isEmpty(b[k])) && a[k] !== b[k] && same(a[k]) !== same(b[k])) patch[k] = k in a ? a[k] : typeof b[k] === 'string' ? '' : null;
  return Object.keys(patch).length ? patch : null;
}

const readPairs = async () => {
  const pairs = new Map();
  try { let cursor = null; do { const p = await steady(() => base44.entities.RestoredRecords.filter({}, { limit: 500, ...(cursor ? { cursor } : { sort: 'created_date' }) }), true); for (const r of p.items) for (const x of String(r.pairs || '').split(',')) { const [a, b] = x.split('>'); if (a && b) pairs.set(a, [...(pairs.get(a) || []), b]); } cursor = p.has_more ? p.next_cursor : null; } while (cursor); }
  catch (err) { console.warn('No list of things brought back before', err); }
  return pairs;
};

// Compares a backup with the account.
// → { here, universes: [{ id, name, clash, gone, total, missing, changed }], shared: { … }, kept, make, … }
export async function lookAt(backup, onStep = () => {}) {
  const [{ recs: here }, pairs] = await Promise.all([readAccount(onStep), readPairs()]);
  const ids = new Map(), kept = [], make = {}, scope = new Map(), find = universeFinder(backup.recs);
  const line = (id, name) => ({ id, name, total: 0, missing: 0, changed: 0 }), lines = new Map(backup.recs.Universe.map((u) => [u.id, line(u.id, u.name || 'Untitled')])), shared = line('', '');
  for (const type of [...FIRST, ...TYPES.filter((t) => !FIRST.includes(t))]) {
    const now = new Map(here[type].map((r) => [r.id, r])), taken = new Set(), todo = []; make[type] = [];
    const since = (id, deep = 0) => { for (const b of [...(pairs.get(id) || [])].reverse()) { if (now.has(b) && !taken.has(b)) return b; const c = deep < 9 && since(b, deep + 1); if (c) return c; } return null; };
    for (const r of backup.recs[type]) { if (now.has(r.id)) { ids.set(r.id, r.id); taken.add(r.id); kept.push([type, r, now.get(r.id), 'id']); } else todo.push(r); }
    const link = relinker(ids), twins = new Map(), left = [];
    for (const r of todo) { const b = since(r.id); if (b) { ids.set(r.id, b); taken.add(b); kept.push([type, r, now.get(b), 'again']); } else left.push(r); }
    if (left.length) for (const h of here[type]) if (!taken.has(h.id)) { const key = likeness(type, h, (s) => s); twins.set(key, [...(twins.get(key) || []), h]); }
    for (const r of left) {
      const twin = twins.get(likeness(type, r, link))?.shift(); if (twin) { ids.set(r.id, twin.id); kept.push([type, r, twin, 'twin']); } else make[type].push(r);
    }
  }
  const lineOf = (type, r) => { const u = find(type, r); scope.set(`${type}:${r.id}`, u); return lines.get(u) || shared; };
  for (const type of TYPES) for (const r of make[type]) { const l = lineOf(type, r); l.total += 1; l.missing += 1; }
  // Has it changed? Compared as if everything still had the ids it has in the backup.
  const older = new Map(), trace = (old, id, deep = 0) => { for (const b of pairs.get(id) || []) if (deep < 9 && b !== old && !older.has(b)) { older.set(b, old); trace(old, b, deep + 1); } };
  for (const type of TYPES) for (const r of backup.recs[type]) trace(r.id, r.id); for (const [, r, h] of kept) if (r.id !== h.id) older.set(h.id, r.id);
  // (A shared universe leaves some things out on purpose, so opened by the one who shared it, that isn't a change.)
  const back = relinker(older), changed = new Set(); for (const [type, r, h, how] of kept) { const l = lineOf(type, r); l.total += 1; if (how !== 'twin' && !(backup.share && how === 'id') && ![r, h].some((x) => x.drawing_missing || x.text_missing) && difference(r, through(bare(h), back))) { l.changed += 1; changed.add(r); } }
  const names = new Set(here.Universe.map((u) => (u.name || '').trim().toLowerCase())); for (const l of lines.values()) { l.clash = names.has(l.name.trim().toLowerCase()); l.gone = make.Universe.some((u) => u.id === l.id); }
  return { here, older, kept, changed, make, universes: [...lines.values()], shared, scope: (type, r) => scope.get(`${type}:${r.id}`) || '' };
}

// ── putting it back ──
const refused = (err) => [400, 404, 413, 422, 500].includes(codeOf(err)); // this record, not the connection
function* batches(rows, sizeOf) { let part = [], size = 0; for (const r of rows) { const n = JSON.stringify(sizeOf ? sizeOf(r) : r).length; if (part.length && (part.length >= 100 || size + n > 900000)) { yield part; part = []; size = 0; } part.push(r); size += n; } if (part.length) yield part; }
// Sends a batch; if the server refuses it, halves it until only the bad ones are left out.
async function send(list, fn, onBad) { try { await steady(() => fn(list)); } catch (err) { if (!refused(err)) throw err; if (list.length === 1) { console.error('Not restored', list[0], err); onBad(list[0], err); return; } const half = list.length >> 1; await send(list.slice(0, half), fn, onBad); await send(list.slice(half), fn, onBad); } }

// Is this file still where it was? (The desktop app brings every file in: one that is online isn't there without internet.)
const alive = async (url) => { if (onDesktop && new URL(url, window.location.href).origin !== window.location.origin) return false; for (const method of ['HEAD', 'GET']) { const stop = new AbortController(); try { const res = await fetch(url, { method, signal: stop.signal, cache: 'no-store' }); if (res.ok) return true; if ([404, 410].includes(res.status)) return false; } catch { /* try the other way */ } finally { stop.abort(); } } return false; };
const titleOf = (r) => r.name || r.title || r.label || r.word || r.text || 'Untitled';

// what: { universes: Set of ids, shared, settings, hall, as: 'missing' | 'copies', rewind }
// → { added, back, linked, uploaded, problems }; when it stops part of the way, the error says so.
export async function restoreBackup(backup, look, what, onStep = () => {}) {
  const copies = what.as === 'copies', chosen = (type, r) => { const u = look.scope(type, r); return u ? what.universes.has(u) : what.shared; }, inCopy = (type, r) => copies && !!look.scope(type, r);
  const ids = new Map(), make = {}, problems = [], out = { added: 0, back: 0, uploaded: 0, problems };
  for (const [type, r, h] of look.kept) if (!inCopy(type, r)) ids.set(r.id, h.id);
  for (const type of TYPES) { const lost = new Set(look.make[type]); make[type] = backup.recs[type].filter((r) => chosen(type, r) && (inCopy(type, r) || lost.has(r))); }
  const rewind = what.rewind && !copies ? look.kept.filter(([type, r]) => look.changed.has(r) && chosen(type, r)) : [];

  // Files that are still where they were keep their address; the others are uploaded again.
  const urls = new Map(), need = new Map(), models = [];
  for (const [type, r] of [...Object.entries(make).flatMap(([t, l]) => l.map((x) => [t, x])), ...rewind]) { for (const u of filesIn(type, r).keys()) if (backup.files.has(u)) need.set(u, backup.files.get(u)); if (type === 'CharacterAsset' && backup.files.has(r.file_uri)) models.push(backup.files.get(r.file_uri)); }
  if (what.hall && backup.hall) for (const u of hallFiles(backup.hall).keys()) if (backup.files.has(u)) need.set(u, backup.files.get(u));
  let done = 0; const total = need.size + models.length; onStep({ step: 'check', done, total });
  const fileOf = async (f) => new File([await backup.readFile(f)], f.path.split('/').pop().replace(/^\d+ /, ''), { type: f.type || 'application/octet-stream' }), core = base44.integrations.Core;
  await pool([...need], 6, async ([url, f]) => {
    if (!(await alive(url))) try { const file = await fileOf(f), { file_url } = await steady(() => core.UploadFile({ file })); if (file_url) { urls.set(url, file_url); out.uploaded += 1; } } catch (err) { console.error(err); problems.push(`The file “${f.path.split('/').pop().slice(6)}” could not be uploaded (${err.message}).`); }
    onStep({ step: 'check', done: ++done, total });
  });
  await pool(models, 2, async (f) => {
    const there = await core.CreateFileSignedUrl({ file_uri: f.url, expires_in: 120 }).then((s) => alive(s.signed_url), () => false);
    if (!there) try { const file = await fileOf(f), { file_uri } = await steady(() => core.UploadPrivateFile({ file })); if (file_uri) { urls.set(f.url, file_uri); out.uploaded += 1; } } catch (err) { console.error(err); problems.push(`The 3D model “${f.path.split('/').pop().slice(6)}” could not be uploaded (${err.message}).`); }
    onStep({ step: 'check', done: ++done, total });
  });

  const link = relinker(ids, urls), E = base44.entities, made = [], all = count(make); let wrote = 0, news = [], keepNote = true;
  const note = async (last) => { // which new record is which old one, for the next time
    while (keepNote && !copies && (news.length >= 360 || (last && news.length))) { const pairs = news.splice(0, 360).join(','); try { await steady(() => E.RestoredRecords.create({ pairs })); } catch (err) { console.warn('Could not note what was brought back', err); keepNote = false; } }
  };
  const step = (n) => { wrote += n; onStep({ step: 'write', done: Math.min(wrote, all), total: all }); };
  const born = (type, r, id, sent) => { ids.set(r.id, id); if (type !== 'Universe' || !copies) news.push(`${r.id}>${id}`); made.push([type, r, id, sent]); out.added += 1; };
  const bad = (type) => (r, err) => { problems.push(`${nameOf(type, 1)} “${String(titleOf(r)).slice(0, 60)}” was refused by the server (${err.message}).`); };
  const day = new Date(backup.info.exported_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const fresh = (type, r) => { const f = through(bare(r), link); if (type === 'Universe' && copies && look.universes.find((l) => l.id === r.id)?.clash) f.name = `${f.name} (backup of ${day})`; return f; };

  const patch = async (rows, onDone = () => {}) => { // [type, id, fields]
    const by = {}; for (const [type, id, p] of rows) (by[type] ||= []).push({ id, ...p });
    for (const [type, list] of Object.entries(by)) {
      if (type === 'Document') for (const { id, ...p } of list) { await send([p], async ([x]) => { await saveDoc(id, x); }, bad(type)); onDone(1); }
      else for (const part of batches(list)) { await send(part, (l) => E[type].bulkUpdate(l), bad(type)); onDone(part.length); }
    }
  };
  try {
    onStep({ step: 'write', done: 0, total: all });
    for (const type of TYPES) {
      const big = type === 'Document' ? make[type].filter(isBig) : [], rows = make[type].filter((r) => !big.includes(r));
      for (const part of batches(rows)) {
        await send(part, async (list) => {
          const sent = list.map((r) => fresh(type, r)), back = [...(await E[type].bulkCreate(sent) || [])]; if (back.length !== list.length) throw new Error('The server did not keep everything it was sent.');
          const is = (s, b) => b && Object.entries(s).every(([k, v]) => typeof v === 'object' || !(k in b) || b[k] === v);
          list.forEach((r, i) => { let at = is(sent[i], back[i]) ? i : back.findIndex((b) => is(sent[i], b)); if (at < 0) at = back[i] ? i : back.findIndex(Boolean); born(type, r, back[at].id, sent[i]); back[at] = null; });
        }, bad(type));
        step(part.length); await note();
      }
      // a long document goes in on its own, text and all, or not at all
      for (const r of big) { await send([r], async () => { const sent = fresh(type, r), d = await createDoc(sent); born(type, r, d.id, sent); }, bad(type)); step(1); }
    }
    await note(true);

    // links to what was made later; then what was here all along finds what came back; then older versions
    onStep({ step: 'link', done: 0, total: 0 });
    const redo = made.flatMap(([type, r, id, sent]) => { const now = through(bare(r), link); if (type === 'Universe') now.name = sent.name; const p = Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(sent[k]))); return Object.keys(p).length ? [[type, id, p]] : []; });
    const moved = new Map([...ids].filter(([a, b]) => a !== b)); for (const [was, old] of look.older) if (ids.has(old) && ids.get(old) !== was) moved.set(was, ids.get(old)); // (also what was brought back before and lost again)
    if (!copies && moved.size) {
      const relink = relinker(moved), back = new Set(rewind.map(([, , h]) => h.id));
      for (const type of TYPES) for (const h of look.here[type]) { if (back.has(h.id) || h.drawing_missing || h.text_missing) continue; const now = bare(h), next = through(now, relink), p = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== now[k] && JSON.stringify(v) !== JSON.stringify(now[k]))); if (Object.keys(p).length) redo.push([type, h.id, p]); }
    }
    let k = 0; await patch(redo, (n) => onStep({ step: 'link', done: (k += n), total: redo.length }));
    const old = rewind.flatMap(([type, r, h]) => { const p = difference(through(bare(r), link), h); return p ? [[type, h.id, p]] : []; }); k = 0;
    await patch(old, (n) => { out.back += n; onStep({ step: 'rewind', done: (k += n), total: old.length }); });
  } catch (err) {
    console.error(err); await note(true).catch(() => {});
    if (!copies) throw Object.assign(new Error(`It stopped after ${out.added} of ${all} (${err.message || 'the connection was lost'}). Nothing you had was lost. Choose the same file again to go on from here.`), { partly: true });
    let tidyOk = true; for (const [type, , id] of made) if (type === 'Universe') await deleteUniverse(id).catch(() => { tidyOk = false; });
    throw new Error(`It stopped part of the way (${err.message || 'the connection was lost'}). ${tidyOk ? 'The unfinished copies were removed again.' : `Delete the unfinished copies named “… (backup of ${day})” and try again.`} Everything else is as it was.`);
  }

  if (what.settings && backup.info.settings) try {
    const { map_settings: m, map_keybinds: b } = backup.info.settings;
    if (m) await saveMapSettings((s) => { const had = new Set((s.tree_brushes || []).map((t) => t.id)); const { multiverse_hall: _h, multiverse_furniture: _f, ...rest } = m.kept || {}, { multiverse_hall: h, multiverse_furniture: f } = s.kept || {}; /* the hall is chosen by itself, below */ return { ...m, kept: { ...rest, ...(h && { multiverse_hall: h }), ...(f && { multiverse_furniture: f }) }, tree_brushes: [...(s.tree_brushes || []), ...(m.tree_brushes || []).filter((t) => !had.has(t.id))] }; });
    if (b) await saveMapKeybinds(b);
  } catch (err) { console.error(err); problems.push(`Your Map Studio settings could not be brought back (${err.message}).`); }
  if (what.hall && backup.hall) try { const now = hallKept(backup.hall, link); await saveMapSettings((s) => ({ kept: { ...s.kept, ...now } })); try { for (const k of Object.keys(now)) localStorage.setItem(`gol-kept:${k}`, JSON.stringify(now[k])); } catch { /* storage unavailable */ } } catch (err) { console.error(err); problems.push(`The Akashic Records could not be furnished as they were (${err.message}).`); }
  return out;
}
