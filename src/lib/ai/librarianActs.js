import { base44 } from '@/api/base44Client';
import { named } from '@/lib/loreKnowledge';
import { deleteLoreCards } from '@/lib/loreDelete';
import { spreadReligions } from '@/lib/universeReligions';
import { getTypesForCategory, getTypeInfo, RELATIONSHIP_TYPES } from '@/lib/relationshipTypes';
import { CATEGORY_DEFAULTS, speciesKind } from '@/lib/loreTemplates';
import { parsePlanetTemplates, parseFieldTypes, resolveFieldConfig, cardFields, planetFieldKind } from '@/lib/planetTemplates';
import { isDateField } from '@/lib/loreDates';
import { splitValues, joinValues } from '@/lib/loreFieldOptions';
import { PLAN_FIELDS, planMislead } from '@/lib/series/planAct';
import { applyTimeAct, readReckon, RECKON_SCHEMA, TIME_ACTS } from '@/lib/ai/librarianTime';

// Changes the Lore Librarian can propose: { do, card, category, planet, details, to, relation, field, value, from }.
// The AI only ever proposes. Each one is shown to the writer, and applyAct runs when they press its button.
//   make_card    a new card (card, category, planet, details: [{ field, value }], value: its text)
//   link_cards   card → to, by relation
//   fill_detail  one detail (field) of a card becomes value
//   add_text     value is added at the end of a card's text
//   plan_mislead  a mislead (card: its short name, to: the series or book), its parts in details; carried out by series/planAct.js
//   edit_document  words or cells of a document (card) change: edits [{ sheet, cell, was, value }], carried out by ai/docEdits.js
//   set_time, free_time  how fast time passes on a planet or universe (card) compared with another (to); carried out by ai/librarianTime.js

const Lore = base44.entities.LoreEntry;
const KINDS = ['character', 'location', 'faction', 'artifact', 'event', 'religion', 'deity', 'species', 'magic_system', 'recipe', 'spell', 'illness', 'curse'];
const DOES = ['make_card', 'link_cards', 'fill_detail', 'add_text', 'plan_mislead', 'edit_document', 'set_time', 'free_time'];
const text = (v) => String(v ?? '').trim();
const same = (a, b) => text(a).toLowerCase() === text(b).toLowerCase();
const parse = (s, or) => { try { return JSON.parse(s) ?? or; } catch { return or; } };
const html = (s) => text(s).split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('');

const words = { type: 'string' }, amount = { type: 'number' }, day = { type: 'object', properties: { year: amount, month: words, day: amount, era: words } };
export const ACTS_SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string', description: 'What you say to the writer' },
    changes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          do: { type: 'string', enum: DOES }, card: words, category: words, planet: words, to: words, relation: words, field: words, value: words,
          details: { type: 'array', items: { type: 'object', properties: { field: words, value: words } } },
          edits: { type: 'array', items: { type: 'object', properties: { sheet: words, cell: words, was: words, value: words } } },
          years_on_card: amount, years_on_to: amount, date_on_card: day, date_on_to: day,
          from: { type: 'string', description: 'Where the writer said or wrote this' },
        },
      },
    },
    open: { type: 'array', items: words, description: 'Titles from the index whose full text you need before you can answer' },
    reckon: RECKON_SCHEMA,
  },
  required: ['answer', 'changes', 'open'],
};
// When it may not change anything: it can still ask to read more, and say that a change was asked for.
export const READ_SCHEMA = {
  type: 'object',
  properties: { answer: ACTS_SCHEMA.properties.answer, open: ACTS_SCHEMA.properties.open, reckon: RECKON_SCHEMA, wants_change: { type: 'boolean', description: 'true when the writer asked you to change, fill in, update or make something' } },
  required: ['answer', 'open', 'wants_change'],
};

const RELATIONS = Object.entries(RELATIONSHIP_TYPES).map(([k, l]) => `${k}: ${l.map((t) => t.type).join(', ')}`).join('\n');
const FIELDS = KINDS.map((k) => `${k}: ${Object.keys(CATEGORY_DEFAULTS[k] || {}).filter((f) => !/date/i.test(f)).join(', ')}`).join('\n');

export const actsPrompt = ({ hasPlanet }) => `
CHANGES YOU MAY PROPOSE
Only when the writer asks you to make, link, fill in or add something, you may propose changes to their lore cards and documents. This is the one exception to declining to create: you are a scribe, writing down the writer's own facts. The app shows each change with a button, and nothing happens until the writer presses it. So never say a change is done; say that it is ready for them to approve.
- Every word of a change must come from what the writer says in this conversation or has already written in the library. Never invent or embellish. Leave out what you don't know: a card with only a name is fine.
- If they ask you to make something up, propose nothing and ask them for the facts.
- "make_card": card = its name, category = one of ${KINDS.join(', ')} (or the name of one of the writer's own categories), ${hasPlanet ? '' : 'planet = the planet it belongs to, '}details = short facts as field and value, value = anything longer, as plain text.
- Give titles alone, without the kind or planet around them.
- "link_cards": card and to = the exact titles of two cards (or cards you are proposing here), relation = how the first relates to the second.
- "fill_detail": card = exact title, field, value. "add_text": card = exact title, value = plain text to add at the end.
- "plan_mislead": writes down, in the writer's private plans, something readers should wrongly believe until the truth comes out. It never goes into a book. card = a short name for it, to = the exact title of the series, or of the book if it is in none, details = any of these fields: ${PLAN_FIELDS.join(', ')}. About = titles of lore cards; Begins in and Comes out in = the book and chapter, like “Book 3: The Crown, chapter 12”; How noticeable = subtle, even or strong. Use the same card name to change one that is already planned.
- "edit_document": changes words in a document or cells in a spreadsheet. card = the document's exact title, edits = every single change, one for each cell or sentence. Go through ALL the rows or sentences that need it, not just the first.
  In a spreadsheet each line is a row: its number, then column=what the cell says. So in "4: A=Potions | C=Room 2", Room 2 is in cell C4. An edit is sheet = the sheet's name, cell = like C4, was = exactly what it says now (empty if the cell is empty), value = what it should say.
  In a written document an edit is was = the exact words to replace (the whole sentence, so it is found only once), value = the new words; leave sheet and cell empty. To add a paragraph at the end, leave was empty.
  Leave out what is already right, and what the library gives no answer for: name those in your answer instead. PDFs can't be changed: list what should be changed in your answer.
${TIME_ACTS}- When asked to update one document from another, compare the two yourself, item by item. Both are in the library below; never ask the writer to provide them.
- from = where the fact comes from: "you told me" or the title of the document or card.
- Leave unused parts as empty strings, and changes as an empty list when nothing should change. Dates and pictures are set on the card itself; say so if asked.
Usual fields (use another name when none of them fits, such as Ruler):
${FIELDS}
Usual relations:
${RELATIONS}
`;

// The AI's reply as { answer, acts }, with anything malformed left out.
export function readReply(res) {
  if (typeof res === 'string') return { answer: res, acts: [], open: [], reckon: [], wantsChange: false };
  const r = res?.response && typeof res.response === 'object' ? res.response : res || {};
  const acts = (Array.isArray(r.changes) ? r.changes : []).filter((a) => a && DOES.includes(a.do) && text(a.card)
    && (a.do !== 'link_cards' || text(a.to)) && (a.do !== 'set_time' || (text(a.to) && Number(a.years_on_card) > 0 && Number(a.years_on_to) > 0)) && (a.do !== 'fill_detail' || (text(a.field) && text(a.value))) && (a.do !== 'add_text' || text(a.value)) && (a.do !== 'plan_mislead' || text(a.value) || a.details?.length) && (a.do !== 'edit_document' || editsOf(a).length))
    .slice(0, 30).map((a) => ({
      do: a.do, card: text(a.card), category: text(a.category), planet: text(a.planet), to: text(a.to), relation: text(a.relation), field: text(a.field), value: text(a.value), from: text(a.from),
      ...(a.do === 'set_time' && { years_on_card: Number(a.years_on_card), years_on_to: Number(a.years_on_to), date_on_card: a.date_on_card || null, date_on_to: a.date_on_to || null }),
      edits: a.do === 'edit_document' ? editsOf(a) : [],
      details: (Array.isArray(a.details) ? a.details : []).map((d) => ({ field: text(d?.field), value: text(d?.value) })).filter((d) => d.field && d.value),
    }));
  return { answer: text(r.answer) || (acts.length ? 'Here is what I would write down. Nothing changes until you press the button.' : text(r.response) || 'I have nothing to say to that.'), acts, open: (Array.isArray(r.open) ? r.open : []).map(text).filter(Boolean).slice(0, 6), reckon: readReckon(r.reckon), wantsChange: r.wants_change === true, blank: !text(r.answer) && !text(r.response) && !acts.length };
}
const editsOf = (a) => (Array.isArray(a.edits) ? a.edits : []).map((e) => ({ sheet: text(e?.sheet), cell: text(e?.cell), was: text(e?.was), value: text(e?.value) })).filter((e) => (e.cell || e.was || e.value) && e.was !== e.value).slice(0, 400);

export function kindOf(category) {
  const c = text(category).toLowerCase().replace(/\s+/g, '_');
  if (c === 'history') return { category: 'event', custom: '' };
  if (KINDS.includes(c)) return { category: c, custom: '' };
  return { category: 'custom', custom: text(category) || 'Notes' };
}

// The card a title stands for: on this planet first, then anywhere in the universe.
export function findCard(cards, title, wid) {
  const hits = named(cards, title);
  return hits.find((c) => c.wid === wid) || hits[0] || null;
}

export function relationOf(relation, category) {
  const types = getTypesForCategory(category), want = text(relation).toLowerCase().replace(/[\s-]+/g, '_');
  const hit = types.find((t) => t.type === want || same(t.label, relation)) || types.find((t) => t.type.replace(/_(of|by|with|in|at)$/, '') === want.replace(/_(of|by|with|in|at)$/, ''));
  return hit?.type || want || 'related_to';
}
export const relationLabel = (type, category) => getTypeInfo(type, category).label;

// A card and its linked copies on other planets, which always hold the same.
async function withCopies(id) {
  const e = await Lore.get(id), root = e.source_record_id || e.id;
  const [first, copies] = await Promise.all([root === e.id ? e : Lore.get(root).catch(() => null), Lore.filter({ source_record_id: root }).catch(() => [])]);
  return [e, ...[first, ...copies].filter((c) => c && c.id !== e.id)];
}
async function patchAll(id, change) {
  const [card, ...copies] = await withCopies(id);
  const patch = change(card);
  if (!patch) return null;
  const was = [];
  for (const c of [card, ...copies]) {
    was.push({ id: c.id, old: Object.fromEntries(Object.keys(patch).map((k) => [k, c[k] ?? ''])), now: patch });
    await Lore.update(c.id, patch);
  }
  return was;
}

const templatesOf = async (wid) => parsePlanetTemplates((await base44.entities.World.get(wid).catch(() => null))?.lore_templates);
// How one detail may be written: its own name on the card, and whether it holds a list.
function detail(templates, card, field) {
  const stored = parse(card.structured_fields, {}) || {}, opts = { subtype: card.species_subtype || 'animal', sentient: !!card.is_sentient };
  const kind = card.category === 'species' ? speciesKind(opts.subtype, opts.sentient) : null;
  const name = Object.keys(cardFields(templates, card.category, card.custom_category, stored, opts)).find((k) => same(k, field)) || field;
  const how = planetFieldKind(templates, card.category, card.custom_category, name, kind), old = stored[name];
  const cfg = resolveFieldConfig({ templates, category: card.category, customCategory: card.custom_category, field: name, speciesKind: kind, fieldTypes: parseFieldTypes(card.field_types) });
  return { name, old: text(old), date: how === 'date' || isDateField(name, old), long: how === 'long' || /^method/i.test(name) || /^\s*\{/.test(text(old)), multi: !!cfg?.multi };
}

/** Carries out one approved change. Returns { card: { id, title, wid, category }, note, undo }. */
export async function applyAct(act, { wid, universeId, card, to, cards = [] }) {
  if (act.do === 'set_time' || act.do === 'free_time') return applyTimeAct(act, universeId);
  if (act.do === 'plan_mislead') return planMislead(act, { universeId, cards });
  if (act.do === 'make_card') {
    const { category, custom } = kindOf(act.category), blank = { category, custom_category: custom, structured_fields: '{}' };
    const there = await Lore.filter({ world_id: wid });
    if (there.some((e) => same(e.title, act.card))) throw new Error(`There is already a card called “${act.card}” on that planet.`);
    const templates = await templatesOf(wid), fields = {}, left = [], skipped = [];
    for (const d of act.details) {
      const f = detail(templates, blank, d.field);
      if (f.date) skipped.push(f.name); else if (f.long || d.value.length > 300) left.push(`${f.name}: ${d.value}`); else fields[f.name] = d.value;
    }
    const made = await Lore.create({
      world_id: wid, universe_id: universeId, title: act.card, category, custom_category: custom, cover_image: '',
      structured_fields: JSON.stringify(fields), body: html([act.value, ...left].filter(Boolean).join('\n')), relationships: '[]', order: 0,
    });
    if (category === 'religion') await spreadReligions(universeId).catch(console.error); // (a religion is on every planet)
    return {
      card: { id: made.id, title: act.card, wid, category },
      note: skipped.length ? `Set the ${skipped.join(' and ')} on the card itself.` : '',
      undo: async () => {
        const now = await Lore.get(made.id).catch(() => null);
        if (now && ['body', 'structured_fields', 'title', 'relationships'].some((k) => (now[k] || '') !== (made[k] || ''))) throw new Error('This card has been changed since, so it was kept. You can delete it on its own page.');
        if (now) await deleteLoreCards([now]);
      },
    };
  }

  const now = { id: card.id, title: card.title, wid: card.wid, category: card.category };
  let was, note = '';
  if (act.do === 'link_cards') {
    if (card.id === to.id) throw new Error('A card can’t be linked to itself.');
    was = await patchAll(card.id, (e) => {
      const rels = parse(e.relationships, []) || [], type = relationOf(act.relation, e.category);
      if (rels.some((r) => (r.entry_id || r.target_id || r.id) === to.id && r.type === type)) throw new Error('These two are already linked like that.');
      return { relationships: JSON.stringify([...rels, { entry_id: to.id, type, note: '' }]) };
    });
  } else if (act.do === 'fill_detail') {
    const templates = await templatesOf(card.wid);
    was = await patchAll(card.id, (e) => {
      const f = detail(templates, e, act.field);
      if (f.date) throw new Error('Dates use the planet’s calendar, so set this one on the card itself.');
      if (f.long) return { body: `${e.body || ''}${html(`${f.name}: ${act.value}`)}` };
      const value = f.multi && f.old ? joinValues([...new Set([...splitValues(f.old), ...splitValues(act.value)])]) : act.value;
      note = f.old && f.old !== value ? `It said “${f.old.slice(0, 120)}” before.` : '';
      return { structured_fields: JSON.stringify({ ...(parse(e.structured_fields, {}) || {}), [f.name]: value }) };
    });
  } else {
    was = await patchAll(card.id, (e) => ({ body: `${e.body || ''}${html(act.value)}` }));
  }
  return {
    card: now, note,
    // Put back only while the card still holds exactly what was written, so later edits are never lost.
    undo: async () => {
      const cards = await Promise.all(was.map((w) => Lore.get(w.id).catch(() => null)));
      if (cards[0] && Object.entries(was[0].now).some(([k, v]) => (cards[0][k] || '') !== v)) throw new Error('This card has been changed since, so nothing was undone. You can edit it on its own page.');
      for (let i = 0; i < was.length; i++) if (cards[i]) await Lore.update(was[i].id, was[i].old);
    },
  };
}

// The words in a change that the writer never said or wrote (`known`: all they did, in small letters).
// A guard against the AI making things up: a small one may, whatever it is told.
const PLAIN = new Set('that this with from have been were they their there which where when what also into than then them some such very more most other about after before between both during each many over under upon while within without called known'.split(' '));
const wordsIn = (s) => text(s).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
export function notYours(act, known) {
  if (['link_cards', 'set_time', 'free_time'].includes(act.do)) return [];
  const all = [...new Set([...(act.do === 'edit_document' ? [] : [act.card]), act.value, ...act.details.map((d) => d.value), ...(act.edits || []).map((e) => e.value)].flatMap(wordsIn))].filter((w) => !PLAIN.has(w));
  const odd = all.filter((w) => !known.includes(w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w)); // (“ruled” for “ruler” is fine)
  return odd;
}
