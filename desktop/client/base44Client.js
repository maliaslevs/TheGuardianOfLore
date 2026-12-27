// The desktop app's stand-in for src/api/base44Client.js: the same calls, answered by the library on
// this computer (main/library.js) instead of the online server.
import { wrapMaps } from '@/lib/mapStore';
import { wrapPins } from '@/lib/pinStore';
import { steady } from '@/lib/saveHub';
import { telling } from '@/lib/otherWindows';

const headers = { 'x-guardian': '1', 'content-type': 'application/json' };
const tidy = (_k, v) => (v === undefined ? null : v); // “undefined” would drop out of a question, and then it asks for everything
async function ask(op, type, args = {}) {
  let res; try { res = await fetch('/api/library', { method: 'POST', headers, body: JSON.stringify({ op, type, ...args }, args.q ? tidy : undefined) }); } catch { throw Object.assign(new Error('The library on this computer did not answer.'), { status: 503 }); }
  const text = await res.text(); if (!res.ok) { let message = 'Something went wrong'; try { message = JSON.parse(text)?.message || message; } catch { /* no words with it */ } throw Object.assign(new Error(message), { status: res.status, response: { status: res.status, data: { message } } }); }
  return JSON.parse(text);
}

// News of a change, for every window. Long fields are left empty in it, as online.
const listeners = new Map(), air = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('guardian-news');
const hear = ({ name, ...ev }) => { for (const f of listeners.get(name) || []) try { f(ev); } catch (err) { console.error(err); } };
if (air) air.onmessage = (e) => hear(e.data);
const tell = (name, type, r) => {
  let big = false; const data = {}; for (const [k, v] of Object.entries(r)) { const long = typeof v === 'string' && v.length > 10000; data[k] = long ? '' : v; big ||= long; }
  const news = { name, type, id: r.id, data: { ...data, ...(big ? { _oversize: true } : {}) }, timestamp: new Date().toISOString() }; air?.postMessage(news); setTimeout(() => hear(news));
};

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const entity = (name) => {
  const told = (type) => (r) => { tell(name, type, r); return r; }, toldAll = (type) => (l) => { l.forEach((r) => tell(name, type, r)); return l; };
  return {
    list: (sort, limit, skip, only) => (sort && typeof sort === 'object' ? ask('page', name, clean({ ...sort, only: sort.fields })) : ask('find', name, clean({ sort, limit, skip, only }))),
    filter: (q, sort, limit, skip, only) => (sort && typeof sort === 'object' ? ask('page', name, { q: q || {}, ...clean({ ...sort, only: sort.fields }) }) : ask('find', name, { q: q || {}, ...clean({ sort, limit, skip, only }) })),
    get: (id) => ask('get', name, { id }),
    create: (data) => ask('create', name, { data }).then(told('create')),
    bulkCreate: (list) => ask('createMany', name, { list }).then(toldAll('create')),
    update: (id, data) => ask('update', name, { id, data }).then(told('update')),
    bulkUpdate: (list) => ask('updateEach', name, { list }).then(toldAll('update')),
    updateMany: (q, data) => ask('updateWhere', name, { q, data }).then(toldAll('update')).then((l) => ({ success: true, updated: l.length, has_more: false })),
    delete: (id) => ask('remove', name, { id }).then((r) => { tell(name, 'delete', { id }); return { success: true, ...r }; }),
    deleteMany: (q) => ask('removeWhere', name, { q }).then((r) => ({ success: true, ...r })),
    subscribe: (f) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(f); return () => listeners.get(name).delete(f); },
  };
};
const made = new Map(), raw = steady(new Proxy({}, { get: (_t, k) => { if (typeof k !== 'string' || !/^[A-Z]\w*$/.test(k)) return undefined; if (!made.has(k)) made.set(k, entity(k)); return made.get(k); } }));

// as in src/api/base44Client.js
const wrapped = {
  WorldMap: wrapMaps(() => raw.WorldMap, () => raw.MapPart),
  SavedHouse: wrapMaps(() => raw.SavedHouse, () => raw.MapPart),
  MapPin: wrapPins(() => raw.MapPin, (keys) => import('@/lib/savedHouses').then((m) => m.housesFor(keys))),
};

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'application/json': 'json', 'audio/webm': 'webm', 'audio/mpeg': 'mp3' };
async function upload(file) {
  let name = file?.name || 'file'; if (!/\.\w{1,5}$/.test(name) && EXT[file?.type]) name += `.${EXT[file.type]}`;
  const res = await fetch(`/api/upload?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'x-guardian': '1', 'content-type': 'application/octet-stream' }, body: file });
  if (!res.ok) throw Object.assign(new Error('The file could not be kept on this computer. Is there room left?'), { status: res.status }); return (await res.json()).url;
}
const online = (what) => async () => { throw new Error(`${what} needs the online app: it isn’t in the desktop version.`); };

export const base44 = {
  entities: telling(new Proxy(raw, { get: (t, k) => wrapped[k] || t[k] })),
  integrations: { Core: {
    UploadFile: async ({ file }) => ({ file_url: await upload(file) }),
    UploadPublicFile: async ({ file }) => ({ file_url: await upload(file) }),
    UploadPrivateFile: async ({ file }) => ({ file_uri: await upload(file) }),
    CreateFileSignedUrl: async ({ file_uri }) => ({ signed_url: file_uri }),
    InvokeLLM: async () => { throw new Error('Choose an AI provider in AI Settings (profile menu).'); },
    TranscribeAudio: online('Dictation'), GenerateSpeech: online('Making a sound file'),
  } },
  auth: { me: () => ask('me'), updateMe: (data) => ask('setMe', undefined, { data }), isAuthenticated: async () => true, logout: () => {}, redirectToLogin: () => {}, setToken: () => {} },
};
