import { DEFAULT_APPEARANCE, parseAppearance } from './catalog';
import { RACE_PRESETS } from './racePresets';
import { startFrom } from './readyMade';
import { splitValues } from '@/lib/loreFieldOptions';

// What a species card knows about how its kind looks: a few typical models, and between which sizes everyone of them is.
// It is kept in the card's `appearance`, as a character's is: the first model is written there like anybody's look (so whatever
// shows a look can show it), and beside it   species: { limits: { height: [0.9, 1.1] … }, looks: [{ id, name }, { id, name, look } …] }
export const MOST_MODELS = 6, ROOM = 19000; // (letters one field may hold)

// What can be limited. [key, label, the least, the most, what is offered when nothing is set]; where: in `body` or `traits`
const row = (key, label, lo, hi, usual, where = 'body') => ({ key, label, lo, hi, usual, where });
export const LIMIT_GROUPS = [
  ['Whole body', [row('height', 'Height', 0.2, 3, null), row('build', 'Build', 0.5, 2, [0.7, 1.6]), row('fat', 'Softness', 0, 1, [0, 1]), row('muscle', 'Muscle', 0, 1, [0, 1])]],
  ['Proportions', [row('head', 'Head', 0.5, 2, [0.7, 1.5]), row('neck', 'Neck', 0.5, 2, [0.7, 1.5]), row('shoulders', 'Shoulders', 0.6, 1.6, [0.75, 1.35]), row('waist', 'Waist', 0.6, 1.6, [0.7, 1.4]), row('hips', 'Hips', 0.6, 1.6, [0.75, 1.35]), row('torso', 'Torso length', 0.6, 1.6, [0.8, 1.25]), row('arms', 'Arm length', 0.5, 1.8, [0.7, 1.3]), row('legs', 'Leg length', 0.5, 1.8, [0.7, 1.3]), row('hands', 'Hands', 0.5, 2, [0.75, 1.4]), row('feet', 'Feet', 0.5, 2, [0.75, 1.4]), row('parts', 'Any single part', 0.4, 2.2, [0.6, 1.7], 'shape')]],
  ['Features', [row('ears', 'Ears', 0.4, 2.4, [0.6, 1.8], 'traits'), row('horns', 'Horns', 0.3, 2.4, [0.4, 1.8], 'traits'), row('wings', 'Wings', 0.4, 2.4, [0.5, 1.7], 'traits'), row('tail', 'Tail', 0.4, 2.4, [0.5, 1.6], 'traits')]],
];
export const LIMITS = Object.fromEntries(LIMIT_GROUPS.flatMap(([, l]) => l).map((r) => [r.key, r]));
export const metres = (v) => `${(v * 1.75).toFixed(2)} m`;
const { min, max, round } = Math, r2 = (v) => round(v * 100) / 100, bit = () => Math.random().toString(36).slice(2, 8);
export const valueOf = (a, key) => a[LIMITS[key].where]?.[key] ?? 1;
const SIZES = ['len', 'width', 'depth'], valuesOf = (a, key) => (key === 'parts' ? [1, ...Object.values(a.shape?.parts || {}).flatMap((p) => SIZES.map((k) => p[k]).filter(Number.isFinite))] : [valueOf(a, key)]); // (parts: how much one is changed on its own)
// whether a look is outside what was set for a size
export const outside = (a, key, on) => !!on && valuesOf(a, key).some((v) => v < on[0] - 0.005 || v > on[1] + 0.005);

const fine = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[0] <= v[1];
export const bare = (a) => { const { species: _, creature: __, ...rest } = a; return rest; }; // eslint-disable-line no-unused-vars
// Whether a card says how somebody of it looks as a person. (A species may be a creature as well, or only that: `creature` in the same
// field, see lib/sea/cards.js. It is always written last, so a card that begins with it has nothing else.)
export const hasLook = (card) => !!card?.appearance && !/^\s*\{\s*"creature"/.test(card.appearance);
const read = (s) => { try { return JSON.parse(s || '{}') || {}; } catch { return {}; } };

// the kind of body a name suggests, for a species nobody has given a model yet
const HINTS = [['merfolk', /\bmer(maids?|m[ae]n|folk|people|person|wom[ae]n)\b|\bsirens?\b|\btritons?\b|\bundines?\b|\bnereids?\b|\bnaiads?\b/], ['elf', /\b(half-?)?el(f|ves|ven)|\bdrow\b|\bfey?ling/], ['tiefling', /tiefling|demon|devil|infernal|succub|incub|imp\b/], ['faefolk', /fair(y|ies)|\bfae|pixie|sprite|nymph/], ['orc', /\borc|half-?orc|\bogre|\btroll/], ['dwarf', /dwar(f|ves)|duergar/], ['halfling', /halfling|hobbit|gnome/], ['goblin', /goblin|kobold|gremlin/], ['dragonkin', /dragon|draconi|lizard|reptil|saur|naga/], ['beastfolk', /beast|\bcat|feline|wolf|fox|kitsune|were|tabaxi|canine|bear/], ['giant', /giant|titan|goliath|colossus/], ['undead', /undead|zombie|ghoul|skelet|lich|vampir|revenant/]];
export const guessKind = (name = '') => HINTS.find(([, re]) => re.test(name.toLowerCase()))?.[0] || 'human';
export const lookOfKind = (id) => { const p = RACE_PRESETS.find((r) => r.id === id) || RACE_PRESETS[0]; return parseAppearance(JSON.stringify({ ...p.patch, race: p.id })); };

// → { id, title, looks: [{ id, name, look }], limits, given: someone has given it a model }
export function readSpecies(card) {
  const raw = read(card?.appearance), own = raw.species || {}, given = hasLook(card), named = Array.isArray(own.looks) && own.looks.length ? own.looks : [{ id: 'first', name: 'Typical' }];
  const looks = named.map((l, i) => ({ id: String(l.id || i), name: l.name || 'Typical', look: i ? parseAppearance(JSON.stringify(bare(l.look || {}))) : given ? parseAppearance(JSON.stringify(bare(raw))) : lookOfKind(guessKind(card?.title)) }));
  return { id: card?.id, title: card?.title || 'Species', looks, given, limits: Object.fromEntries(Object.entries(own.limits || {}).filter(([k, v]) => LIMITS[k] && fine(v))) };
}

// While a species is being changed: the model on show is the appearance itself, with everything else beside it in a.species
export const openSpecies = (card) => { const s = readSpecies(card); return { ...s.looks[0].look, species: { limits: s.limits, looks: s.looks, at: s.looks[0].id } }; };
const folded = (a) => a.species.looks.map((l) => (l.id === a.species.at ? { ...l, look: bare(a) } : l));
export const showModel = (a, id) => { const looks = folded(a), to = looks.find((l) => l.id === id); return to ? { ...to.look, species: { ...a.species, looks, at: id } } : a; };
export const addModel = (a) => { const looks = folded(a), now = looks.find((l) => l.id === a.species.at), one = { id: bit(), name: `Typical ${looks.length + 1}`, look: now.look }; return { ...one.look, species: { ...a.species, looks: [...looks, one], at: one.id } }; };
export const dropModel = (a, id) => { const looks = folded(a).filter((l) => l.id !== id); return looks.length ? showModel({ ...a, species: { ...a.species, looks, at: looks.some((l) => l.id === a.species.at) ? a.species.at : '' } }, looks.some((l) => l.id === a.species.at) ? a.species.at : looks[0].id) : a; };
export const nameModel = (a, id, name) => ({ ...a, species: { ...a.species, looks: a.species.looks.map((l) => (l.id === id ? { ...l, name } : l)) } });
// what a card with a look is called where people are chosen
export const personTitle = (e) => (e.category === 'species' ? `${e.title || 'Species'} (typical)` : e.title || 'Character');
// (card: as it is kept now, for what it is as a creature)
export function packSpecies(a, card = null) {
  const looks = folded(a), { creature } = read(card?.appearance), made = (c) => JSON.stringify({ ...looks[0].look, species: { limits: a.species.limits, looks: looks.map(({ id, name, look }, i) => (i ? { id, name, look } : { id, name })) }, ...(c ? { creature: c } : {}) }); let out = made(creature); if (out.length > ROOM && creature?.pic) { const { pic: _, ...rest } = creature; out = made(rest); } // eslint-disable-line no-unused-vars
  if (out.length > ROOM) throw Object.assign(new Error('These typical models hold more than one card can keep. Remove one of them and save again.'), { plain: true }); return out;
}

// ---- a character of one or more species --------------------------------------

// How far a size may go for someone of these species: → (key) => [least, most]. Of two species at once, anything either allows.
//   strict: set on the card, not only what is usual
export function rangesOf(list) {
  const one = (s, key) => { const set = s.limits[key], all = s.looks.flatMap((l) => valuesOf(l.look, key)), usual = LIMITS[key].usual || [min(...all) * 0.85, max(...all) * 1.15]; return set || [min(usual[0], ...all), max(usual[1], ...all)]; };
  return (key) => { const l = (list.length ? list : [{ limits: {}, looks: [{ look: DEFAULT_APPEARANCE }] }]).map((s) => one(s, key)); return [min(...l.map((v) => v[0])), max(...l.map((v) => v[1]))]; };
}
// What was changed stays within them; a size that was already outside is left alone until it is touched
export function within(now, patch, range) {
  const out = { ...patch }; for (const where of ['body', 'traits']) { if (!patch[where] || patch[where] === now[where]) continue; const next = { ...patch[where] }; for (const { key } of Object.values(LIMITS).filter((r) => r.where === where)) { const v = next[key]; if (!Number.isFinite(v) || v === now[where]?.[key]) continue; const [lo, hi] = range(key); next[key] = min(hi, max(lo, v)); } out[where] = next; }
  const was = now.shape?.parts || {}, parts = patch.shape?.parts; if (parts && parts !== was) { const [lo, hi] = range('parts'); out.shape = { ...patch.shape, parts: Object.fromEntries(Object.entries(parts).map(([id, p]) => { if (p === was[id]) return [id, p]; const n = { ...p }; for (const k of SIZES) if (Number.isFinite(n[k]) && n[k] !== was[id]?.[k]) n[k] = min(hi, max(lo, n[k])); return [id, n]; })) }; }
  return out;
}
const STAYS = ['pose', 'own', 'joints', 'hands', 'aim', 'stand', 'free'];
// someone begins as a typical one of their kind; how they already stand stays
// (from: which species, and which of its models, a look was begun from)
export const asTypical = (look, now = null, from = '') => ({ ...parseAppearance(JSON.stringify(bare(look))), from, ...(now ? Object.fromEntries(STAYS.filter((k) => now[k] !== undefined).map((k) => [k, now[k]])) : {}) });
const plainBody = (a) => a.race === 'human' && a.ears === 'round' && ['horns', 'tusks', 'tail'].every((k) => a[k] === 'none') && (a.shape?.kit || 'builtin') === 'builtin' && !Object.values(a.shape?.parts || {}).some((p) => p.model) && !a.customs?.length;
export const isPlainPerson = plainBody;
// one of the ready-made people: all of them for people like us, and only their hair and clothes for any other kind
export const dressedAs = (now, person, model) => { if (plainBody(model)) { const n = startFrom(now, person); return { ...n, body: { ...n.body, height: model.body.height } }; } const l = person.look; return { ...now, ...Object.fromEntries(['hair', 'hairColor', 'hairLook', 'torso', 'legs', 'feet', 'primary', 'secondary', 'metal'].filter((k) => l[k] !== undefined).map((k) => [k, l[k]])) }; };

// Limits round what the typical models are, by so much either way
export const around = (a, by) => { const all = folded(a).map((l) => l.look); return Object.fromEntries(Object.values(LIMITS).map(({ key, lo, hi }) => { const v = all.flatMap((l) => valuesOf(l, key)), amount = key === 'fat' || key === 'muscle'; return [key, amount ? [r2(max(lo, min(...v) - by * 1.5)), r2(min(hi, max(...v) + by * 1.5))] : [r2(max(lo, min(...v) * (1 - by))), r2(min(hi, max(...v) * (1 + by)))]]; })); };

// ---- which species someone is --------------------------------------------------

export const fieldsOf = (entry) => { const f = read(entry?.structured_fields); return f && typeof f === 'object' ? f : {}; };
export const speciesNames = (entry) => splitValues(fieldsOf(entry).Species);
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
// the cards of the species a character has written down (the original of a card that is linked in from another planet)
export function speciesOf(entry, cards) {
  const by = new Map(cards.map((c) => [c.id, c])), out = []; for (const n of speciesNames(entry)) { const l = cards.filter((c) => same(c.title, n)), c = l.find((x) => x.world_id === entry.world_id) || l[0]; const one = c && ((!c.appearance && by.get(c.source_record_id)) || c); if (one && !out.includes(one)) out.push(one); } return out;
}
