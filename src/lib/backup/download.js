// Makes a backup of a whole account: one zip file with every record and every
// uploaded file, that restore.js can put back here or anywhere else.
//
//   backup.json              what this is, from when, the list of files, Map Studio settings
//   records/LoreEntry-1.json every record of a kind, as the server holds it (long texts whole)
//   files/00001 map.png      the uploaded files
//   Read me.txt
import { base44 } from '@/api/base44Client';
import { zipWriter } from '@/lib/zipFile';
import { filesIn, learnHosts } from './links';
import { TYPES, count, pool, readAccount } from './records';

export const KIND = 'guardian-of-lore-multiverse-backup', VERSION = 1, EXTENSION = 'lorebackup';
const PRIVATE = ['created_by', 'created_by_id', 'app_id', 'entity_name', 'is_sample']; // whose it is isn't written in the file, so it can be given to someone else
const PIECE = 2e7;
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'application/json': 'json', 'audio/mpeg': 'mp3', 'audio/webm': 'webm' };

const README = (d) => `The Guardian of Lore: backup of ${d}

This file holds all your universes: planets, maps, lore cards, timelines, trade,
languages, documents, boards, and the pictures and other files that go with them.

To put it back: open the app, choose Backup on the first page, then Upload a backup.
You are asked what to bring back before anything changes.

To look inside: this is a zip file. Make a copy, change the end of its name from
.${EXTENSION} to .zip, and open it.

Not in it: your sign-in details and your AI settings and keys.
Anyone you give this file to can read everything in it.
`;

const get = async (url) => { for (let go = 0; ; go++) try { const res = await fetch(url); if (!res.ok) throw Object.assign(new Error(`${res.status}`), { status: res.status }); return await res.blob(); } catch (err) { if (go >= 2 || [401, 403, 404, 410].includes(err.status)) throw err; await new Promise((r) => setTimeout(r, 800 * 2 ** go)); } };
const nameFrom = (url, type) => { let n = ''; try { n = decodeURIComponent(new URL(url).pathname.split('/').pop()); } catch { /* no name */ } n = n.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(-60) || 'file'; return /\.\w{1,5}$/.test(n) ? n : `${n}.${EXT[type.split(';')[0]] || 'bin'}`; }; // eslint-disable-line no-control-regex

// onStep({ step, done, total, found }) · stopped(): true once the user has had enough
// → { blob, name, counts, files, bytes, problems, outside }
export async function makeBackup({ files: withFiles = true, onStep = () => {}, stopped = () => false } = {}) {
  const halt = () => { if (stopped()) throw Object.assign(new Error('stopped'), { stopped: true }); };
  const { recs, problems, me } = await readAccount((s) => { halt(); onStep({ step: 'read', ...s }); });
  const now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`, z = zipWriter();
  await z.add('Read me.txt', README(now.toLocaleString()));

  learnHosts(recs); const wanted = new Map(); if (withFiles) for (const t of TYPES) for (const r of recs[t]) for (const [u, sure] of filesIn(t, r)) wanted.set(u, wanted.get(u) || sure);
  const models = withFiles ? recs.CharacterAsset.filter((a) => a.file_uri) : [], list = []; let done = 0, outside = 0, n = 0, turn = Promise.resolve();
  const total = wanted.size + models.length, keep = (url, blob, name, extra) => { // one at a time into the zip
    const path = `files/${String(++n).padStart(5, '0')} ${name}`; list.push({ path, url, type: blob.type || '', size: blob.size, ...extra });
    turn = turn.then(() => z.add(path, blob, { squeeze: /json|svg|octet-stream|text/.test(blob.type) })); return turn;
  };
  onStep({ step: 'files', done, total });
  await pool([...wanted], 6, async ([url, sure]) => {
    halt(); try { const b = await get(url); await keep(url, b, nameFrom(url, b.type)); } catch (err) { if (!sure) outside += 1; else problems.push(`A file could not be copied (${err.status === 404 ? 'it is no longer there' : err.message}): ${nameFrom(url, '')}`); }
    onStep({ step: 'files', done: ++done, total });
  });
  await pool(models, 3, async (a) => {
    halt(); try { const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: a.file_uri, expires_in: 600 }), b = await get(signed_url); await keep(a.file_uri, b, `${a.name || 'model'}.${a.format || 'glb'}`.replace(/[\\/:*?"<>|]+/g, '_'), { private: true }); } catch (err) { problems.push(`The 3D model “${a.name || 'Untitled'}” could not be copied (${err.message}).`); }
    onStep({ step: 'files', done: ++done, total });
  });
  await turn; halt(); onStep({ step: 'pack', done: 0, total: TYPES.length });

  const counts = {};
  for (const [i, type] of TYPES.entries()) {
    if (recs[type].length) counts[type] = recs[type].length;
    let part = [], size = 0, k = 0; const flush = async () => { if (part.length) await z.add(`records/${type}-${++k}.json`, `[${part.join(',\n')}]`, { squeeze: true }); part = []; size = 0; };
    for (const r of recs[type]) { const s = JSON.stringify(Object.fromEntries(Object.entries(r).filter(([key, v]) => !PRIVATE.includes(key) && v !== null))); part.push(s); size += s.length; if (size > PIECE) await flush(); }
    await flush(); halt(); onStep({ step: 'pack', done: i + 1, total: TYPES.length });
  }
  const kept = {}; for (const k of ['map_settings', 'map_keybinds']) if (me[k]) kept[k] = me[k];
  await z.add('backup.json', JSON.stringify({ kind: KIND, version: VERSION, exported_at: now.toISOString(), counts, with_files: withFiles, universes: recs.Universe.map((u) => ({ id: u.id, name: u.name })), settings: kept, files: list, problems }, null, 1), { squeeze: true });
  return { blob: z.finish(), name: `Guardian of Lore backup ${day}.${EXTENSION}`, counts, records: count(recs), files: list.length, problems, outside };
}
