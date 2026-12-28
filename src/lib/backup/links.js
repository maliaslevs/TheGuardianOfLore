// The links inside records: to other records (by id) and to uploaded files (by address).
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

const squeeze = (text) => { const u = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const open = (z) => strFromU8(inflateSync(Uint8Array.from(atob(z), (ch) => ch.charCodeAt(0))));

// Runs fn over every text in a value, keys included, and inside squeezed ones (large floorplans and towns).
export function through(v, fn) {
  if (typeof v === 'string') {
    if (v.startsWith('{') && v.includes('"z":"')) { try { const o = JSON.parse(v); if (typeof o.z === 'string') { const was = open(o.z), now = fn(was); return now === was ? v : JSON.stringify({ ...o, z: squeeze(now) }); } } catch { /* not squeezed after all */ } }
    return fn(v);
  }
  if (Array.isArray(v)) return v.map((x) => through(x, fn));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [fn(k), through(x, fn)]));
  return v;
}

const LINK = /https?:\/\/[^\s"'<>\\]+/g, LINK_OR_ID = /https?:\/\/[^\s"'<>\\]+|[0-9a-f]{24}/g, ID = /[0-9a-f]{24}/g;
// An address as it was written, without what follows it in the text: “…a.png).” or url(&quot;…a.png&quot;)
function tidy(m) {
  let u = m.split(/&(?:quot|#39|apos|lt|gt);/)[0];
  for (;;) { const end = u.at(-1); if (/[.,;:!?\]}]/.test(end) || (end === ')' && (u.split(')').length > u.split('(').length))) u = u.slice(0, -1); else return u; }
}

// Uploaded to this app, as far as an address tells. Fields that only ever hold uploads show where those are kept.
const homes = new Set(), UPLOADS = ['heightmap_url', 'ocean_paint_url', 'preview_url', 'thumbnail_url', 'original_url', 'file_url'];
export function learnHosts(recs) { for (const list of Object.values(recs)) for (const r of list) for (const k of UPLOADS) if (typeof r[k] === 'string' && r[k].startsWith('http')) try { homes.add(new URL(r[k]).host); } catch { /* not an address */ } }
export function isAppFile(url) {
  try {
    const u = new URL(url), here = typeof window === 'undefined' ? '' : window.location.host;
    if (homes.has(u.host)) return u.pathname.length > 1;
    return /\/(files|storage|public|images)\//.test(u.pathname) && (u.host === here || /(^|\.)(base44\.(app|com|io)|supabase\.co)$|^guardian\.localhost$/.test(u.host));
  } catch { return false; }
}

// The addresses in one record that may be files. `sure`: uploaded here, so it should be there;
// the others are pictures from other websites, which don't always let themselves be copied.
const PICTURES = ['cover_image', 'cover_url', 'image_url', 'thumbnail_url', 'heightmap_url', 'file_url', 'original_url', 'preview_url', 'preview_image', 'ocean_paint_url', 'pronunciation_audio_url'];
export function filesIn(type, r) {
  const out = new Map(), add = (u, sure) => out.set(u, out.get(u) || sure);
  for (const [k, v] of Object.entries(r)) {
    if ((PICTURES.includes(k) || (type === 'MediaAsset' && k === 'url')) && /^https?:\/\/\S+$/.test(v)) { add(v, isAppFile(v)); continue; }
    if (k === 'gallery' && typeof v === 'string') try { for (const p of JSON.parse(v)) if (/^https?:/.test(p?.url)) add(p.url, isAppFile(p.url)); } catch { /* not a list */ }
    through(v, (s) => { if (s.includes('://')) for (const m of s.match(LINK) || []) { const u = tidy(m); if (isAppFile(u)) add(u, true); } return s; });
  }
  return out;
}

// → fn for `through`: points ids at new ids, and file addresses at new addresses.
// Uploaded 3D models have an address of another kind (no http), which plans and buildings hold in the middle of their text.
// An address isn't searched for ids when it is a file's: its name may hold one.
export const relinker = (ids, urls = new Map()) => { const own = [...urls].filter(([u]) => u.length > 8 && !/^https?:/.test(u)); return (s) => {
  if (ids.has(s)) return ids.get(s); if (urls.has(s)) return urls.get(s);
  const at = own.filter(([u]) => s.includes(u)); if (at.length) { const [u, now] = at[0]; return s.split(u).map(relinker(ids, new Map([...urls].filter(([k]) => k !== u)))).join(now); }
  return s.replace(LINK_OR_ID, (m) => {
    if (!m.startsWith('http')) return ids.get(m) || m;
    const u = tidy(m); if (urls.has(u)) return urls.get(u) + m.slice(u.length);
    return isAppFile(u) ? m : m.replace(ID, (id) => ids.get(id) || id);
  });
}; };
export const maskIds = (s) => s.replace(ID, '#');
export const opened = (v) => { let text = v; if (typeof v === 'string' && v.startsWith('{') && v.includes('"z":"')) through(v, (s) => { text = s; return s; }); return text; };
