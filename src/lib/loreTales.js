import { base44 } from '@/api/base44Client';
import { untouched } from '@/lib/sea/cards';

// While something loads inside a planet or universe, the little stories shown are
// bits of its own lore: a line or two from each card, with the card's name.
const cache = new Map(); // 'world_id:<id>' → [blurbs]

const scopeHere = () => {
  const m = window.location.pathname.match(/^\/(world|universe)\/([^/]+)/);
  return m ? `${m[1] === 'world' ? 'world_id' : 'universe_id'}:${m[2]}` : null;
};
const plain = (html) => (new DOMParser().parseFromString(html, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
const KIND = { character: 'Character', location: 'Place', faction: 'Faction', artifact: 'Artifact', event: 'Event', history: 'History', religion: 'Religion', deity: 'Deity', species: 'Species', magic_system: 'Magic', recipe: 'Recipe', spell: 'Spell', illness: 'Illness', curse: 'Curse' };
const ID = /^[0-9a-f]{24}$/i;
// one field's value as words: a date "21-1-1@Era" as "Year 21, 1/1 (Era)", linked cards by their names
const said = (v, titles) => {
  if (Array.isArray(v)) return v.map((x) => said(x, titles)).filter(Boolean).join(', ');
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  let s = String(v).trim(); if (!s) return '';
  if (s.startsWith('[')) { try { return said(JSON.parse(s), titles); } catch { /* plain text */ } }
  if (ID.test(s)) return titles.get(s) || '';
  const d = s.match(/^(-?\d+)-(\d+)-(\d+)(?:@(.+))?$/); if (d) return `Year ${d[1]}, ${d[3]}/${d[2]}${d[4] ? ` (${d[4]})` : ''}`;
  return s.length > 70 ? `${s.slice(0, 67).trimEnd()}…` : s;
};
const fieldsOf = (e, titles) => {
  let f = {}; try { f = JSON.parse(e.structured_fields || '{}') || {}; } catch { return []; }
  const out = [], dated = typeof f.Date === 'string' && f.Date.includes('@');
  for (const [k, v] of Object.entries(f)) { if (out.length >= 4 || (dated && k === 'Era')) continue; const s = said(v, titles); if (s) out.push(`${k}: ${s}`); }
  return out;
};
const blurb = (titles) => (e) => {
  if (!e.title) return null;
  const fields = fieldsOf(e, titles);
  let text = '';
  if (e.body && !/^(zip|parts):/.test(e.body)) for (const s of plain(e.body).split(/(?<=[.!?])\s+/)) { if (text && text.length + s.length > (fields.length ? 160 : 220)) break; text = text ? `${text} ${s}` : s; }
  if (text.length > 260) text = `${text.slice(0, 257).trimEnd()}…`;
  if (text.length < 25 && !fields.length) return null;
  const kind = e.category === 'custom' ? e.custom_category : KIND[e.category];
  return [`${e.title}${kind ? ` (${kind})` : ''}`, fields.join(' · '), text].filter(Boolean).join(' — ');
};

// The blurbs for the page open now, if already fetched (null: none, or not yet)
export const loreTalesCached = () => cache.get(scopeHere()) || null;

// …fetched if need be; null outside a planet or universe, or when it has no lore to tell
export async function loreTalesHere() {
  const scope = scopeHere();
  if (!scope) return null;
  if (!cache.has(scope)) {
    const [key, id] = scope.split(':');
    const page = await base44.entities.LoreEntry.filter({ [key]: id }, { sort: '-updated_date', limit: 600 }).catch(() => null);
    const items = (page?.items || []).filter((e) => !untouched(e)).slice(0, 200), titles = new Map(items.map((e) => [e.id, e.title]));
    cache.set(scope, items.map(blurb(titles)).filter(Boolean));
  }
  const list = cache.get(scope);
  return list.length ? list : null;
}