import { templateFieldsJson } from '@/lib/loreTemplates';
import { isBeast, slimBeast } from '@/lib/beasts/spec';
import { CREATURES, HOMES, MOVES, creatureOf } from './creatures';
import { factsOf, fieldsOf } from './facts';
import { NERVES, comesAlive, goodLands, landsSaid, roamsOf, usualBand } from '@/lib/creature/wild';

// What a species card says of how its species looks and where it lives, and the cards every planet is given of the built-in
// sea creatures. (Nothing here needs 3D, so any list of cards may ask; see ours.js for the living waters themselves.)
//
// A species card keeps how its species looks beside a character's appearance, as LoreEntry.appearance:
//   { creature: { of: the built-in one this card is, look: whose shape: a built-in id, 'asset:<id>' of an upload, or 'beast': made in the creature maker, as `beast` says (see lib/beasts/spec.js), paint: { '#from' or 'm0': '#to' },
//     turn: [quarter turns], alive: an upload that moves by its own joints (see lib/creature/living.js), long: metres, move, homes: [], few, most, swims: whether it is met in the waters, food: 0 not good to eat, 1 good, 2 with care, roams, lands, often, nerve, band: how it lives on the land (see lib/creature/wild.js), pic: a small picture of it } }
const obj = (v) => { try { const o = typeof v === 'string' ? JSON.parse(v || '{}') : v; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const num = (v, a, b) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(a, Math.min(b, Number(v))) : undefined), HOME = new Set(HOMES.map(([k]) => k));

// → how a species looks, or null where its card says nothing of it
export function lookOf(card) {
  const q = card?.category === 'species' ? obj(card.appearance).creature : null; if (!q || typeof q !== 'object') return null; const of = creatureOf(q.of) ? q.of : '', look = creatureOf(q.look) || /^asset:./.test(q.look || '') || (q.look === 'beast' && isBeast(q.beast)) ? q.look : of;
  const paint = Object.fromEntries(Object.entries(q.paint || {}).filter(([k, v]) => /^(#[0-9a-f]{6}|m\d+)$/i.test(k) && /^#[0-9a-f]{6}$/i.test(v))), homes = (Array.isArray(q.homes) ? q.homes : []).filter((h) => HOME.has(h)), few = num(q.few, 1, 130), most = num(q.most, 1, 130);
  return { of, look, beast: look === 'beast' ? q.beast : null, paint, turn: Array.isArray(q.turn) ? q.turn : null, alive: !!q.alive && String(look).startsWith('asset:'), long: num(q.long, 0.02, 60), move: MOVES[q.move] ? q.move : '', homes, few, most: most === undefined ? undefined : Math.max(few || 1, most), swims: q.swims === undefined ? !!of : !!q.swims, food: [0, 1, 2].includes(q.food) ? q.food : undefined, roams: q.roams === undefined ? undefined : !!q.roams, lands: goodLands(q.lands), often: [1, 2, 3].includes(q.often) ? q.often : undefined, nerve: NERVES.some(([k]) => k === q.nerve) ? q.nerve : '', band: Array.isArray(q.band) && num(q.band[0], 1, 40) ? [num(q.band[0], 1, 40), Math.max(num(q.band[0], 1, 40), num(q.band[1], 1, 40) || 1)] : null, pic: typeof q.pic === 'string' && /^data:image\//.test(q.pic) ? q.pic : '' };
}
// → what to keep as the card's appearance: only what was changed (the picture is left out where one field can't hold it all)
const ROOM = 19000;
export function packLook(card, look) {
  const all = obj(card?.appearance), o = {}; if (look) { if (look.of) o.of = look.of; if (look.look && look.look !== look.of) o.look = look.look; if (o.look === 'beast') o.beast = slimBeast(look.beast); for (const k of ['paint']) if (Object.keys(look[k] || {}).length) o[k] = look[k]; if (look.turn) o.turn = look.turn; if (look.alive && o.look?.startsWith('asset:')) o.alive = 1; for (const k of ['long', 'few', 'most', 'move', 'pic']) if (look[k]) o[k] = look[k]; if (look.homes?.length) o.homes = look.homes; if ([0, 1, 2].includes(look.food)) o.food = look.food; if (look.swims !== !!look.of) o.swims = !!look.swims; if (comesAlive({ look: o.look, alive: o.alive })) { if (look.roams !== undefined && look.roams !== !look.swims) o.roams = look.roams ? 1 : 0; if (look.lands?.length) o.lands = look.lands; if (look.often && look.often !== 2) o.often = look.often; if (look.nerve && look.nerve !== 'wary') o.nerve = look.nerve; if (look.band) o.band = look.band; } }
  const next = { ...all }; delete next.creature; if (Object.keys(o).length) next.creature = o; if (!Object.keys(next).length) return ''; const out = JSON.stringify(next); if (out.length < ROOM || !o.pic) return out; const { pic: _, ...rest } = o; return JSON.stringify({ ...next, creature: rest }); // eslint-disable-line no-unused-vars
}
// a body that is not one of the built-in sea creatures
export const isOwn = (look) => look === 'beast' || String(look || '').startsWith('asset:');
export const speciesPicture = (card) => { const L = lookOf(card); if (!L) return ''; return L.pic || (L.look && !isOwn(L.look) && !Object.keys(L.paint).length ? creaturePicture(L.look) : ''); };
export const creaturePicture = (id) => `${import.meta.env?.BASE_URL || '/'}sea/pics/${id}.webp`;

// one creature as its card has it · base: the built-in one it is, or is most like
const USUAL = { homes: ['reef'], long: 0.4, move: 'fish', few: 1, most: 4, low: 0.1, high: 0.7, thick: 1 };
export function creatureFrom(card, L = lookOf(card)) {
  const own = isOwn(L.look), shape = creatureOf(L.look), like = creatureOf(L.of) || shape || USUAL, move = own ? L.move || like.move : shape.move, walks = !!MOVES[move]?.walks, from = shape || like; // (a built-in body can only move its own way)
  return { ...like, id: L.of || `card:${card.id}`, name: card.title || like.name || 'Creature', card: card.id, pic: speciesPicture(card), ...(L.food === undefined ? {} : { food: L.food }), shape: own ? '' : L.look, paint: L.paint, long: L.long || (L.alive ? 1.5 : like.long), thick: from.thick, bulk: from.bulk, move, homes: L.homes.length ? L.homes : like.homes, few: L.few || Math.min(like.few, L.most || 999), most: L.most || Math.max(like.most, L.few || 1),
    ...(walks ? { low: 0, high: 0 } : from.high ? { low: from.low, high: from.high } : { low: USUAL.low, high: USUAL.high }), ...(L.look === 'beast' ? { beast: L.beast } : own ? { asset: L.look.slice(6), turn: L.turn } : {}) };
}
// all there are, from a planet's species cards; those with an uploaded or made body need it (see dressed)
export function kindsFrom(cards) {
  const by = new Map(), more = []; for (const c of cards || []) { const L = lookOf(c); if (!L || !L.look) continue; if (L.of) { if (!by.has(L.of)) by.set(L.of, L.swims ? creatureFrom(c, L) : null); } else if (L.swims) more.push(creatureFrom(c, L)); }
  return [...CREATURES.map((c) => (by.has(c.id) ? by.get(c.id) : c)).filter(Boolean), ...more];
}
// those that roam its land (see lib/creature/wild.js)
export function wildFrom(cards) {
  return (cards || []).flatMap((card) => { const L = lookOf(card); if (!roamsOf(L)) return []; const long = L.long || 1.5, [few, most] = L.band || usualBand(long); return [{ id: card.id, name: card.title || 'Creature', card: card.id, asset: L.beast ? '' : L.look.slice(6), beast: L.beast, paint: L.paint, long, lands: L.lands.length ? L.lands : landsSaid(card), often: L.often || 2, few, most, nerve: L.nerve || 'wary', pic: L.pic }]; });
}
// ── the built-in species cards ──
const same = (s) => String(s || '').trim().toLowerCase();
export const isBuiltIn = (card) => !!lookOf(card)?.of;
export const cardFor = (c, world, metric = false) => ({ world_id: world.id, universe_id: world.universe_id || '', title: c.name, category: 'species', species_subtype: 'animal', is_sentient: false, structured_fields: templateFieldsJson('species', fieldsOf(c, { metric }), { subtype: 'animal' }), body: `<p>${factsOf(c.id)?.words || ''}</p>`, appearance: JSON.stringify({ creature: { of: c.id } }) });
// (those out of the old stories only where they are let in: see readSea)
export const missingCards = (cards, sea = null) => { const of = new Set((cards || []).map((c) => lookOf(c)?.of).filter(Boolean)), named = new Set((cards || []).filter((c) => c.category === 'species').map((c) => same(c.title))); return CREATURES.filter((c) => !of.has(c.id) && !named.has(same(c.name)) && (!c.tale || !!sea?.on?.includes(c.id))); };
// The built-in cards nobody has touched: their words, fields and look are as they came, and nothing is linked to them. They are kept
// out of what is recent, and come last where everything is listed.
const came = new Map(), asItCame = (id) => { let q = came.get(id); if (!q) { const c = creatureOf(id), two = [false, true].map((metric) => cardFor(c, {}, metric)); came.set(id, q = { title: c.name, body: two[0].body, look: two[0].appearance, fields: two.map((t) => obj(t.structured_fields)) }); } return q; };
export function untouched(card) {
  if (card?.category !== 'species' || !card.appearance || card.cover_image || card.gallery?.length > 2 || card.source_record_id || (card.relationships && card.relationships !== '[]')) return false; const L = lookOf(card); if (!L?.of) return false;
  const own = asItCame(L.of), now = obj(card.structured_fields); return card.title === own.title && (card.body || '') === own.body && packLook(card, L) === own.look && own.fields.some((was) => Object.entries(now).every(([k, v]) => String(v || '') === String(was[k] || '')));
}
export const quietLast = (cards) => { const loud = [], quiet = []; for (const c of cards || []) (untouched(c) ? quiet : loud).push(c); return quiet.length ? [...loud, ...quiet] : cards; };
