import { base44 } from '@/api/base44Client';
import { loadCareers, careerOnPlanet, fetchAll } from '@/lib/careers';
import { eraStardateToDate } from '@/lib/eraStardate';
import { buildMentionIndex, familyOf } from '@/lib/mentions';
import { parseFieldTypes, parsePlanetTemplates, resolveFieldConfig } from '@/lib/planetTemplates';
import { computeSnapshotFromEvent, formatPlanetaryDate } from '@/lib/planetaryCalendar';
import { timelineWorldId } from '@/lib/pocketUniverses';
import { speciesKind } from '@/lib/loreTemplates';
import { formatUniversalStardate } from '@/lib/universalStardate';

// What the books, scrolls and boards of a room are filled with.
const e = base44.entities, safe = (p) => p.catch((err) => { console.error(err); return []; });

// Whose library a page of the app belongs to: '/world/w1/lore' → { scope: 'world', id: 'w1' }
export const homeOfPage = (to) => { const m = /^\/(world|universe)\/([^/?#]+)/.exec(to || ''); return m ? { scope: m[1], id: m[2] } : null; };
// What an address inside the app is: { kind: 'card' | 'language' | 'good' | 'career' | 'document' | 'board' | 'map', id, world } or null
export function readLink(href) {
  let u; try { u = new URL(href, window.location.origin); } catch { return null; } if (u.origin !== window.location.origin) return { out: true, to: href };
  const to = u.pathname + u.search + u.hash, p = u.pathname.split('/').filter(Boolean), q = u.searchParams, edit = q.has('edit');
  if (p[0] === 'language' && p[1]) return { kind: 'language', id: p[1], to };
  if (p[0] === 'world' && p[2]) { const kind = { lore: 'card', resource: 'good', documents: 'document', boards: 'board' }[p[2]]; if (kind && p[3]) return { kind, id: p[3], world: p[1], to, edit }; if (p[2] === 'economy' && q.get('career')) return { kind: 'career', id: q.get('career'), world: p[1], to }; if (p[2] === 'map' && q.get('map')) return { kind: 'map', id: q.get('map'), world: p[1], to }; }
  return { to };
}

// Where it all is: the universe and its planets.
export async function loadBase({ scope, id }) {
  const world = scope === 'world' ? await e.World.get(id) : null, universeId = world ? world.universe_id : id;
  const [universe, worlds] = await Promise.all([e.Universe.get(universeId).catch(() => null), safe(e.World.filter({ universe_id: universeId }, 'name', 500))]);
  return { scope, id, world, universe, universeId, worlds, name: (world || universe)?.name || '', nameOf: (w) => worlds.find((x) => x.id === w)?.name || '' };
}

// Every lore card of the universe, with what is needed to read one: other
// cards' names, calendars, languages, goods and careers.
export async function loadLore(base) {
  const q = { universe_id: base.universeId };
  const [entries, calendars, eras, languages, goods, careers, groups] = await Promise.all([safe(fetchAll(e.LoreEntry, q, 'title')), safe(e.Calendar.filter(q, '-updated_date')), safe(e.Era.filter(q, 'order_index')), safe(e.Language.filter(q, 'name')), safe(e.TradeGood.filter(q, 'name', 5000)), safe(fetchAll(e.Career, q, 'name')), safe(fetchAll(e.CareerGroup, q, 'sort_order'))]);
  const byId = new Map(entries.map((x) => [x.id, x])), index = buildMentionIndex(entries, { preferWorldId: base.world?.id || null }), days = calendarsOf(calendars, base.worlds), templates = new Map(), back = new Map();
  for (const w of base.worlds) templates.set(w.id, parsePlanetTemplates(w.lore_templates));
  for (const x of entries) for (const r of listOf(x.relationships)) if (r?.entry_id) (back.get(r.entry_id) || back.set(r.entry_id, []).get(r.entry_id)).push(x);
  const calendarOf = (w) => days.of(w) || days.star;
  const indexes = new Map(), indexFor = (w) => { if (!indexes.has(w)) { const x = buildMentionIndex(entries, { preferWorldId: w }); indexes.set(w, x && { ...x, familyOf: (id) => { const c = byId.get(id); return c ? familyOf(c) : id; } }); } return indexes.get(w); };
  return { base, entries, byId, index, indexFor, languages, goods: goods.filter((g) => g.name), careers: { careers: careers.filter((c) => c.name && !c.hidden), groups }, back, calendarOf,
    config: (card, field) => resolveFieldConfig({ templates: templates.get(card.world_id) || parsePlanetTemplates(''), category: card.category, customCategory: card.custom_category, field, speciesKind: speciesKind(card.species_subtype || 'animal', !!card.is_sentient), fieldTypes: parseFieldTypes(card.field_types) }),
    templatesOf: (w) => templates.get(w) || parsePlanetTemplates(''),
    resolveOf: (home) => (planet) => { const w = planet || home; return { planet: base.worlds.find((x) => x.id === w) || null, calendar: calendarOf(w) || null, eras: eras.filter((x) => !x.world_id || x.world_id === w) }; } };
}
export const listOf = (v) => { if (Array.isArray(v)) return v; try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
export const objectOf = (v) => { if (v && typeof v === 'object') return v; try { const x = JSON.parse(v || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
function calendarsOf(list, worlds) {
  const of = {}; let star = null; for (const c of list) { if (c.world_id) of[c.world_id] = of[c.world_id] || c; else star = star || c; }
  return { star, of: (w) => { const x = worlds.find((y) => y.id === w), id = x ? timelineWorldId(x) : w; return of[id] || of[w] || null; } };
}

// ── the timeline ── → { eras: [{ id, name, color, events }], events: [{ ev, date, local, place, color, era, cards }] } in order
export async function loadTimeline(base) {
  const q = { universe_id: base.universeId }, [all, eras, calendars, cards] = await Promise.all([safe(fetchAll(e.TimelineEvent, q, 'universal_stardate')), safe(e.Era.filter(q, 'order_index')), safe(e.Calendar.filter(q, '-updated_date')), safe(fetchAll(e.LoreEntry, q, 'title'))]);
  return timelineFrom({ base, all, eras, calendars, cards });
}
export function timelineFrom({ base, all, eras, calendars, cards }) {
  const days = calendarsOf(calendars, base.worlds), byId = new Map(cards.map((c) => [c.id, c])), on = new Set(base.worlds.filter((w) => w.enable_timeline !== false).map((w) => w.id)), mine = base.world && new Set([base.world.id, timelineWorldId(base.world)]);
  const when = (ev) => (ev.universal_stardate != null ? ev.universal_stardate : days.star && ev.year != null ? computeSnapshotFromEvent(ev.year, ev.month, ev.day, days.star).timestamp : 0);
  const rows = all.filter((ev) => (!ev.world_id ? true : mine ? mine.has(ev.world_id) : on.has(ev.world_id))).map((ev) => {
    const era = eras.find((x) => x.id === ev.era_id) || null, at = when(ev), cal = ev.world_id && days.of(ev.world_id), day = cal && eraStardateToDate(at, era, cal);
    return { ev, at, era, color: era?.color || '', place: ev.world_id ? base.nameOf(ev.world_id) : 'Whole universe', date: formatUniversalStardate(at, base.universe), local: day ? formatPlanetaryDate(day.year, day.month, day.day, cal, base.nameOf(ev.world_id)) : '', cards: [...new Set([...listOf(ev.linked_entry_ids), ...(ev.source_lore_entry_id ? [ev.source_lore_entry_id] : [])])].map((id) => byId.get(id)).filter(Boolean) };
  }).sort((a, b) => a.at - b.at || (Number(a.ev.order) || 0) - (Number(b.ev.order) || 0) || String(a.ev.title).localeCompare(String(b.ev.title)));
  return { rows, eras };
}

// ── the resource bank and careers ──
export async function loadGoods(base) {
  const q = { universe_id: base.universeId }, all = (await safe(fetchAll(e.TradeGood, q, 'name'))).filter((g) => g.name);
  return base.world ? all.filter((g) => !g.world_id || g.world_id === base.world.id) : all;
}
export async function loadWork(base) {
  const both = base.world ? await loadCareers(base.world.id, base.universeId).catch(() => ({ careers: [], groups: [] })) : { careers: await safe(fetchAll(e.Career, { universe_id: base.universeId }, 'name')), groups: await safe(fetchAll(e.CareerGroup, { universe_id: base.universeId }, 'sort_order')) };
  const [places, goods] = await Promise.all([safe(fetchAll(e.LoreEntry, { universe_id: base.universeId }, 'title')), loadGoods({ ...base, world: null })]), seen = new Set();
  return { ...both, careers: both.careers.filter((c) => c.name && !c.hidden && (!base.world || careerOnPlanet(c, base.world.id))).filter((c) => { const k = base.world ? c.id : c.name.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }), names: new Map([...places.map((x) => [x.id, { name: x.title, to: `/world/${x.world_id}/lore/${x.id}` }]), ...goods.map((g) => [g.id, { name: g.name, to: g.world_id ? `/world/${g.world_id}/resource/${g.id}` : null, g }])]) };
}

export const loadLanguages = (base) => safe(e.Language.filter({ universe_id: base.universeId }, 'name', 500));
export const loadWords = async (language) => { const [words, affixes] = await Promise.all([safe(fetchAll(e.Lexeme, { language_id: language.id }, 'word')), safe(e.Affix.filter({ language_id: language.id }))]); return { words, affixes }; };
export const loadPictures = () => safe(e.MediaAsset.list('-created_date', 1000)).then((l) => l.filter((x) => x.url));
export async function loadTaxa(base) {
  const [taxa, cards] = await Promise.all([safe(e.Taxon.filter({ universe_id: base.universeId }, 'name', 3000)), loadLore(base)]);
  return { taxa: taxa.filter((t) => t.name && (base.world ? !t.world_id || t.world_id === base.world.id : !t.world_id)), lore: cards, species: cards.entries.filter((x) => x.category === 'species' && (!base.world || x.world_id === base.world.id)) };
}
export const loadBoards = async (base) => (await safe(e.Board.filter(base.world ? { world_id: base.world.id } : { world_id: { $in: base.worlds.map((w) => w.id) } }, 'order', 1000)));
export const loadMaps = async (base) => (await safe(e.WorldMap.filter({ world_id: base.world.id }, 'name', 1000)));
