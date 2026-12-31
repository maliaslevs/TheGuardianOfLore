import { wallKind } from '@/lib/wallKinds';
import { isHousePin } from '@/lib/housePins';
import { vehicleOf } from '@/lib/vehicles';
import { fetchAll, careerPlainText } from '@/lib/careers';
import { base44 } from '@/api/base44Client';
import { quietLast, untouched } from '@/lib/sea/cards';
import { isStored, readLong, saveDoc } from '@/lib/longText';
import { fetchBytes, openPdf, pdfText, parseAnnotations } from '@/lib/pdfDocs';
import { parseLoreDate } from '@/lib/loreDates';
import { tableText } from '@/components/board/BoardTable';
import { castLine, readScene } from '@/lib/figures/scene';
import { landformById } from '@/lib/landforms';
import { parsePlan, buildingType, material, openingKind, floorLabel } from '@/lib/floorplan';
import { itemDef, itemName } from '@/lib/floorplanItems';
import { mapKind } from '@/lib/mapKinds';
import { FLOAT_LEVELS, footprintOn } from '@/lib/floatingIslands';
import { booksOf, loadShelf, single } from '@/lib/series/shelf';
import { misleadText, seriesText } from '@/lib/series/text';
import { loadTimes } from '@/lib/worldTimeStore';

// Everything the Lore Librarian can read about a universe, as plain-text
// "items" (one per lore card, document, event, board, map, language…), and a
// way to pick the items that matter for a question within a size budget.

const E = base44.entities;
const safe = (p) => p.catch(() => []);
export const stripHtml = (html) => {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = String(html).replace(/<\/(p|h[1-6]|li|blockquote|div|tr)>/gi, '$&\n').replace(/<br\s*\/?>/gi, '\n');
  return (d.textContent || '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+/g, ' ').trim();
};
const parse = (s, fallback) => { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } };
const clean = (v) => String(v ?? '').trim();

// Fields that are ids, files, settings or drawing data rather than words.
const SKIP_FIELD = /(^id$|_id$|_ids$|^created|^updated|url$|_url$|^order$|^x$|^y$|^z$|width|height|color|colour|^path$|points|polygon|geometry|^theme|settings|style|^font|_font$|opacity|zoom|^lat|^lng|^lon|seed|^data$|^image|cover|thumbnail|icon|^size$|annotations|^gallery$|^body$|^text_content$|level_path|label_path|^era_presence$|^enable_|stardate|^globe|^cols$|^rows$|sea_level|rotation|^scale$|^on_|^is_|^has_|^show|^use_)/i;

// Generic "field: value" text for any record.
function recordText(rec, skip = []) {
  const lines = [];
  for (const [k, v] of Object.entries(rec || {})) {
    if (SKIP_FIELD.test(k) || skip.includes(k) || v == null || v === '') continue;
    if (typeof v === 'string') {
      const t = v.trim();
      if (!t || t.length > 4000 || /^[[{]/.test(t) || /^https?:\/\//.test(t) || /^data:/.test(t)) continue;
      lines.push(`${k.replace(/_/g, ' ')}: ${t.includes('<') ? stripHtml(t) : t}`);
    } else if (typeof v === 'number' && /(year|population|age|founded|level|area|length|distance|depth|elevation|day|month)/i.test(k) && !/^globe|scale|zoom|rotation/i.test(k)) {
      lines.push(`${k.replace(/_/g, ' ')}: ${v}`);
    }
  }
  return lines.join('\n');
}

// One lore card in plain text: its fields, its links and its body.
export function loreText(e, loreById = {}) {
  const fields = Object.entries(parse(e.structured_fields, {}) || {})
    .filter(([, v]) => typeof v === 'string' && v.trim())
    .map(([k, v]) => {
      const d = parseLoreDate(v.trim()); // dates in words: “year 1203, month 4, day 12”
      return `${k}: ${d ? `year ${d.year}, month ${d.month}, day ${d.day}${d.era ? ` (${d.era})` : ''}` : v.includes('<') ? stripHtml(v) : v}`;
    }).join('\n');
  const rels = (parse(e.relationships, []) || []).map((r) => {
    const other = loreById[r.target_id || r.entry_id || r.id];
    return other ? `${r.type || r.label || 'related to'}: ${other.title}` : '';
  }).filter(Boolean).join('; ');
  const body = stripHtml(e.body);
  const ingredients = (e.category === 'recipe' || e.category === 'spell') ? (parse(e.ingredients, []) || []).filter((r) => r?.name).map((r) => [r.quantity, r.name, r.note && `(${r.note})`].filter(Boolean).join(' ')).join('; ') : '';
  return [`Category: ${e.custom_category || e.category || ''}`, ingredients && `${e.category === 'spell' ? 'Components' : 'Ingredients'}: ${ingredients}`, fields, rels && `Relationships: ${rels}`, body, e.citation && `Source: ${e.citation}`].filter(Boolean).join('\n');
}

// Text of a PDF (all pages), via pdf.js.
export async function pdfTextFromUrl(url) {
  const pdf = await openPdf(await fetchBytes(url));
  try { return await pdfText(pdf); } finally { pdf.destroy(); }
}

/**
 * Loads everything for a universe (and lore cards from every universe, for
 * pulling). Returns { items, counts, loadedAt }.
 * onProgress(message) is called as parts load.
 */
export async function gatherKnowledge({ worldId, universeId, onProgress = () => {} }) {
  onProgress('Opening the library…');
  const [universes, worlds] = await Promise.all([safe(E.Universe.list('-updated_date', 500)), safe(E.World.list('-updated_date', 1000))]);
  const uid = universeId || worlds.find((w) => w.id === worldId)?.universe_id || '';
  const uniWorlds = worlds.filter((w) => w.universe_id === uid);
  const wids = uniWorlds.map((w) => w.id);
  const inUni = { universe_id: uid };
  const inWorlds = wids.length ? { world_id: { $in: wids } } : { world_id: worldId || '__none' };
  const worldName = Object.fromEntries(worlds.map((w) => [w.id, w.name]));
  const uniName = Object.fromEntries(universes.map((u) => [u.id, u.name]));

  onProgress('Reading lore cards, the timeline and documents…');
  const [
    lore, events, eras, docs, folders, boards, cards, links, maps, pins, territories, labels, roads, tradeRoutes, rivers,
    languages, taxa, goods, recipes, continents, systems, calendars, levels, familyBoards, familyCards, careers, careerGroups,
  ] = await Promise.all([
    safe(E.LoreEntry.list('-updated_date', 5000)),
    safe(E.TimelineEvent.filter(inUni, 'universal_stardate', 5000)),
    safe(E.Era.filter(inUni, 'order', 500)),
    safe(E.Document.filter(inWorlds, 'title', 2000)),
    safe(E.DocumentFolder.filter(inWorlds, 'name', 1000)),
    safe(E.Board.filter(inWorlds, 'order', 500)),
    safe(E.TimelineBoardCard.filter(inUni, 'y', 5000)),
    safe(E.TimelineBoardLink.filter(inUni, '-created_date', 5000)),
    safe(E.WorldMap.filter(inWorlds, 'name', 500)),
    safe(E.MapPin.filter(inWorlds, 'name', 5000)),
    safe(E.Territory.filter(inWorlds, 'name', 5000)),
    safe(E.MapLabel.filter(inWorlds, 'text', 5000)),
    safe(E.Road.filter(inWorlds, 'name', 5000)),
    safe(E.TradeRoute.filter(inWorlds, 'name', 2000)),
    safe(E.River.filter(inWorlds, 'name', 2000)),
    safe(E.Language.filter(inUni, 'name', 500)),
    safe(E.Taxon.filter(inUni, 'name', 3000)),
    safe(E.TradeGood.filter(inUni, 'name', 3000)),
    safe(E.Recipe.filter(inUni, 'name', 2000)),
    safe(E.Continent.filter(inWorlds, 'name', 500)),
    safe(E.WritingSystem.filter(inUni, 'name', 200)),
    safe(E.Calendar.filter(inUni, 'name', 200)),
    safe(E.EvolutionLevel.filter(inUni, 'order', 200)),
    safe(E.FamilyBoard.filter(inUni, 'name', 200)),
    safe(E.FamilyBoardCard.filter(inUni, 'name', 3000)),
    safe(fetchAll(E.Career, inWorlds, 'name')),
    safe(fetchAll(E.CareerGroup, inWorlds, 'name')),
  ]);
  const lexemes = languages.length ? await safe(fetchAll(E.Lexeme, { language_id: { $in: languages.map((l) => l.id) } }, 'word')) : [];

  // PDFs read once and remembered (text_content), so later questions are quick.
  const unread = docs.filter((d) => d.kind !== 'written' && d.kind !== 'sheet' && d.file_url && !d.text_content);
  for (let i = 0; i < unread.length; i++) {
    const d = unread[i];
    onProgress(`Reading PDF ${i + 1} of ${unread.length}: ${d.title}`);
    try {
      const text = await pdfTextFromUrl(d.file_url);
      d.text_content = text || ' ';
      saveDoc(d.id, { text_content: d.text_content }).catch(() => {});
    } catch { d.text_content = ''; }
  }

  // Long texts are kept zipped or in pieces.
  const open = async (d, field) => { try { d[field] = await readLong(d, field); } catch (err) { console.warn('Document text', d.title, err); d[field] = ''; } };
  const packed = docs.filter((d) => d.kind !== 'sheet' && ['body', 'text_content', 'annotations'].some((f) => isStored(d[f])));
  for (let i = 0; i < packed.length; i += 4) {
    onProgress(`Opening long documents ${i + 1} of ${packed.length}…`);
    await Promise.all(packed.slice(i, i + 4).map((d) => Promise.all(['body', 'text_content', 'annotations'].filter((f) => isStored(d[f])).map((f) => open(d, f)))));
  }

  // Spreadsheets are read from their cells, a few at a time.
  const sheets = docs.filter((d) => d.kind === 'sheet');
  if (sheets.length) {
    onProgress('Reading spreadsheets…');
    const { sheetText } = await import('@/lib/sheets/sheetDocs');
    for (let i = 0; i < sheets.length; i += 6) await Promise.all(sheets.slice(i, i + 6).map(async (d) => { d.text_content = await sheetText(d); }));
  }

  // how time on each planet and universe compares, in every universe
  const time = await loadTimes(universes.length < 500 && worlds.length < 1000 ? { universes, worlds } : {}).catch((err) => { console.error('Time across worlds', err); return null; });

  onProgress('Putting it together…');
  const items = [];
  const where = (wid) => (wid ? worldName[wid] || 'another planet' : 'whole universe');
  const add = (kind, id, title, text, { world = '', wid = '', local = false, foreign = false, rank = 0, doc = '' } = {}) => {
    const t = clean(text);
    items.push({ key: `${kind}:${id}`, kind, id, title: clean(title) || 'Untitled', where: world, wid, local, foreign, rank, text: t, ...(doc && { doc }) }); // doc: which kind of document
  };
  const loreById = Object.fromEntries(lore.map((e) => [e.id, e]));
  const eraName = Object.fromEntries(eras.map((e) => [e.id, e.name]));

  // Universe and planets
  for (const u of universes.filter((x) => x.id === uid)) add('universe', u.id, u.name, recordText(u, ['name']), { local: true, rank: 3 });
  for (const w of uniWorlds) {
    if (w.is_pocket_universe) continue; // described with its portals below
    add('planet', w.id, w.name, recordText(w, ['name', 'pocket_card_id', 'pocket_timeline_world_id']), { world: w.name, wid: w.id, local: w.id === worldId, rank: 3 });
  }

  // Lore cards: every universe (others only briefly, for pulling into this one)
  for (const e of quietLast(lore)) { // (the sea creatures every planet came with are named last, and those of other universes not at all)
    const mine = e.universe_id === uid; if (!mine && untouched(e)) continue;
    const text = loreText(e, loreById);
    add('lore', e.id, e.title, mine ? text : text.slice(0, 800), {
      world: mine ? where(e.world_id) : `${uniName[e.universe_id] || 'another universe'} / ${worldName[e.world_id] || 'unknown planet'}`,
      wid: e.world_id || '', local: e.world_id === worldId, foreign: !mine, rank: mine ? 2 : 0,
    });
  }

  // Timeline
  for (const era of eras) add('era', era.id, era.name, recordText(era, ['name']), { world: where(era.world_id), local: !era.world_id || era.world_id === worldId, rank: 2 });
  for (const ev of events) {
    const linked = (parse(ev.linked_entry_ids, []) || []).map((id) => loreById[id]?.title).filter(Boolean);
    const date = [ev.year != null && `Year ${ev.year}`, ev.month && `month ${ev.month}`, ev.day && `day ${ev.day}`].filter(Boolean).join(', ');
    add('event', ev.id, ev.title, [
      `When: ${date}${ev.era_id && eraName[ev.era_id] ? ` (${eraName[ev.era_id]})` : ''}`,
      stripHtml(ev.description), linked.length && `Involves: ${linked.join(', ')}`,
    ].filter(Boolean).join('\n'), { world: where(ev.world_id), wid: ev.world_id || '', local: ev.world_id === worldId, rank: 1 });
  }

  // Documents (written ones, PDFs, spreadsheets, imports) with their folders and notes
  const folderById = Object.fromEntries(folders.map((f) => [f.id, f]));
  const folderPath = (id) => { const out = []; let f = folderById[id]; const seen = new Set(); while (f && !seen.has(f.id)) { seen.add(f.id); out.unshift(f.name); f = folderById[f.parent_id]; } return out.join(' › '); };
  for (const d of docs) {
    const notes = parseAnnotations(d.annotations).filter((a) => a.type === 'text' && a.text?.trim()).map((a) => `(note on page ${a.page + 1}) ${a.text}`);
    const body = d.kind === 'written' ? stripHtml(d.body) : clean(d.text_content);
    add('document', d.id, d.title, [
      d.folder_id && `Folder: ${folderPath(d.folder_id)}`,
      `Type: ${d.kind === 'written' ? (d.file_name ? `imported from ${d.file_name}` : 'written in the app') : d.kind === 'sheet' ? 'spreadsheet (one line per row: its number, then each filled cell as column=what it says)' : 'PDF'}`,
      clean(d.series) && `Series: ${clean(d.series)}${typeof d.series_number === 'number' ? `, book ${d.series_number}` : ''}`,
      d.description && `About: ${d.description}`,
      notes.length && `Notes written on it:\n${notes.join('\n')}`,
      body ? `Text:\n${body}` : '(no readable text)',
    ].filter(Boolean).join('\n'), { world: where(d.world_id), wid: d.world_id || '', local: d.world_id === worldId, rank: 2, doc: d.kind || 'pdf' });
  }

  // Series of books, and the misleads planned for them
  const shelf = await loadShelf(uid, docs).catch((err) => { console.warn('Series', err); return { series: [], misleads: [] }; });
  for (const s of shelf.series) add('series', s.id || s.name, s.name, seriesText(s, booksOf(s, docs)), { local: docs.some((d) => d.world_id === worldId && clean(d.series) === clean(s.name)), rank: 2 });
  for (const m of shelf.misleads) {
    const own = docs.find((d) => d.id === m.document_id), series = shelf.series.find((s) => s.id && s.id === m.series_id) || (own && clean(own.series) && shelf.series.find((s) => clean(s.name) === clean(own.series))) || null;
    add('mislead', m.id, m.title, misleadText(m, { series, books: series ? booksOf(series, docs) : own ? single(own) : [], titles: Object.fromEntries(m.about.map((x) => [x, loreById[x]?.title])) }), { rank: 2 });
  }

  // Boards: what's on them and how it's connected
  const cardLabel = (c) => {
    if (c.lore_entry_id) return `lore card “${loreById[c.lore_entry_id]?.title || '?'}”`;
    if (c.event_id) return `event “${events.find((e) => e.id === c.event_id)?.title || '?'}”`;
    if (c.document_id) return `document “${docs.find((x) => x.id === c.document_id)?.title || '?'}”`;
    if (c.map_id) return `map “${maps.find((m) => m.id === c.map_id)?.name || '?'}”`;
    if (c.kind === 'figure') return `3D scene${clean(c.title) ? ` “${clean(c.title)}”` : ''} of ${castLine(readScene(c.scene_data), loreById) || 'nobody yet'}`;
    return `${c.kind} “${clean(c.title) || clean(stripHtml(c.body)).slice(0, 40) || 'untitled'}”`;
  };
  const boardText = (boardKey, name) => {
    const bc = cards.filter((c) => c.board_id === boardKey);
    if (!bc.length) return '';
    const cols = bc.filter((c) => c.kind === 'column');
    const line = (c) => {
      const extra = ['note', 'link', 'image'].includes(c.kind)
        ? [stripHtml(c.body), c.url].filter(Boolean).join(' — ') : '';
      if (c.kind === 'table') return `- table “${clean(c.title) || 'untitled'}”:\n${tableText(c.table_data).split('\n').map((l) => `    ${l}`).join('\n')}`;
      return `- ${cardLabel(c)}${extra ? `: ${extra}` : ''}`;
    };
    const loose = bc.filter((c) => c.kind !== 'column' && c.kind !== 'drawing' && !cols.some((col) => col.id === c.column_id)).map(line);
    const sketches = bc.filter((c) => c.kind === 'drawing').length;
    if (sketches) loose.push(`- ${sketches} hand-drawn mark${sketches === 1 ? '' : 's'} (sketches, arrows or shapes)`);
    const inCols = cols.map((col) => `Column “${clean(col.title) || 'untitled'}”:\n${bc.filter((c) => c.column_id === col.id)
      .sort((a, b) => (a.column_order ?? 0) - (b.column_order ?? 0)).map((c) => `  ${line(c)}`).join('\n') || '  (empty)'}`);
    const arrows = links.filter((l) => l.board_id === boardKey).map((l) => {
      const a = bc.find((c) => c.id === l.from_card_id), b = bc.find((c) => c.id === l.to_card_id);
      return a && b ? `- ${cardLabel(a)} → ${cardLabel(b)}${l.label ? ` (${l.label})` : ''}` : '';
    }).filter(Boolean);
    return [name && `Board: ${name}`, ...loose, ...inCols, arrows.length && `Arrows:\n${arrows.join('\n')}`].filter(Boolean).join('\n');
  };
  for (const b of boards) add('board', b.id, b.name, [b.description, boardText(`board:${b.id}`)].filter(Boolean).join('\n'), { world: where(b.world_id), local: b.world_id === worldId, rank: 1 });
  for (const w of uniWorlds) { const t = boardText(`world:${w.id}`); if (t) add('board', `timeline-${w.id}`, `${w.name} timeline board`, t, { world: w.name, local: w.id === worldId }); }
  { const t = boardText(`universe:${uid}`); if (t) add('board', `timeline-${uid}`, 'Universe timeline board', t, { local: true }); }

  // Maps: places, landforms, portals, kingdoms, names written on them, roads
  // and rivers; floating islands with their height in each era.
  const eraLabel = (id) => (id ? eras.find((e) => e.id === id)?.name || 'an era' : 'the Base map');
  const loreTitle = Object.fromEntries(lore.map((e) => [e.id, e.title]));
  const eraSpan = (p) => [p.founded_era_id && `from ${eraLabel(p.founded_era_id)}`, p.until_era_id && `gone by ${eraLabel(p.until_era_id)}`].filter(Boolean).join(', ');
  // "Volcano "Mount Doom" — dormant in the Base map, erupting in Age of Ash"
  const landformText = (p) => {
    const def = landformById(p.landform);
    if (!def) return '';
    const named = p.label && p.label !== def.name ? ` "${p.label}"` : '';
    let states = '';
    if (def.states) {
      const set = Object.entries(parse(p.landform_states, {}) || {});
      const nameOf = (id) => def.states.find((x) => x.id === id)?.name.toLowerCase() || id;
      states = set.length
        ? set.map(([era, st]) => `${nameOf(st)} in ${eraLabel(era)}`).join(', ')
        : `${nameOf(def.defaultState)}`;
    }
    return [`${def.name}${named}`, states, eraSpan(p), p.lore_entry_id && loreTitle[p.lore_entry_id] && loreTitle[p.lore_entry_id] !== p.label && `card: ${loreTitle[p.lore_entry_id]}`].filter(Boolean).join(' — ');
  };
  const placeText = (p) => [p.label || loreTitle[p.lore_entry_id], eraSpan(p) && `(${eraSpan(p)})`].filter(Boolean).join(' ');
  const floatText = (m) => {
    const set = Object.entries(parse(m.float_levels, {}) || {});
    const lvl = (id) => FLOAT_LEVELS.find((l) => l.id === id) || FLOAT_LEVELS[1];
    const heights = (set.length ? set : [['', 'low_clouds']]).map(([era, id]) => `${lvl(id).name} (${lvl(id).height}) in ${eraLabel(era)}`).join('; ');
    const over = maps.filter((o) => o.world_id === m.world_id && o.id !== m.id && !o.parent_map_id && mapKind(o) !== 'floating_island' && footprintOn(m, o)).map((o) => o.name);
    return [`A floating island, hovering at: ${heights}.`, over.length && `It floats over ${over.join(', ')}.`].filter(Boolean).join(' ');
  };
  // Floorplans: each floor's rooms (floor, size, open air, lore card), its
  // doors and windows, and the objects in it (stairs say where they go).
  const floorplanText = (m) => {
    let plan;
    try { plan = parsePlan(m.canvas_data, m.building_type); } catch { return ''; }
    const parentName = maps.find((o) => o.id === m.parent_map_id)?.name;
    const card = (id) => id && loreTitle[id] && `lore card: ${loreTitle[id]}`;
    const what = ((m.building_type === 'vehicle' && vehicleOf(plan)?.label) || buildingType(m.building_type).label).toLowerCase();
    const lines = [`A floorplan of ${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}${parentName ? `, on the map ${parentName}` : ''}. One square is ${plan.unit} ${plan.unit_label}.`];
    const sorted = [...plan.floors].sort((a, b) => a.level - b.level);
    for (const f of [...plan.floors].sort((a, b) => b.level - a.level)) {
      const area = new Map((f._faces?.rooms || []).map((x) => [x.roomId, x.area]));
      const rooms = f.rooms.map((r) => [r.name || 'unnamed room', r.open && 'open air (fenced)', material(r.floor).label.toLowerCase(),
        `${Math.round((area.get(r.id) || 0) * plan.unit * plan.unit)} sq ${plan.unit_label}`, card(r.lore_id)].filter(Boolean).join(', '));
      const doors = {};
      for (const w of f.walls) for (const o of w.openings || []) { const k = openingKind(o.kind).label.toLowerCase(); doors[k] = (doors[k] || 0) + 1; }
      const i = sorted.indexOf(f);
      const objects = (f.items || []).map((it) => {
        const def = itemDef(it.kind);
        const goes = def.link && it.to ? (it.to === 'both' ? ['up', 'down'] : [it.to]).map((d) => [d, d === 'up' ? sorted[i + 1] : sorted[i - 1]]).filter(([, f]) => f).map(([d, f]) => `going ${d} to ${f.name}`).join(' and ') : '';
        return [itemName({ ...it, label: '' }) + (it.label ? ` "${it.label}"` : ''), goes, card(it.lore_id)].filter(Boolean).join(', ');
      });
      lines.push([
        `${f.name} (${floorLabel(f.level).toLowerCase()}): rooms: ${rooms.join('; ') || 'none'}.`,
        Object.keys(doors).length && `Doors and windows: ${Object.entries(doors).map(([k, n]) => `${n} ${k}${n > 1 ? 's' : ''}`).join(', ')}.`,
        objects.length && `Objects: ${[...new Set(objects)].map((o) => { const n = objects.filter((x) => x === o).length; return n > 1 ? `${o} ×${n}` : o; }).join('; ')}.`,
      ].filter(Boolean).join(' '));
    }
    return lines.join('\n');
  };
  for (const m of maps) {
    const of = (list, f = (x) => x.name || x.title || x.text) => [...new Set(list.filter((x) => x.map_id === m.id).map(f).map(clean).filter(Boolean))];
    const mine = pins.filter((p) => p.map_id === m.id && !isHousePin(p));
    const places = mine.filter((p) => !p.landform && !p.portal_to).map(placeText).map(clean).filter(Boolean);
    const landforms = mine.filter((p) => p.landform).map(landformText).filter(Boolean);
    const portals = mine.filter((p) => p.portal_to).map((p) => `"${p.label || 'a portal'}" leads to the pocket universe ${worldName[p.portal_to] || '(unknown)'}`);
    const kind = mapKind(m);
    add('map', m.id, m.name, [
      kind === 'floating_island' ? floatText(m) : kind === 'floorplan' ? floorplanText(m) : `Kind: ${kind.replace('_', ' ')}`,
      m.scale_type && `Scale: ${m.scale_type}`, recordText(m, ['name', 'scale_type', 'map_kind', 'float_levels']),
      places.length && `Places marked: ${[...new Set(places)].join(', ')}`,
      landforms.length && `Landforms (volcanoes, caves, waterfalls and other features): ${landforms.join('; ')}`,
      portals.length && `Portals: ${portals.join('; ')}`,
      of(territories).length && `Territories / kingdoms: ${of(territories).join(', ')}`,
      of(labels).length && `Names written on the map: ${of(labels).join(', ')}`,
      of(roads.filter((r) => r.style !== 'area' && r.style !== 'wall')).length && `Roads: ${of(roads.filter((r) => r.style !== 'area' && r.style !== 'wall')).join(', ')}`,
      of(roads.filter((r) => r.style === 'wall')).length && `Great walls and fences: ${of(roads.filter((r) => r.style === 'wall'), (r) => (r.name ? `${r.name} (${wallKind(r).label.toLowerCase()})` : '')).join(', ')}`,
      of(roads.filter((r) => r.style === 'area')).length && `Paved squares: ${of(roads.filter((r) => r.style === 'area')).join(', ')}`,
      of(tradeRoutes, (r) => [r.name, r.notes].filter(Boolean).join(' — ')).length && `Trade routes: ${of(tradeRoutes, (r) => [r.name, r.notes].filter(Boolean).join(' — ')).join('; ')}`,
      // rivers belong to their landmass by continent_id; each with the eras it flows in
      (() => {
        const list = [...new Set(rivers.filter((r) => r.continent_id === m.id && !r.hidden && r.name)
          .map((r) => { const span = eraSpan(r); return `${clean(r.name)}${span ? ` (${span})` : ''}`; }))];
        return list.length && `Rivers: ${list.join(', ')}`;
      })(),
    ].filter(Boolean).join('\n'), { world: where(m.world_id), local: m.world_id === worldId, rank: 1 });
  }
  // Pocket universes: their own small worlds, reached through portals.
  for (const w of uniWorlds.filter((x) => x.is_pocket_universe)) {
    const through = pins.filter((p) => p.portal_to === w.id).map((p) => {
      const m = maps.find((x) => x.id === p.map_id);
      return `"${p.label || 'a portal'}" on ${m?.name || 'a map'} (${where(p.world_id)})`;
    });
    add('pocket universe', w.id, w.name, [
      'A pocket universe: a small world of its own that belongs to the whole universe, reached through portals.',
      w.pocket_timeline_world_id ? `Its timeline follows ${worldName[w.pocket_timeline_world_id] || 'a planet'}'s (that planet's calendar and events).` : 'It keeps its own timeline.',
      through.length ? `Portals to it: ${through.join('; ')}` : 'No portal leads to it yet.',
      recordText(w, ['name', 'is_pocket_universe', 'pocket_card_id', 'pocket_timeline_world_id']),
    ].filter(Boolean).join('\n'), { world: w.name, local: w.id === worldId, rank: 2 });
  }
  for (const c of continents) add('continent', c.id, c.name, recordText(c, ['name']), { world: where(c.world_id), local: c.world_id === worldId });

  // Languages (with their words), species, resources, and the rest
  for (const l of languages) {
    const words = lexemes.filter((x) => x.language_id === l.id).map((x) => `${x.word || x.name}${x.definition ? ` = ${x.definition}` : ''}`);
    add('language', l.id, l.name, [recordText(l, ['name']), words.length && `Words (${words.length}):\n${words.join('; ')}`].filter(Boolean).join('\n'), { world: where(l.world_id), local: !l.world_id || l.world_id === worldId, rank: 1 });
  }
  for (const s of systems) add('writing system', s.id, s.name, recordText(s, ['name']), { world: where(s.world_id) });
  for (const t of taxa) add('species group', t.id, t.name, recordText(t, ['name']), { world: where(t.world_id), local: !t.world_id || t.world_id === worldId });
  for (const g of goods) add('resource', g.id, g.name, recordText(g, ['name']), { world: where(g.world_id), local: !g.world_id || g.world_id === worldId });
  const groupName = Object.fromEntries(careerGroups.map((g) => [g.id, g.name]));
  for (const c of careers) {
    if (c.hidden) continue;
    add('career', c.id, c.name, careerPlainText(c, groupName[c.group_id], {
      goods, cards: lore, currencyName: goods.find((g) => g.id === c.wage_currency_id)?.name,
    }), { world: where(c.world_id), local: c.world_id === worldId });
  }
  for (const r of recipes) add('recipe', r.id, r.name, recordText(r, ['name']), { world: where(r.world_id) });
  for (const c of calendars) add('calendar', c.id, c.name, recordText(c, ['name']), { world: where(c.world_id) });
  for (const l of levels) add('planet level', l.id, l.name, recordText(l, ['name']));
  for (const fb of familyBoards) {
    const fc = familyCards.filter((c) => c.board_id === fb.id || c.family_board_id === fb.id).map((c) => [c.name || c.title, stripHtml(c.body)].filter(Boolean).join(': '));
    add('family tree', fb.id, fb.name, fc.join('\n'), { world: where(fb.world_id) });
  }

  const counts = items.reduce((m, it) => ({ ...m, [it.kind]: (m[it.kind] || 0) + (it.foreign ? 0 : 1) }), {});
  counts.otherUniverseLore = items.filter((it) => it.foreign).length;
  return { items, counts, time, loadedAt: Date.now(), universeId: uid };
}

// ── choosing what to send ──

const STOP = new Set('the and for are but not you all any can had her was one our out has him his how its may new now old see two who boy did get let put say she too use what when where which while with this that than then them they there their these those from have into just like more most much over some such very will your about after again also been before being both does done each even ever here many might must only other same should since still through under until upon what whom whose why would could tell know about give show list find does lore story'.split(' '));
const words = (s) => (String(s || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]{2,}/gu) || []).filter((w) => !STOP.has(w));

// Splits long text into parts of about `size` characters, on paragraph breaks.
function split(text, size) {
  if (text.length <= size) return [text];
  const parts = [];
  let cur = '';
  for (const para of text.split(/\n(?=\S)/)) {
    if (cur && cur.length + para.length + 1 > size) { parts.push(cur); cur = ''; }
    if (para.length > size) { for (let i = 0; i < para.length; i += size) parts.push(para.slice(i, i + size)); continue; }
    cur += (cur ? '\n' : '') + para;
  }
  if (cur) parts.push(cur);
  return parts;
}

// A part of a spreadsheet says again which sheet it is from, and what its columns are.
function splitSheet(text, size) {
  let name = '', top = '';
  return split(text, size).map((p) => {
    const lead = name && !p.startsWith('[sheet:') ? `[sheet: ${name}, continued]\n${top}\n` : '', at = p.lastIndexOf('[sheet: ');
    if (at >= 0) { const [a, b] = p.slice(at).split('\n'); name = a.replace(/^\[sheet: |\]$/g, ''); top = (b || '').slice(0, 400); }
    return lead + p;
  });
}

const stem = (w) => (w.length > 4 ? w.replace(/(?:sses|es|s)$/, (x) => (x === 'sses' ? 'ss' : '')) : w);
/** How much of a title was said in a question, 0 to 1 (“the class schedule” for “Class Schedules, year 2”). */
export function saidIn(title, question) {
  const said = new Set((question.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(stem)), t = (title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !['the', 'a', 'an', 'of', 'and', 'for', 'in', 'to'].includes(w)).map(stem);
  return t.length ? t.filter((w) => said.has(w)).length / t.length : 0;
}

// The misleads the writer is planning, for a prompt ('' when there are none).
export function secretsText(kb, room = 6000) {
  const list = kb.items.filter((it) => it.kind === 'mislead'); if (!list.length) return '';
  const each = Math.max(260, Math.floor(room / list.length)); let out = '=== PLANNED MISLEADS (the writer is leading readers to believe these on purpose) ===', n = 0;
  for (const it of list) { const t = `\n- ${it.title}\n${it.text.slice(0, each).replace(/^/gm, '  ')}`; if (n && out.length + t.length > room + 100) break; out += t; n += 1; }
  return n < list.length ? `${out}\n(and ${list.length - n} more: ${list.slice(n).map((it) => it.title).join('; ').slice(0, 300)})` : out;
}

// The library with one document as it stands in its editor just now, saved or not · live: { key, title, text }
export function withLive(kb, live) {
  if (!live) return kb;
  const text = live.text?.trim() ? `Text:\n${live.text.trim()}` : '(no readable text)', there = kb.items.some((it) => it.key === live.key);
  const items = kb.items.map((it) => (it.key !== live.key ? it : { ...it, title: live.title || it.title, text: `${it.text.replace(/(^|\n)(Text:\n[\s\S]*|\(no readable text\))$/, '')}\n${text}`.trim() }));
  if (!there) { const [kind, id] = live.key.split(':'); items.push({ key: live.key, kind, id, title: live.title || 'Untitled', where: '', wid: '', local: true, foreign: false, rank: 2, text }); }
  return { ...kb, items };
}

/**
 * Builds the library text for one question: an index of everything, then the
 * full text of the most relevant items (long documents in parts) up to `budget`
 * characters. `focusKeys` (e.g. ['document:abc']) are always included first, then documents named in the
 * question; when those are long, up to `most` characters are given.
 */
export function buildContext(kb, question, { budget = 300000, most = budget, focusKeys = [] } = {}) {
  const q = words(question);
  const qset = new Set(q);
  const qlow = String(question || '').toLowerCase();
  const PART = 6000;

  // index of everything (titles only), trimmed if huge
  const KIND_ORDER = ['universe', 'planet', 'document', 'series', 'mislead', 'lore', 'event', 'era', 'board', 'map', 'continent', 'language', 'writing system', 'species group', 'resource', 'career', 'recipe', 'calendar', 'family tree', 'planet level'];
  const byKind = {};
  for (const it of kb.items) if (!it.foreign) (byKind[it.kind] ||= []).push(it);
  // (a long list of one kind leaves room for the others)
  const cap = Math.round(budget * 0.2), fit = (list, room, head) => { let out = head, n = 0; for (const t of list) { if (out.length + t.length + 3 > room) break; out += `${n ? ' | ' : ''}${t}`; n += 1; } return n < list.length ? `${out} … and ${list.length - n} more` : out; };
  let index = '';
  for (const k of KIND_ORDER) {
    const left = cap - index.length;
    if (byKind[k] && left > 60) index += `${index ? '\n' : ''}${fit(byKind[k].map((it) => it.title), Math.max(left * 0.6, 60), `${k.toUpperCase()} (${byKind[k].length}): `)}`;
  }
  const foreign = kb.items.filter((it) => it.foreign);
  if (foreign.length) index += `\nLORE IN OTHER UNIVERSES (${foreign.length}): ${foreign.map((it) => `${it.title} [ID:${it.id}]`).join(' | ')}`;
  index = index.slice(0, cap);

  // documents asked about by name, or by most of it, come before anything that only shares some words
  const named = new Map(kb.items.filter((it) => it.kind === 'document').map((it) => [it.key, saidIn(it.title, qlow)]).filter(([, n]) => n >= 0.6));
  const wanted = kb.items.reduce((n, it) => n + (focusKeys.includes(it.key) || named.has(it.key) ? it.text.length + 200 : 0), 0);
  budget = Math.max(budget, Math.min(most, wanted + Math.round(budget * 0.4)));

  // score every part of every item
  const pieces = [];
  for (const it of kb.items) {
    const head = `### ${it.kind.toUpperCase()}: ${it.title}${it.where ? ` (${it.where})` : ''}${it.foreign ? ` [ID:${it.id}] — from another universe, can be pulled` : ''}`;
    const parts = (it.doc === 'sheet' ? splitSheet : split)(it.text || '', PART);
    const titleHit = it.title.length > 2 && qlow.includes(it.title.toLowerCase()) ? 40 : 0;
    const tw = words(it.title);
    const titleWords = tw.filter((w) => qset.has(w)).length * 8;
    parts.forEach((p, i) => {
      const low = p.toLowerCase();
      let hits = 0;
      for (const w of qset) { const n = low.split(w).length - 1; hits += Math.min(n, 6); }
      const score = (focusKeys.includes(it.key) ? 1000 : 0) + (named.get(it.key) || 0) * 60 + titleHit + titleWords + hits * 1.5
        + (it.local ? 3 : 0) + it.rank + (it.foreign ? -4 : 0) + (i === 0 ? 1 : 0);
      pieces.push({ it, i, n: parts.length, text: p, head, score });
    });
  }
  pieces.sort((a, b) => b.score - a.score);

  let used = index.length;
  const chosen = [];
  for (const p of pieces) {
    const block = `${p.head}${p.n > 1 ? ` — part ${p.i + 1} of ${p.n}` : ''}\n${p.text}`;
    if (used + block.length > budget) { if (used > budget * 0.95) break; continue; }
    chosen.push({ ...p, block });
    used += block.length + 2;
  }
  // keep each item's parts together and in order
  chosen.sort((a, b) => (a.it.key === b.it.key ? a.i - b.i : b.score - a.score));
  const shownItems = new Set(chosen.map((c) => c.it.key)).size;
  return {
    text: `=== INDEX OF EVERYTHING IN THE LIBRARY (titles) ===\n${index}\n\n=== FULL TEXT OF THE MOST RELEVANT ITEMS ===\n${chosen.map((c) => c.block).join('\n\n')}`,
    shownItems, shown: new Set(chosen.map((c) => c.it.key)),
    partly: new Set(pieces.filter((p) => !chosen.some((c) => c.it.key === p.it.key && c.i === p.i)).map((p) => p.it.key)),
    totalItems: kb.items.length,
  };
}

/**
 * The things a name given by the AI may stand for, the likeliest first. It sees them headed
 * “LORE: Fenn (Testworld)”, so the kind before the title and the place after it may come along.
 */
export function named(list, name) {
  const low = (v) => clean(v).toLowerCase().replace(/[’‘]/g, "'").replace(/^["“#\s]+|["”\s]+$/g, '');
  const said = low(name), short = said.replace(/^(lore|document|series|mislead|event|board|map|universe|planet|era|language|lore card|card)\s*:\s*/, '');
  const exact = list.filter((it) => low(it.title) === said || low(it.title) === short);
  if (exact.length) return exact;
  const m = short.match(/^(.+?)\s*\(([^()]*)\)$/);
  if (!m) return [];
  const hits = list.filter((it) => low(it.title) === m[1]), there = hits.filter((it) => low(it.where) === m[2]);
  return there.length ? there : hits;
}
