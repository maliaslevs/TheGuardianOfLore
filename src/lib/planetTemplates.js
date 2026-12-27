// A planet's own lore card templates (World.lore_templates): for each kind
// of card, the list of fields a new card starts with, in order.
//
//   { [categoryKey]: { v: 2, fields: [{ name, builtIn, kind, choices, multi, value }], removed: [names] } }
//
// categoryKey: a category ('character', 'location'…), 'custom:<name>' for
// one of the planet's own categories, or for species cards 'species:plant'
// (Flora) and 'species:animal' (Fauna); 'species' itself is sentient species
// (and flora or fauna on a planet with no Flora or Fauna template yet).
// builtIn: one of the usual fields for that kind of card.
// kind: 'auto' (a usual field as it comes: its own dropdown, or a list of
// your lore cards), 'text' (a line), 'long' (long text in titled boxes) or
// 'choice' (a dropdown of `choices`; `multi` lets several be picked; typed
// values are still allowed), 'date' (a date in the planet's calendar) or
// 'card' (a dropdown of your lore cards in the categories in `from`) or
// 'planet' (a dropdown of the universe's planets), 'language' (a dropdown
// of the universe's languages) or 'trade' (a dropdown of the economy's trade
// products: the Economic Banks and universe-wide goods) or 'currency' (a
// dropdown of the economy's currencies) or 'career' (a dropdown of the
// careers in the Resource Banks).
// A card can also have its own fields of these kinds (LoreEntry.field_types:
// { [field]: { kind: 'card', from, multi } }).
// value: what a new card starts with. removed: usual fields taken out (so
// they don't come back, e.g. when a species changes kind).
//
// Older templates ({ mode: 'add' | 'replace', fields }) are read as this list.
import { withTemplate, withoutTaxonomy, speciesKind as kindOf, SPECIES_TEMPLATES } from '@/lib/loreTemplates';
import { serializeSections } from '@/lib/longTextFields';
import { getFieldConfig } from '@/lib/loreFieldOptions';

export const FIELD_KINDS = [
  { key: 'text', label: 'Short text' },
  { key: 'long', label: 'Long text' },
  { key: 'choice', label: 'Dropdown' },
  { key: 'date', label: 'Date' },
  { key: 'card', label: 'Lore cards from a category' },
  { key: 'planet', label: 'Planets in this universe' },
  { key: 'language', label: 'Languages' },
  { key: 'trade', label: 'Trade products (from the economy)' },
  { key: 'currency', label: 'Currencies (from the economy)' },
  { key: 'career', label: 'Careers (from the economy)' },
];

export const categoryKey = (category, customCategory) => (category === 'custom' ? `custom:${(customCategory || '').trim()}` : category);
// The built-in category a template key belongs to.
export const keyCategory = (key) => (key.startsWith('custom:') ? 'custom' : key.startsWith('species:') ? 'species' : key);

// Flora and fauna have templates of their own; their cards stay species cards.
export const SPECIES_TEMPLATE_KINDS = [
  { key: 'species:plant', label: 'Flora (plant species)', kind: 'plant' },
  { key: 'species:animal', label: 'Fauna (animal species)', kind: 'animal' },
];
const SPECIES_KEY = { plant: 'species:plant', animal: 'species:animal' };
// The kind of species a template key is for ('plant', 'animal', 'sentient'), or null.
export const keySpeciesKind = (key) => (key === 'species:plant' ? 'plant' : key === 'species:animal' ? 'animal' : key === 'species' ? 'sentient' : null);
// The species card options ({ subtype, sentient }) a template key stands for.
export const keyOpts = (key) => {
  const k = keySpeciesKind(key);
  return k === 'plant' ? { subtype: 'plant', sentient: false } : { subtype: 'animal', sentient: k === 'sentient' };
};
// The template a card uses: a species card's Flora or Fauna template if the
// planet has one, else its category's.
const templateFor = (templates, category, customCategory, kind) => (
  (category === 'species' && SPECIES_KEY[kind] && templates?.[SPECIES_KEY[kind]]) || templates?.[categoryKey(category, customCategory)]
);

// Fields that belong to the species rather than the planet's templates: a
// species card's Races, and a character's Race (picked from its species'
// races). They always come on cards and aren't listed in templates.
export const LOCKED_FIELDS = { character: ['Race'], species: ['Races'] };
const lockedFor = (category) => LOCKED_FIELDS[category] || [];

// The usual fields for a kind of card, as template entries.
export function usualFields(category, opts = { subtype: 'animal' }) {
  return Object.keys(withTemplate(category, {}, opts)).filter((name) => !lockedFor(category).includes(name))
    .map((name) => ({ name, builtIn: true, kind: 'auto', choices: [], multi: false, value: '' }));
}

// How a usual field behaves when left as it comes: 'database' (a list of
// your lore cards or places), 'choice' (a dropdown of set choices) or 'text'.
export function usualBehaviour(category, name, speciesKind = null) {
  const cfg = getFieldConfig(category, name, speciesKind);
  if (!cfg) return { type: 'text' };
  if (cfg.presets) return { type: 'choice', choices: cfg.presets, multi: !!cfg.multi };
  return { type: 'database', cfg };
}

const cleanField = (f) => ({
  name: String(f.name || '').trim(),
  builtIn: !!f.builtIn,
  kind: ['auto', 'text', 'long', 'choice', 'date', 'card', 'planet', 'language', 'trade', 'currency', 'career'].includes(f.kind) ? f.kind : 'text',
  from: Array.isArray(f.from) ? f.from.filter(Boolean) : [],
  choices: Array.isArray(f.choices) ? f.choices.map((c) => String(c).trim()).filter(Boolean) : [],
  multi: !!f.multi,
  value: f.value || '',
});

export function parsePlanetTemplates(raw) {
  let t = raw;
  if (typeof t === 'string') { try { t = JSON.parse(t || '{}'); } catch { t = {}; } }
  if (!t || typeof t !== 'object') return {};
  const out = {};
  for (const [key, v] of Object.entries(t)) {
    const locked = lockedFor(keyCategory(key));
    const opts = keyOpts(key);
    const fields = (Array.isArray(v?.fields) ? v.fields : []).map(cleanField).filter((f) => f.name && !locked.includes(f.name));
    if (v?.v === 2) {
      out[key] = { v: 2, fields, removed: Array.isArray(v.removed) ? v.removed.filter((n) => n && !locked.includes(n)) : [] };
    } else {
      // an older template: the usual fields then these, or only these
      const usual = v?.mode === 'replace' ? [] : usualFields(keyCategory(key), opts);
      const mine = fields.map((f) => ({ ...f, builtIn: false }));
      out[key] = {
        v: 2,
        fields: [...usual.filter((u) => !mine.some((f) => f.name === u.name)), ...mine],
        removed: v?.mode === 'replace' ? usualFields(keyCategory(key), opts).map((u) => u.name) : [],
      };
    }
  }
  return out;
}

// The fields for a card of this kind: the planet's template (if it has one
// for it) or the built-in one, with any values the card already has on top.
export function withPlanetTemplate(templates, category, customCategory, fields = {}, opts = {}) {
  const t = templateFor(templates, category, customCategory, kindOf(opts.subtype || 'animal', !!opts.sentient));
  if (!t) return withTemplate(category, fields, opts);
  const usual = withTemplate(category, {}, opts);
  const base = {};
  for (const f of t.fields) {
    if (f.builtIn && f.name in usual) base[f.name] = f.value || usual[f.name];
    else base[f.name] = f.kind === 'long' ? serializeSections([{ title: '', text: f.value || '' }]) : (f.value || '');
  }
  // usual fields the template doesn't mention (a species of another kind,
  // or fields added to the app later) still come, unless taken out
  const locked = lockedFor(category);
  for (const [name, val] of Object.entries(usual)) if (!(name in base) && !locked.includes(name) && !t.removed.includes(name)) base[name] = val;
  // the species' own fields always come: a character's Race right after its Species
  let ordered = base;
  for (const name of locked) {
    if (!(name in usual) || name in ordered) continue;
    const next = {};
    let placed = false;
    for (const [k, v] of Object.entries(ordered)) { next[k] = v; if (k === 'Species') { next[name] = usual[name]; placed = true; } }
    if (!placed) next[name] = usual[name];
    ordered = next;
  }
  return { ...ordered, ...fields };
}

// An existing card's fields, laid out by its planet's template as it is now:
// the template's fields in the template's order (the card's value, else the
// template's starting value), then the card's other fields. Usual fields left
// empty that the template doesn't use (taken out of it, or another species
// kind's) drop away; nothing with a value is ever lost. With no template for
// the card's kind, the usual layout.
const EMPTY_LONG = /^\{"sections":\[\{"title":"","text":""\}\]\}$/;
const isEmptyValue = (v) => !String(v ?? '').trim() || EMPTY_LONG.test(String(v));
export function cardFields(templates, category, customCategory, stored = {}, opts = {}) {
  const kind = category === 'species' ? kindOf(opts.subtype || 'animal', !!opts.sentient) : null;
  if (!templateFor(templates, category, customCategory, kind)) return withTemplate(category, stored, opts);
  const shaped = withPlanetTemplate(templates, category, customCategory, {}, opts);
  const usual = new Set(category === 'species'
    ? [...Object.keys(withTemplate('species', {}, opts)), ...Object.values(SPECIES_TEMPLATES).flatMap((t) => Object.keys(t))]
    : Object.keys(withTemplate(category, {}, opts)));
  const out = {};
  for (const k of Object.keys(shaped)) out[k] = k in stored ? stored[k] : shaped[k];
  for (const [k, v] of Object.entries(stored)) {
    if (k in out || (usual.has(k) && isEmptyValue(v))) continue;
    out[k] = v;
  }
  return withoutTaxonomy(category, out);
}

// A field's dropdown from the planet's template: a dropdown setting, false
// for no dropdown, or undefined to use the usual one.
export function planetFieldConfig(templates, category, customCategory, field, speciesKind = null) {
  const t = templateFor(templates, category, customCategory, speciesKind);
  const f = t?.fields.find((x) => x.name === field);
  if (!f || f.kind === 'auto') return undefined;
  if (f.kind === 'choice') return { multi: f.multi, presets: f.choices };
  if (f.kind === 'card') return { multi: f.multi, from: f.from || [] };
  if (f.kind === 'planet') return { multi: f.multi, from: ['planet'] };
  if (f.kind === 'language') return { multi: f.multi, from: ['language'] };
  if (f.kind === 'trade') return { multi: f.multi, from: ['trade'] };
  if (f.kind === 'currency') return { multi: f.multi, from: ['currency'] };
  if (f.kind === 'career') return { multi: f.multi, from: ['career'] };
  return false;
}

// A card's own field settings (LoreEntry.field_types).
export function parseFieldTypes(raw) {
  let t = raw;
  if (typeof t === 'string') { try { t = JSON.parse(t || '{}'); } catch { t = {}; } }
  if (!t || typeof t !== 'object' || Array.isArray(t)) return {};
  const out = {};
  for (const [name, v] of Object.entries(t)) {
    if (v?.kind === 'card' && Array.isArray(v.from) && v.from.length) out[name] = { kind: 'card', from: v.from.filter(Boolean), multi: !!v.multi };
  }
  return out;
}

// A field's dropdown on a card: the card's own setting, else the planet's
// template, else the usual one (null for none).
export function resolveFieldConfig({ templates, category, customCategory, field, speciesKind = null, fieldTypes = {} }) {
  const mine = fieldTypes?.[field];
  if (mine?.kind === 'card') return { multi: mine.multi, from: mine.from };
  const own = planetFieldConfig(templates, category, customCategory, field, speciesKind);
  return own === undefined ? getFieldConfig(category, field, speciesKind) : (own || null);
}
// The kind a template gives a field ('date', 'choice'…), or undefined.
export function planetFieldKind(templates, category, customCategory, field, speciesKind = null) {
  return templateFor(templates, category, customCategory, speciesKind)?.fields.find((x) => x.name === field)?.kind;
}
// (older name, kept for anything still calling it)
export const planetChoiceConfig = (...a) => planetFieldConfig(...a) || null;
