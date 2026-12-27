// The kinds of things that can be brought in from a filled-in template: each
// kind of lore card (the planet's own kinds too), timeline events, languages
// and resources. Each kind knows its template (what the Word file says) and
// how to check and save what comes back.
import { fetchAll } from '@/lib/fetchAll';
import { base44 } from '@/api/base44Client';
import { LORE_CARD_CATEGORIES, sourceNames } from '@/lib/loreCategoryList';
import { parsePlanetTemplates, cardFields, resolveFieldConfig, planetFieldKind } from '@/lib/planetTemplates';
import { parseSections, serializeSections } from '@/lib/longTextFields';
import { speciesKind } from '@/lib/loreTemplates';
import { parseLoreDate, makeLoreDate } from '@/lib/loreDates';
import { getWorldCalendar, getStarCalendar } from '@/lib/calendars';
import { parseMonths } from '@/lib/planetaryCalendar';
import { dateToEraStardate } from '@/lib/eraStardate';
import { insertEra, stretchErasForEvent } from '@/lib/eraStretch';
import { RESOURCE_CATEGORIES, isIngredientCategory, isMaterialCategory } from '@/lib/resourceCategories';
import { syncLoreTimelineEvent } from '@/lib/loreTimeline';
import { createMissingLinkedEntries } from '@/lib/loreAutoCreate';
import { spreadReligions } from '@/lib/universeReligions';
import { readItem, sectionByName, norm } from './readFile';
import { STATUS_OPTIONS, DANGER_OPTIONS } from '@/lib/careers';

export const PLACEHOLDER = 'Card name'; // the blank card in each template: skipped if left as it is
const NOTE = (text) => ({ type: 'note', text });
const isPlaceholder = (title) => /^(card|event|language|resource|career) name$/i.test(String(title || '').trim());

// ── Everything the import needs to know about the planet ──
export async function loadContext(world) {
  const E = base44.entities;
  const universeId = world.universe_id;
  const [entries, worlds, eras, goods, languages, events, cal, careers, careerGroups] = await Promise.all([
    fetchAll(E.LoreEntry, { universe_id: universeId }, 'title'), // (without these, cards would be made twice: better to stop)
    E.World.filter({ universe_id: universeId }).catch(() => []),
    E.Era.filter({ universe_id: universeId }, 'order_index').catch(() => []),
    E.TradeGood.filter({ universe_id: universeId }, 'name', 5000).catch(() => []),
    E.Language.filter({ universe_id: universeId }, 'name').catch(() => []),
    fetchAll(E.TimelineEvent, { universe_id: universeId }, 'universal_stardate').catch(() => []),
    getWorldCalendar(world.id).then((c) => c || getStarCalendar(universeId)).catch(() => null),
    fetchAll(E.Career, { world_id: world.id }, 'name').catch(() => []),
    E.CareerGroup.filter({ world_id: world.id }, 'sort_order', 1000).catch(() => []),
  ]);
  return {
    world, worldId: world.id, universeId,
    templates: parsePlanetTemplates(world.lore_templates),
    universeEntries: entries, entries: entries.filter((e) => e.world_id === world.id),
    worlds, eras, goods, languages, events, calendar: cal, careers, careerGroups,
  };
}

// Pictures: ones pasted into a Word file arrive as data, and are uploaded now;
// web links are kept; pictures linked from a notes app's own folder can't be reached.
async function uploadPictures(srcs) {
  const urls = [];
  for (const src of srcs) {
    if (/^https?:\/\//i.test(src)) { urls.push(src); continue; }
    if (!src.startsWith('data:')) continue;
    try {
      const blob = await (await fetch(src)).blob();
      const type = blob.type || 'image/png';
      const { file_url } = await base44.integrations.Core.UploadFile({ file: new File([blob], `picture.${type.split('/')[1] || 'png'}`, { type }) });
      if (file_url) urls.push(file_url);
    } catch (err) { console.warn('picture', err); }
  }
  return urls;
}
const unreachable = (srcs) => srcs.filter((s) => !/^https?:\/\//i.test(s) && !s.startsWith('data:')).length;

// A date as people write it ("3 Frostmoon 1203", "Frostmoon 3, 1203 First Age",
// "1203 AE", "Year 12", "1203-4-12") as the app stores it ("1203-4-12@Era"), or
// null when it can't be read.
export function readDate(text, calendar, eras = []) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (parseLoreDate(raw)) return raw;
  let t = ` ${raw.toLowerCase()} `;
  let era = null;
  for (const e of [...eras].sort((a, b) => (b.name || '').length - (a.name || '').length)) {
    for (const label of [e.name, e.abbreviation].filter(Boolean)) {
      const re = new RegExp(`[\\s,(]${label.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s,).]|$)`);
      if (!era && re.test(t)) { era = e; t = t.replace(re, ' '); }
    }
  }
  const epoch = (calendar?.epoch_name || '').toLowerCase();
  if (epoch) t = t.split(epoch).join(' ');
  t = t.replace(/\b(year|the|of|in|day)\b/g, ' ').replace(/(\d)(st|nd|rd|th)\b/g, '$1');
  const months = parseMonths(calendar?.months);
  let month = 0;
  months.forEach((m, i) => { const n = (m.name || '').toLowerCase(); if (!month && n && t.includes(n)) { month = i + 1; t = t.replace(n, ' '); } });
  let m;
  if (!month && (m = t.match(/^\s*(-?\d+)\s*-\s*(\d+)\s*-\s*(\d+)\s*$/))) return makeLoreDate(+m[1], +m[2], +m[3], era?.name || '', '');
  if (!month && (m = t.match(/^\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(-?\d+)\s*$/))) return makeLoreDate(+m[3], +m[2], +m[1], era?.name || '', '');
  if (/[a-z]/.test(t.replace(/\b(bc|bce|ad|ce)\b/g, ''))) return null; // words left over: not a date we know
  const nums = (t.match(/-?\d+/g) || []).map(Number);
  if (!nums.length || nums.length > 2 || (nums.length === 2 && !month)) return null;
  const year = nums.length === 2 ? nums[1] : nums[0];
  const day = nums.length === 2 ? nums[0] : 1;
  return makeLoreDate(year, month || 1, day, era?.name || '', '');
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const textOf = (parts) => parts.map((p) => [p.title, p.text].filter(Boolean).join('\n')).join('\n\n').trim();
const findByName = (list, name, key = 'name') => list.find((x) => norm(x[key]) === norm(name));

// ════════════════════════ Lore cards ════════════════════════
const SPECIES_KINDS = [
  { id: 'species', label: 'Species: peoples', opts: { subtype: 'animal', sentient: true } },
  { id: 'species:animal', label: 'Species: fauna (animals)', opts: { subtype: 'animal', sentient: false } },
  { id: 'species:plant', label: 'Species: flora (plants)', opts: { subtype: 'plant', sentient: false } },
];

export function loreKinds(ctx) {
  const out = [];
  for (const c of LORE_CARD_CATEGORIES) {
    if (c.value === 'species') { for (const s of SPECIES_KINDS) out.push(loreKind({ id: s.id, label: s.label, category: 'species', opts: s.opts })); continue; }
    out.push(loreKind({ id: c.value, label: c.label, category: c.value }));
  }
  const own = new Set([
    ...Object.keys(ctx.templates).filter((k) => k.startsWith('custom:')).map((k) => k.slice(7)),
    ...ctx.entries.filter((e) => e.category === 'custom' && e.custom_category).map((e) => e.custom_category.trim()),
  ].filter(Boolean));
  for (const name of [...own].sort()) out.push(loreKind({ id: `custom:${name}`, label: name, category: 'custom', custom: name, own: true }));
  return out;
}

function loreKind({ id, label, category, custom = '', opts = {}, own = false }) {
  const sk = category === 'species' ? speciesKind(opts.subtype, opts.sentient) : null;
  const layout = (ctx, stored = {}) => cardFields(ctx.templates, category, custom, stored, opts);
  const isLong = (ctx, name, val) => planetFieldKind(ctx.templates, category, custom, name, sk) === 'long' || !!parseSections(val);
  const cfgOf = (ctx, name) => resolveFieldConfig({ templates: ctx.templates, category, customCategory: custom, field: name, speciesKind: sk });
  const isDate = (ctx, name) => /date/i.test(name) || planetFieldKind(ctx.templates, category, custom, name, sk) === 'date';
  const hasList = category === 'recipe' || category === 'spell';
  const listName = category === 'spell' ? 'Components' : 'Ingredients';
  const sameKind = (e) => e.category === category && (category !== 'custom' || norm(e.custom_category) === norm(custom))
    && (category !== 'species' || speciesKind(e.species_subtype || 'animal', !!e.is_sentient) === sk);

  return {
    id, label, group: own ? 'Your own kinds of card' : 'Lore cards', fileName: `${label.replace(/[^\w&-]+/g, ' ').replace(/\s+/g, ' ').trim()} – import template.docx`,

    template(ctx) {
      const fields = layout(ctx);
      const short = Object.entries(fields).filter(([n, v]) => !isLong(ctx, n, v));
      const long = Object.entries(fields).filter(([n, v]) => isLong(ctx, n, v) && norm(n) !== 'description').map(([n]) => n);
      const hint = (name) => {
        const cfg = cfgOf(ctx, name);
        const many = cfg?.multi ? 'one or more, separated by commas' : 'one';
        if (cfg?.presets?.length) return `Pick ${many}: ${cfg.presets.join(', ')} (or your own words)`;
        if (cfg?.from?.length) return `Names of your ${sourceNames(cfg.from)}: ${many}`;
        if (isDate(ctx, name)) { const mo = parseMonths(ctx.calendar?.months)[0]?.name; const era = ctx.eras.find((e) => !e.world_id || e.world_id === ctx.worldId)?.name; return `A date: a year (1203), or a day, month and year (${mo ? `3 ${mo} 1203` : '3-4-1203 as year-month-day'})${era ? `, with the era if you like (1203 ${era})` : ''}`; }
        return 'Any text';
      };
      return [
        { type: 'noteTitle', text: `${label}: import template` },
        NOTE('Use this file to bring cards you already have (in Word, Google Docs, Pages, Scrivener, notes…) into The Guardian of Lore. Everything in grey boxes like this one is ignored when you upload.'),
        NOTE('1. Each card starts with its name in the Heading 1 style. Copy the blank card below (from its name to the end) once for every card.'),
        NOTE('2. Under the name, fill in the fields as “Field: value”, one per line. Leave a field empty, or delete its line, if you don’t need it. A line you add yourself, such as “Nickname: Ari”, becomes a new field on the card.'),
        NOTE('3. The card’s main text goes under the Description heading (Heading 2). Text written straight under the fields goes there too. Any other Heading 2 becomes a long-text field of that name, and Heading 3s split it into titled parts.'),
        ...(hasList ? [NOTE(`4. List the ${listName.toLowerCase()} under the ${listName} heading, one per line or bullet, e.g. “2 cups Glowcap Moss”. Names that match this planet’s resources are linked to them.`)] : []),
        NOTE(`${hasList ? 5 : 4}. Pictures pasted under a card come with it: the first becomes its cover, and all of them go in its gallery.`),
        NOTE(`${hasList ? 6 : 5}. Save as a Word file (.docx). In Google Docs: File › Download › Microsoft Word. In Pages: File › Export To › Word. Then upload it in the planet’s Settings › Downloads & Uploads, under “Bring in your existing lore”. You can upload Markdown (.md) notes from Notion or Obsidian the same way, and several files at once: a file with no Heading 1 becomes one card named after the file.`),
        NOTE('Cards that already exist on this planet (same name and kind) can be updated, skipped or added again: you choose when you upload. Updating only changes the fields you filled in.'),
        NOTE('The table below explains each field. It is only a guide, and is ignored when you upload.'),
        { type: 'table', header: true, rows: [['Field', 'What to write'], ...short.map(([n]) => [n, hint(n)]), ...long.map((n) => [n, 'Long text: write it under a Heading 2 of this name'])] },
        { type: 'h1', text: PLACEHOLDER },
        ...short.map(([n]) => ({ type: 'p', runs: [{ text: `${n}: ` }] })),
        { type: 'h2', text: 'Description' },
        { type: 'p', text: '' },
        ...long.flatMap((n) => [{ type: 'h2', text: n }, { type: 'p', text: '' }]),
        ...(hasList ? [{ type: 'h2', text: listName }, { type: 'p', text: '' }] : []),
      ];
    },

    plan(item, ctx) {
      const fieldsNow = layout(ctx);
      const read = readItem(item, [...Object.keys(fieldsNow), 'Category', 'Kind']);
      if (isPlaceholder(read.title) && !Object.values(read.fields).some(Boolean) && !read.main.length && !read.sections.some((s) => s.parts.length || s.tables.length)) return null;
      const existing = ctx.entries.find((e) => sameKind(e) && norm(e.title) === norm(read.title));
      const given = Object.entries(read.fields).filter(([k, v]) => v && !['Category', 'Kind'].includes(k));
      const storedNow = (() => { try { return JSON.parse(existing?.structured_fields || '{}'); } catch { return {}; } })();
      const added = given.filter(([k]) => !(k in fieldsNow) && !(k in storedNow) && norm(k) !== 'description').map(([k]) => k);
      const hasPics = !!existing && (!!existing.cover_image || (() => { try { return JSON.parse(existing.gallery || '[]').length > 0; } catch { return false; } })());
      const longs = read.sections.filter((s) => s.name && !(hasList && [listName, 'Ingredients', 'Components'].some((n) => norm(n) === norm(s.name))) && s.parts.length);
      const list = hasList ? (sectionByName(read, listName, 'Ingredients', 'Components')?.list || []) : [];
      const bits = [
        given.length && plural(given.length, 'field'),
        (read.main.length || longs.some((s) => norm(s.name) === 'description')) && 'description',
        longs.filter((s) => norm(s.name) !== 'description').length && plural(longs.filter((s) => norm(s.name) !== 'description').length, 'long-text field'),
        list.length && plural(list.length, listName === 'Components' ? 'component' : 'ingredient'),
        read.images.length && plural(read.images.length, 'picture'),
      ].filter(Boolean);
      const notes = [];
      const planetEras = ctx.eras.filter((e) => !e.world_id || e.world_id === ctx.worldId);
      for (const [k, v] of given) {
        if (!isDate(ctx, k)) continue;
        const d = readDate(v, ctx.calendar, planetEras);
        if (d) read.fields[k] = d; else notes.push(`${k} “${v}” isn’t a date the app can read: it’s kept as text, so it won’t show on the timeline`);
      }
      if (added.length) notes.push(`New field${added.length === 1 ? '' : 's'}: ${added.join(', ')}`);
      if (hasPics && read.images.length) notes.push('Already has pictures: the file’s pictures are only added to cards with none yet, so updating twice doesn’t add them twice');
      if (unreachable(read.images)) notes.push(`${plural(unreachable(read.images), 'picture')} linked from another folder can’t be brought in: paste ${unreachable(read.images) === 1 ? 'it' : 'them'} into the file instead`);
      return { title: read.title, existing, summary: bits.join(', ') || 'name only', notes, read, longs, list, hasPics };
    },

    async apply(p, mode, ctx) {
      const { read, longs, list } = p;
      const target = mode === 'update' ? p.existing : null;
      let stored = {};
      if (target) { try { stored = JSON.parse(target.structured_fields || '{}'); } catch { stored = {}; } }
      const fields = target ? { ...layout(ctx, stored) } : { ...layout(ctx) };
      const description = [];
      for (const [k, v] of Object.entries(read.fields)) {
        if (!v || ['Category', 'Kind'].includes(k)) continue;
        if (norm(k) === 'description') { description.push({ title: '', text: v }); continue; }
        fields[k] = isLong(ctx, k, fields[k]) ? serializeSections([{ title: '', text: v }]) : v;
      }
      description.push(...read.main);
      for (const s of longs) {
        if (norm(s.name) === 'description') { description.push(...s.parts); continue; }
        const name = Object.keys(fields).find((k) => norm(k) === norm(s.name)) || s.name;
        const cfg = cfgOf(ctx, name);
        fields[name] = cfg && !isLong(ctx, name, fields[name]) ? textOf(s.parts) : serializeSections(s.parts);
      }
      if (description.length) fields.Description = serializeSections(description);
      // updating a card that already has pictures leaves them be (so uploading twice adds nothing twice)
      const pics = target && p.hasPics ? [] : await uploadPictures(read.images);
      const oldPics = (() => { try { return JSON.parse(target?.gallery || '[]'); } catch { return []; } })();
      const data = {
        title: read.title.trim(),
        structured_fields: JSON.stringify(fields),
        ...(pics.length ? { gallery: JSON.stringify([...oldPics, ...pics.map((url) => ({ url, caption: '' }))]) } : {}),
        ...(pics.length && !target?.cover_image ? { cover_image: pics[0] } : {}),
      };
      if (list.length) {
        const planetGoods = ctx.goods.filter((g) => !g.world_id || g.world_id === ctx.worldId);
        data.ingredients = JSON.stringify(list.map((line) => {
          const m = line.match(/^([\d½¼¾⅓⅔.,/\s-]+(?:(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|g|kg|grams?|oz|ounces?|lbs?|pounds?|ml|l|litres?|liters?|pinch(?:es)?|handfuls?|drops?|pieces?|slices?|cloves?|leaves|sprigs?|measures?|parts?)\b\.?\s*(?:of\s+)?)?)(.+)$/i);
          const quantity = m ? m[1].trim().replace(/\s+of$/i, '') : '';
          const name = (m ? m[2] : line).trim();
          const good = findByName(planetGoods, name);
          return { quantity, name: good?.name || name, type: good?.category === 'custom_ingredient' ? `custom:${good.custom_category}` : (good?.category || ''), good_id: good?.id || '', note: '' };
        }));
      }
      let saved;
      if (target) saved = await base44.entities.LoreEntry.update(target.id, data).then(() => ({ ...target, ...data }));
      else {
        saved = await base44.entities.LoreEntry.create({
          ...data, world_id: ctx.worldId, universe_id: ctx.universeId, category,
          ...(custom ? { custom_category: custom } : {}),
          ...(category === 'species' ? { species_subtype: opts.subtype, is_sentient: !!opts.sentient } : {}),
          order: ctx.entries.length,
        });
        ctx.entries.push(saved); ctx.universeEntries.push(saved);
      }
      return { saved, fields, category };
    },

    // After the whole file: cards named in fields are made (as the card editor
    // does), and birth dates and event dates go on the timeline.
    async finish(results, ctx) {
      const fresh = await fetchAll(base44.entities.LoreEntry, { universe_id: ctx.universeId }, 'title').catch(() => ctx.universeEntries);
      const planetNames = ctx.worlds.map((w) => w.name);
      for (const { saved, fields } of results) {
        try {
          await createMissingLinkedEntries({ category, fields, existingEntries: fresh.filter((e) => e.world_id === ctx.worldId), universeEntries: fresh, ownTitle: saved.title, worldId: ctx.worldId, universeId: ctx.universeId, configFor: (k) => cfgOf(ctx, k), planetNames });
          const sync = { entryId: saved.id, title: saved.title, calendar: ctx.calendar, universeId: ctx.universeId, worldId: ctx.worldId };
          if (category === 'character' && fields['Birth Date']) await syncLoreTimelineEvent({ ...sync, kind: 'birth', dateStr: fields['Birth Date'] });
          if (category === 'event' && fields.Date) await syncLoreTimelineEvent({ ...sync, kind: 'event', dateStr: fields.Date });
        } catch (err) { console.error(err); }
      }
      if (category === 'religion' || results.some((r) => Object.keys(r.fields).some((k) => /religion/i.test(k)))) await spreadReligions(ctx.universeId).catch(() => {});
    },
  };
}

// ════════════════════════ Timeline events ════════════════════════
const timelineKind = {
  id: 'timeline', label: 'Timeline events', group: 'Timeline, languages and resources', fileName: 'Timeline events – import template.docx',
  template(ctx) {
    const eras = ctx.eras.filter((e) => !e.world_id || e.world_id === ctx.worldId).map((e) => e.name);
    const months = parseMonths(ctx.calendar?.months).map((m) => m.name).filter(Boolean);
    return [
      { type: 'noteTitle', text: 'Timeline events: import template' },
      NOTE('Use this file to bring a history or chronology you already have onto this planet’s timeline. Everything in grey boxes is ignored when you upload.'),
      NOTE('1. Each event starts with its name in the Heading 1 style. Copy the blank event below once for every event.'),
      NOTE('2. Fill in its date: the era it happened in, then the year (counted from the start of that era), month and day. An era that doesn’t exist yet is added after your last era.'),
      NOTE('3. Write what happened underneath, as ordinary text.'),
      NOTE('4. Save as a Word file (.docx) and upload it in Settings › Downloads & Uploads, under “Bring in your existing lore”.'),
      NOTE('The table below explains each field. It is only a guide, and is ignored when you upload.'),
      { type: 'table', header: true, rows: [
        ['Field', 'What to write'],
        ['Era', eras.length ? `One of your eras: ${eras.join(', ')} (or a new one)` : 'The era’s name (it is added if it doesn’t exist yet)'],
        ['Year', 'A number, e.g. 312 (years since the era began)'],
        ['Month', months.length ? `A number or a month name: ${months.join(', ')}` : 'A number (1 if you leave it empty)'],
        ['Day', 'A number (1 if you leave it empty)'],
        ['Planet', `Leave empty for ${ctx.world.name}. Write “Whole universe” for an event that belongs to the whole universe, or another planet’s name.`],
        ['Linked cards', 'Names of lore cards this event is about, separated by commas'],
      ] },
      { type: 'h1', text: 'Event name' },
      ...['Era', 'Year', 'Month', 'Day', 'Planet', 'Linked cards'].map((n) => ({ type: 'p', text: `${n}: ` })),
      { type: 'p', text: '' },
    ];
  },
  plan(item, ctx) {
    const read = readItem(item, ['Era', 'Year', 'Month', 'Day', 'Planet', 'Linked cards', 'Date']);
    const f = read.fields;
    if (isPlaceholder(read.title) && !Object.values(f).some(Boolean) && !read.main.length) return null;
    const notes = [];
    const planetName = (f.Planet || '').trim();
    let worldId = ctx.worldId;
    if (/^(whole )?universe$|^universal$/i.test(planetName)) worldId = null;
    else if (planetName) {
      const w = findByName(ctx.worlds, planetName);
      if (w) worldId = w.id; else notes.push(`No planet called “${planetName}”: it goes on ${ctx.world.name}`);
    }
    const eraName = (f.Era || '').trim();
    const era = eraName ? ctx.eras.find((e) => norm(e.name) === norm(eraName) && (!e.world_id || e.world_id === (worldId || ctx.worldId))) : null;
    if (eraName && !era) notes.push(`New era: ${eraName}`);
    const months = parseMonths(ctx.calendar?.months);
    const monthOf = (v) => {
      if (!v) return 1;
      const n = parseInt(v, 10);
      if (Number.isFinite(n)) return n;
      const i = months.findIndex((m) => norm(m.name) === norm(v));
      if (i >= 0) return i + 1;
      notes.push(`Month “${v}” isn’t in the calendar: using month 1`);
      return 1;
    };
    const year = parseInt(f.Year, 10);
    if (f.Year && !Number.isFinite(year)) notes.push(`Year “${f.Year}” isn’t a number: using 0`);
    const linkedNames = (f['Linked cards'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    const linked = linkedNames.map((n) => ctx.universeEntries.find((e) => norm(e.title) === norm(n))).filter(Boolean);
    if (linked.length < linkedNames.length) notes.push(`Not found: ${linkedNames.filter((n) => !linked.some((e) => norm(e.title) === norm(n))).join(', ')}`);
    const existing = ctx.events.find((ev) => norm(ev.title) === norm(read.title) && (ev.world_id || null) === worldId);
    const description = [textOf(read.main), ...read.sections.map((s) => [s.name, textOf(s.parts)].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n');
    const when = [era?.name || eraName, f.Year && `year ${f.Year}`].filter(Boolean).join(', ');
    return {
      title: read.title, existing, notes,
      summary: [when || 'no date', description && 'description', linked.length && plural(linked.length, 'linked card')].filter(Boolean).join(', '),
      data: { worldId, eraName, era, year: Number.isFinite(year) ? year : 0, month: monthOf(f.Month), day: parseInt(f.Day, 10) || 1, description, linkedIds: linked.map((e) => e.id) },
    };
  },
  async apply(p, mode, ctx) {
    const d = p.data;
    let era = d.era;
    if (!era && d.eraName) {
      era = ctx.eras.find((e) => norm(e.name) === norm(d.eraName) && (!e.world_id || e.world_id === (d.worldId || ctx.worldId)));
      if (!era) { era = await insertEra({ universeId: ctx.universeId, worldId: d.worldId, position: 'end', data: { name: d.eraName, color: '#7C3AED' } }); ctx.eras.push(era); }
    }
    const payload = {
      universe_id: ctx.universeId, world_id: d.worldId, title: p.title.trim(), description: d.description,
      era_id: era?.id || '', year: d.year, month: d.month, day: d.day,
      universal_stardate: ctx.calendar ? dateToEraStardate(d.year, d.month, d.day, era, ctx.calendar) : 0,
      linked_entry_ids: JSON.stringify(d.linkedIds),
    };
    const target = mode === 'update' ? p.existing : null;
    const saved = target ? await base44.entities.TimelineEvent.update(target.id, payload).then(() => ({ ...target, ...payload })) : await base44.entities.TimelineEvent.create(payload);
    if (!target) ctx.events.push(saved);
    return { saved, eraId: era?.id };
  },
  async finish(results, ctx) {
    for (const eraId of new Set(results.map((r) => r.eraId).filter(Boolean))) await stretchErasForEvent({ universeId: ctx.universeId, eraId }).catch(() => {});
  },
};

// ════════════════════════ Languages ════════════════════════
const DEFAULT_POS = [
  { name: 'Noun', gloss: 'n', color: '#3B82F6' }, { name: 'Verb', gloss: 'v', color: '#10B981' },
  { name: 'Adjective', gloss: 'adj', color: '#F59E0B' }, { name: 'Adverb', gloss: 'adv', color: '#8B5CF6' },
  { name: 'Pronoun', gloss: 'pron', color: '#EC4899' }, { name: 'Preposition', gloss: 'prep', color: '#06B6D4' },
  { name: 'Conjunction', gloss: 'conj', color: '#EF4444' }, { name: 'Interjection', gloss: 'intj', color: '#6B7280' },
];
const DEFAULT_PHONOLOGY = { consonants: ['p', 't', 'k', 'b', 'd', 'g', 'm', 'n', 's', 'l', 'r', 'h'], vowels: ['a', 'e', 'i', 'o', 'u'], syllableStructures: ['CV', 'CVC', 'V'] };
const WORD_COLS = { word: ['word', 'conlang', 'term'], translation: ['translation', 'meaning', 'english', 'gloss'], part_of_speech: ['part of speech', 'pos', 'type', 'word class'], pronunciation: ['pronunciation', 'ipa', 'sounds like'], definition: ['definition', 'description'], etymology: ['etymology', 'root', 'origin'], notes: ['notes', 'note', 'comments'] };
const PHRASE_COLS = { phrase: ['phrase', 'sentence', 'saying'], translation: ['translation', 'meaning', 'english'], notes: ['notes', 'note', 'comments'] };
const safeJson = (s, d) => { try { const v = JSON.parse(s || ''); return v ?? d; } catch { return d; } };

// A table's rows as objects, by its header row when it has one (else the usual column order).
function tableRecords(rows, cols) {
  const keys = Object.keys(cols);
  const head = rows[0].map((h) => keys.find((k) => cols[k].includes(norm(h))));
  const hasHead = head.filter(Boolean).length >= 1 && head.some((h, i) => h && norm(rows[0][i]) !== '');
  const map = hasHead ? head : keys;
  return (hasHead ? rows.slice(1) : rows).map((r) => Object.fromEntries(map.map((k, i) => [k, (r[i] || '').trim()]).filter(([k]) => k))).filter((o) => Object.values(o).some(Boolean));
}

const languageKind = {
  id: 'language', label: 'Languages and word lists', group: 'Timeline, languages and resources', fileName: 'Languages – import template.docx',
  template: () => [
    { type: 'noteTitle', text: 'Languages: import template' },
    NOTE('Use this file to bring in a language you have already made: its description, its words, phrases and grammar notes. Everything in grey boxes is ignored when you upload.'),
    NOTE('1. Each language starts with its name in the Heading 1 style. Write about the language underneath.'),
    NOTE('2. Under the Words heading, fill in the table, one word per row. Add rows as you need (in Word: Tab in the last cell). Only the Word column is needed. You can paste a table from a spreadsheet, as long as its first row has the column names.'),
    NOTE('3. Phrases work the same way. Under Grammar, each Heading 3 becomes a grammar section (Word order, Plurals…).'),
    NOTE('4. A language that already exists gets the new words and phrases added; words it already has are left as they are. Languages belong to the whole universe and are found in the Multiversal Library.'),
    NOTE('5. Save as a Word file (.docx) and upload it in Settings › Downloads & Uploads, under “Bring in your existing lore”.'),
    { type: 'h1', text: 'Language name' },
    { type: 'p', text: '' },
    { type: 'h2', text: 'Words' },
    { type: 'table', header: true, rows: [['Word', 'Translation', 'Part of speech', 'Pronunciation', 'Definition', 'Notes'], ['', '', '', '', '', ''], ['', '', '', '', '', '']] },
    { type: 'h2', text: 'Phrases' },
    { type: 'table', header: true, rows: [['Phrase', 'Translation', 'Notes'], ['', '', ''], ['', '', '']] },
    { type: 'h2', text: 'Grammar' },
    { type: 'h3', text: 'Word order' },
    { type: 'p', text: '' },
  ],
  plan(item, ctx) {
    const read = readItem(item, []);
    const words = (sectionByName(read, 'Words', 'Vocabulary', 'Lexicon', 'Dictionary')?.tables || read.sections.filter((s) => !s.name).flatMap((s) => s.tables)).flatMap((t) => tableRecords(t, WORD_COLS)).filter((w) => w.word);
    const phrases = (sectionByName(read, 'Phrases', 'Phrasebook')?.tables || []).flatMap((t) => tableRecords(t, PHRASE_COLS)).filter((x) => x.phrase);
    const grammarSec = sectionByName(read, 'Grammar');
    const grammar = (grammarSec?.parts || []).filter((x) => x.title || x.text).map((x) => ({ title: x.title || 'Grammar', body: x.text }));
    if (isPlaceholder(read.title) && !words.length && !phrases.length && !read.main.length && !grammar.some((g) => g.body)) return null;
    const existing = findByName(ctx.languages, read.title);
    const description = [textOf(read.main), ...read.sections.filter((s) => s.name && !['words', 'vocabulary', 'lexicon', 'dictionary', 'phrases', 'phrasebook', 'grammar'].includes(norm(s.name))).map((s) => `${s.name}\n${textOf(s.parts)}`)].filter(Boolean).join('\n\n');
    return {
      title: read.title, existing, notes: [],
      summary: [words.length && plural(words.length, 'word'), phrases.length && plural(phrases.length, 'phrase'), grammar.filter((g) => g.body).length && plural(grammar.filter((g) => g.body).length, 'grammar section'), description && 'description'].filter(Boolean).join(', ') || 'name only',
      data: { words, phrases, grammar: grammar.filter((g) => g.body), description },
    };
  },
  async apply(p, mode, ctx) {
    const { words, phrases, grammar, description } = p.data;
    let lang = mode === 'update' ? p.existing : null;
    if (lang) {
      const patch = {};
      if (description) patch.description = description;
      if (phrases.length) { const have = safeJson(lang.phrasebook, []); patch.phrasebook = JSON.stringify([...have, ...phrases.filter((x) => !have.some((h) => norm(h.phrase) === norm(x.phrase))).map((x) => ({ phrase: x.phrase, translation: x.translation || '', notes: x.notes || '' }))]); }
      if (grammar.length) { const have = safeJson(lang.grammar, []); patch.grammar = JSON.stringify([...have, ...grammar.filter((g) => !have.some((h) => norm(h.title) === norm(g.title)))]); }
      if (Object.keys(patch).length) await base44.entities.Language.update(lang.id, patch);
    } else {
      lang = await base44.entities.Language.create({
        name: p.title.trim(), description, universe_id: ctx.universeId, world_id: '',
        parts_of_speech: JSON.stringify(DEFAULT_POS), phonology: JSON.stringify(DEFAULT_PHONOLOGY),
        grammar: JSON.stringify(grammar), orthography: JSON.stringify({ rules: [], defaultPronunciation: '' }),
        phrasebook: JSON.stringify(phrases.map((x) => ({ phrase: x.phrase, translation: x.translation || '', notes: x.notes || '' }))),
      });
      ctx.languages.push(lang);
    }
    const have = p.existing && mode === 'update' ? await fetchAll(base44.entities.Lexeme, { language_id: lang.id }, 'word') : [];
    const seen = new Set(have.map((w) => norm(w.word)));
    const fresh = words.filter((w) => { const k = norm(w.word); if (seen.has(k)) return false; seen.add(k); return true; });
    if (fresh.length) await base44.entities.Lexeme.bulkCreate(fresh.map((w) => ({ language_id: lang.id, word: w.word, translation: w.translation || '', part_of_speech: w.part_of_speech || '', pronunciation: w.pronunciation || '', definition: w.definition || '', etymology: w.etymology || '', notes: w.notes || '', is_root: true })));
    return { saved: lang };
  },
};

// ════════════════════════ Resources ════════════════════════
const RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
const resourceCategory = (v) => {
  const n = norm(v).replace(/s$/, '');
  return RESOURCE_CATEGORIES.find((c) => [norm(c.key), norm(c.label).replace(/s$/, ''), norm(c.label)].includes(n) || norm(c.label).split(/ & | and /).some((x) => x.replace(/s$/, '') === n));
};
const resourceKind = {
  id: 'resource', label: 'Resources and currencies', group: 'Timeline, languages and resources', fileName: 'Resources – import template.docx',
  template: (ctx) => [
    { type: 'noteTitle', text: 'Resources: import template' },
    NOTE('Use this file to bring in this planet’s resources: foods, spices, metals, jewels, timber, magical reagents, currencies and anything else that is traded. Everything in grey boxes is ignored when you upload.'),
    NOTE('1. Each resource starts with its name in the Heading 1 style, with its details underneath as “Field: value”, then a description.'),
    NOTE('2. Save as a Word file (.docx) and upload it in Settings › Downloads & Uploads, under “Bring in your existing lore”. A resource that already exists on this planet can be updated or skipped.'),
    NOTE('The table below explains each field. It is only a guide, and is ignored when you upload.'),
    { type: 'table', header: true, rows: [
      ['Field', 'What to write'],
      ['Category', `One of: ${RESOURCE_CATEGORIES.map((c) => c.label).join(', ')}. Anything else becomes a category of your own.`],
      ['Variety', 'Optional, e.g. a kind or grade'],
      ['Value', 'A number: what it is worth compared with other resources (currencies: how many of the base unit)'],
      ['Unit', 'e.g. pouch, bar, kg, coin'],
      ['Rarity', 'Common, Uncommon, Rare, Very rare or Legendary'],
      ['Icon', 'An emoji, e.g. 🧂'],
      ['Made in', `The name of a place (a location card on ${ctx.world.name}) where it comes from`],
    ] },
    { type: 'h1', text: 'Resource name' },
    ...['Category', 'Variety', 'Value', 'Unit', 'Rarity', 'Icon', 'Made in'].map((n) => ({ type: 'p', text: `${n}: ` })),
    { type: 'p', text: '' },
  ],
  plan(item, ctx) {
    const read = readItem(item, ['Category', 'Variety', 'Subtype', 'Value', 'Base value', 'Unit', 'Rarity', 'Icon', 'Made in']);
    const f = read.fields;
    if (isPlaceholder(read.title) && !Object.values(f).some(Boolean) && !read.main.length) return null;
    const notes = [];
    const cat = f.Category ? resourceCategory(f.Category) : null;
    if (f.Category && !cat) notes.push(`New category: ${f.Category}`);
    const placeName = f['Made in'] || '';
    const place = placeName ? ctx.entries.find((e) => e.category === 'location' && norm(e.title) === norm(placeName)) : null;
    if (placeName && !place) notes.push(`No location card called “${placeName}”`);
    const rarity = RARITIES.find((r) => norm(r.replace('_', ' ')) === norm(f.Rarity)) || '';
    if (f.Rarity && !rarity) notes.push(`Rarity “${f.Rarity}” isn’t one of the five: left as Common`);
    const value = parseFloat(String(f.Value || f['Base value'] || '').replace(/,/g, ''));
    const existing = ctx.goods.find((g) => g.world_id === ctx.worldId && norm(g.name) === norm(read.title));
    const description = [textOf(read.main), ...read.sections.map((s) => [s.name, textOf(s.parts)].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n');
    return {
      title: read.title, existing, notes,
      summary: [cat?.label || f.Category || 'no category', Number.isFinite(value) && `value ${value}`, description && 'description'].filter(Boolean).join(', '),
      data: { f, cat, place, rarity, value, description },
    };
  },
  async apply(p, mode, ctx) {
    const { f, cat, place, rarity, value, description } = p.data;
    const category = cat?.key || (f.Category ? 'custom' : 'custom');
    const data = {
      name: p.title.trim(),
      ...(f.Category || !p.existing ? { category, custom_category: cat ? '' : (f.Category || '') } : {}),
      ...(f.Variety || f.Subtype ? { subcategory: f.Variety || f.Subtype } : {}),
      ...(description ? { description } : {}),
      ...(Number.isFinite(value) ? { base_value: value } : {}),
      ...(f.Unit ? { unit: f.Unit } : {}),
      ...(rarity ? { rarity } : {}),
      ...(f.Icon ? { icon: f.Icon } : {}),
      ...(place ? { settlement_id: place.id } : {}),
    };
    const target = mode === 'update' ? p.existing : null;
    if (target) { await base44.entities.TradeGood.update(target.id, data); return { saved: { ...target, ...data } }; }
    const saved = await base44.entities.TradeGood.create({
      universe_id: ctx.universeId, world_id: ctx.worldId, unit: 'unit', rarity: 'common', icon: cat?.icon || '📦', base_value: 1,
      is_custom: true, isIngredient: isIngredientCategory(category), isMaterial: isMaterialCategory(category), tags: '[]', image_url: '', settlement_id: '',
      ...data,
    });
    ctx.goods.push(saved);
    return { saved };
  },
};

// ════════════════════════ Careers ════════════════════════
const CAREER_FIELDS = ['Group', 'Kind', 'Icon', 'Workplace', 'Social standing', 'Danger', 'Pay', 'Currency', 'Paid', 'Training'];
const CAREER_LISTS = { Duties: 'duties', Skills: 'skills', Tools: 'tools', Ranks: 'ranks', Tags: 'tags', Notes: 'notes' };
const careerKind = {
  id: 'career', label: 'Careers', group: 'Timeline, languages and resources', fileName: 'Careers – import template.docx',
  template: (ctx) => [
    { type: 'noteTitle', text: 'Careers: import template' },
    NOTE('Use this file to bring in this planet’s careers and jobs, with their duties. They appear in the Resource Bank under Careers. Everything in grey boxes is ignored when you upload.'),
    NOTE('1. Each career starts with its name in the Heading 1 style, then its details as “Field: value”, then its job description.'),
    NOTE('2. Put its duties, skills, tools, ranks and tags under headings of those names (Heading 2), one per line or bullet. Ranks go lowest first, e.g. “Apprentice – learns the trade”.'),
    NOTE('3. Save as a Word file (.docx) and upload it in Settings › Downloads & Uploads, under “Bring in your existing lore”. A career that already exists on this planet can be updated or skipped.'),
    { type: 'table', header: true, rows: [
      ['Field', 'What to write'],
      ['Group', `A job group, e.g. ${(ctx.careerGroups || []).slice(0, 3).map((g) => g.name).join(', ') || 'Academia & scholarship'}. A new name makes a new group.`],
      ['Kind', 'Real, Fictional, or a label of your own'],
      ['Icon', 'An emoji, e.g. 🔨'],
      ['Workplace', 'Where the work happens'],
      ['Social standing', `e.g. ${STATUS_OPTIONS.join(', ')}`],
      ['Danger', `e.g. ${DANGER_OPTIONS.join(', ')}`],
      ['Pay', 'A number'],
      ['Currency', 'The name of one of this planet’s currencies (empty: base value)'],
      ['Paid', 'e.g. per day, per year, per job'],
      ['Training', 'How someone enters the career'],
    ] },
    { type: 'h1', text: 'Career name' },
    ...CAREER_FIELDS.map((n) => ({ type: 'p', text: `${n}: ` })),
    { type: 'p', text: '' },
    ...Object.keys(CAREER_LISTS).flatMap((n) => [{ type: 'h2', text: n }, { type: 'p', text: '' }]),
  ],
  plan(item, ctx) {
    const read = readItem(item, CAREER_FIELDS);
    const f = read.fields;
    if (isPlaceholder(read.title) && !Object.values(f).some(Boolean) && !read.main.length) return null;
    const notes = [];
    const lists = {};
    for (const [name, key] of Object.entries(CAREER_LISTS)) {
      const s = sectionByName(read, name);
      lists[key] = s ? s.list.map((x) => x.replace(/^[•*-]\s*/, '').trim()).filter(Boolean) : null;
    }
    const group = f.Group ? (ctx.careerGroups || []).find((g) => norm(g.name) === norm(f.Group)) : null;
    if (f.Group && !group) notes.push(`New job group: ${f.Group}`);
    const currency = f.Currency ? ctx.goods.find((g) => g.category === 'currency' && norm(g.name) === norm(f.Currency) && (!g.world_id || g.world_id === ctx.worldId)) : null;
    if (f.Currency && !currency) notes.push(`No currency called “${f.Currency}”: pay left in base value`);
    const pay = parseFloat(String(f.Pay || '').replace(/,/g, ''));
    const existing = (ctx.careers || []).find((c) => norm(c.name) === norm(read.title));
    const description = textOf(read.main);
    return {
      title: read.title, existing, notes,
      summary: [f.Group || 'no group', lists.duties?.length && `${lists.duties.length} duties`, description && 'description'].filter(Boolean).join(', '),
      data: { f, lists, group, currency, pay, description },
    };
  },
  async apply(p, mode, ctx) {
    const { f, lists, currency, pay, description } = p.data;
    let group = p.data.group || (f.Group ? (ctx.careerGroups || []).find((g) => norm(g.name) === norm(f.Group)) : null);
    if (f.Group && !group) {
      group = await base44.entities.CareerGroup.create({ universe_id: ctx.universeId, world_id: ctx.worldId, name: f.Group, description: '', icon: '', color: '', hidden: false, sort_order: (ctx.careerGroups || []).length });
      (ctx.careerGroups ||= []).push(group);
    }
    const ranks = lists.ranks?.map((r) => { const [title, ...rest] = r.split(/\s+[–—-]\s+/); return { title: title.trim(), description: rest.join(' – ').trim(), wage: null }; });
    const data = {
      name: p.title.trim(),
      ...(group ? { group_id: group.id } : {}),
      ...(f.Kind ? { kind: ['real', 'fictional'].includes(norm(f.Kind)) ? norm(f.Kind) : f.Kind } : {}),
      ...(f.Icon ? { icon: f.Icon } : {}),
      ...(f.Workplace ? { workplace: f.Workplace } : {}),
      ...(f['Social standing'] ? { social_status: f['Social standing'] } : {}),
      ...(f.Danger ? { danger: f.Danger } : {}),
      ...(Number.isFinite(pay) ? { wage_amount: pay } : {}),
      ...(currency ? { wage_currency_id: currency.id } : {}),
      ...(f.Paid ? { wage_period: f.Paid } : {}),
      ...(f.Training ? { training: f.Training } : {}),
      ...(description ? { description } : {}),
      ...(lists.duties ? { duties: JSON.stringify(lists.duties) } : {}),
      ...(lists.skills ? { skills: JSON.stringify(lists.skills) } : {}),
      ...(lists.tools ? { tools: JSON.stringify(lists.tools) } : {}),
      ...(lists.tags ? { tags: JSON.stringify(lists.tags) } : {}),
      ...(ranks ? { ranks: JSON.stringify(ranks) } : {}),
      ...(lists.notes ? { notes: lists.notes.join('\n') } : {}),
    };
    const target = mode === 'update' ? p.existing : null;
    if (target) { await base44.entities.Career.update(target.id, data); return { saved: { ...target, ...data } }; }
    const saved = await base44.entities.Career.create({
      universe_id: ctx.universeId, world_id: ctx.worldId, group_id: '', kind: '', icon: '', description: '',
      duties: '[]', skills: '[]', tools: '[]', tags: '[]', ranks: '[]', custom_fields: '[]',
      resource_ids: '[]', location_ids: '[]', faction_ids: '[]', species_ids: '[]', people_ids: '[]',
      hidden: false, sort_order: (ctx.careers || []).length, default_key: '',
      ...data,
    });
    (ctx.careers ||= []).push(saved);
    return { saved };
  },
};

export function importKinds(ctx) {
  return [...loreKinds(ctx), timelineKind, languageKind, resourceKind, careerKind];
}
