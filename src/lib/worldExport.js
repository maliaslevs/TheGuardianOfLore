// Builds plain-text / PNG exports of a world's content for download.
import { base44 } from '@/api/base44Client';
import { KIND_INFO, mapKind } from '@/lib/mapKinds';
import { categoryLabel } from '@/lib/resourceCategories';

const MAX = 5000;
export const safeName = (s) => (s || 'untitled').replace(/[^\w-]+/g, '_');

const htmlToText = (html) => {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html.replace(/<\/(p|div|h\d|li)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n');
  return (div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};

const parseJson = (raw, fallback) => { try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };

export const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const downloadText = (text, filename) => triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename);

const header = (title, world) => `${title} — ${world.name}\nExported ${new Date().toLocaleString()}\n${'='.repeat(60)}\n\n`;

const formatLoreEntries = (entries) => entries.map(e => {
  const fields = parseJson(e.structured_fields, {});
  const fieldLines = Object.entries(fields || {})
    .filter(([, v]) => v !== '' && v != null && typeof v !== 'object')
    .map(([k, v]) => `${k}: ${v}`).join('\n');
  return [
    `## ${e.title || 'Untitled'}`,
    `Category: ${e.custom_category || e.category || '—'}`,
    fieldLines,
    htmlToText(e.body),
    e.citation ? `Source: ${e.citation}` : '',
  ].filter(Boolean).join('\n\n');
}).join(`\n\n${'-'.repeat(60)}\n\n`);

// Export only the given (already loaded) lore entries to a single text file.
export function exportLoreEntries(world, entries) {
  const sorted = [...entries].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  const name = sorted.length === 1 ? safeName(sorted[0].title) : `${safeName(world.name)}_lore_selection`;
  downloadText(header('Lore Selection', world) + formatLoreEntries(sorted), `${name}.txt`);
}

export async function exportLore(world) {
  const entries = await base44.entities.LoreEntry.filter({ world_id: world.id }, 'title', MAX);
  const text = formatLoreEntries(entries);
  downloadText(header('Lore Library', world) + (text || 'No lore entries.'), `${safeName(world.name)}_lore_library.txt`);
}

export async function exportTimeline(world) {
  const [events, eras] = await Promise.all([
    base44.entities.TimelineEvent.filter({ world_id: world.id }, 'universal_stardate', MAX),
    base44.entities.Era.filter({ universe_id: world.universe_id }, 'order_index', MAX),
  ]);
  const eraName = Object.fromEntries(eras.map(e => [e.id, e.name]));
  const sorted = [...events].sort((a, b) =>
    (a.universal_stardate ?? 0) - (b.universal_stardate ?? 0) || (a.year - b.year) || (a.month - b.month) || (a.day - b.day));
  const text = sorted.map(ev => [
    `## ${ev.title}`,
    `Date: Year ${ev.year ?? 0}, Month ${ev.month ?? 1}, Day ${ev.day ?? 1}` +
      (ev.universal_stardate != null ? ` · Stardate ${ev.universal_stardate}` : '') +
      (eraName[ev.era_id] ? ` · ${eraName[ev.era_id]}` : ''),
    htmlToText(ev.description),
  ].filter(Boolean).join('\n')).join('\n\n');
  downloadText(header('Timeline', world) + (text || 'No timeline events.'), `${safeName(world.name)}_timeline.txt`);
}

export async function exportResources(world) {
  const [goods, recipes] = await Promise.all([
    base44.entities.TradeGood.filter({ world_id: world.id }, 'name', MAX),
    base44.entities.Recipe.filter({ world_id: world.id }, 'name', MAX),
  ]);
  const goodsText = goods.map(g => [
    `${g.icon || ''} ${g.name}${g.subcategory ? ` (${g.subcategory})` : ''}`.trim(),
    `  Category: ${categoryLabel(g)} · Rarity: ${g.rarity || 'common'} · Value: ${g.base_value ?? '—'} per ${g.unit || 'unit'}`,
    parseJson(g.tags, []).length ? `  Tags: ${parseJson(g.tags, []).join(', ')}` : '',
    g.description ? `  ${g.description}` : '',
  ].filter(Boolean).join('\n')).join('\n\n');
  const recipeText = recipes.map(r => {
    const ings = parseJson(r.ingredients, []).map(i => `  - ${i.quantity ? `${i.quantity} ` : ''}${i.name}`).join('\n');
    return [`## ${r.icon || ''} ${r.name} [${r.kind}]`.trim(), r.description, ings && `Ingredients:\n${ings}`,
      r.instructions && `Instructions:\n${r.instructions}`, r.effects && `Effects: ${r.effects}`].filter(Boolean).join('\n');
  }).join('\n\n');
  downloadText(header('Resource Bank', world) + `RESOURCES (${goods.length})\n\n${goodsText || 'None.'}\n\n\nRECIPES & SPELLS (${recipes.length})\n\n${recipeText || 'None.'}`,
    `${safeName(world.name)}_resource_bank.txt`);
}

const RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus'];

export async function exportTaxonomy(world) {
  const [worldTaxa, universeTaxa, species] = await Promise.all([
    base44.entities.Taxon.filter({ world_id: world.id }, 'name', MAX),
    base44.entities.Taxon.filter({ universe_id: world.universe_id }, 'name', MAX),
    base44.entities.LoreEntry.filter({ world_id: world.id, category: 'species' }, 'title', MAX),
  ]);
  const taxa = worldTaxa.length ? worldTaxa : universeTaxa.filter(t => !t.world_id);
  const taxaText = RANKS.map(rank => {
    const list = taxa.filter(t => t.rank === rank);
    if (!list.length) return '';
    return `${rank.toUpperCase()}\n` + list.map(t => `  - ${t.name}${t.description ? `: ${t.description}` : ''}`).join('\n');
  }).filter(Boolean).join('\n\n');
  const speciesText = species.map(s => {
    const fields = parseJson(s.structured_fields, {});
    const cls = Object.entries(fields || {}).filter(([k, v]) => RANKS.includes(k.toLowerCase()) && v).map(([k, v]) => `${k}: ${v}`).join(' · ');
    return `  - ${s.title}${s.species_subtype ? ` (${s.species_subtype})` : ''}${cls ? ` — ${cls}` : ''}`;
  }).join('\n');
  downloadText(header('Creature Taxonomy', world) + `CLASSIFICATIONS\n\n${taxaText || 'None.'}\n\n\nSPECIES (${species.length})\n${speciesText || '  None.'}`,
    `${safeName(world.name)}_taxonomy.txt`);
}

export async function listMaps(world) {
  // Same records the Map Studio shows, so both places always match.
  const maps = await base44.entities.WorldMap.filter({ world_id: world.id }, 'name', MAX);
  return maps.map(m => ({ ...m, _label: `${m.name || 'Map'} (${(KIND_INFO[mapKind(m)]?.label || 'Map').toLowerCase()})` }));
}

// The whole map as a picture: coasts, painted land, rivers, roads, borders, places and names,
// a town as it was painted, or a building with every floor under the one above it.
export async function exportMapPng(map) {
  const { chartOf } = await import('@/lib/room/chart');
  const draw = (floor) => chartOf(map.id, { look: 'colour', size: 2400, floor, fresh: true, keep: false });
  const first = await draw('');
  if (!first) throw new Error('This map could not be found.');
  const sheets = [];
  for (const f of first.floors.length > 1 ? first.floors : [null]) sheets.push(!f || f.id === first.floor?.id ? first.canvas : (await draw(f.id)).canvas);
  let out = sheets[0];
  if (sheets.length > 1) {
    const k = Math.min(1, 15000 / sheets.reduce((n, c) => n + c.height, 0)); // as tall as a browser can draw
    out = document.createElement('canvas');
    out.width = Math.round(Math.max(...sheets.map((c) => c.width)) * k); out.height = Math.round(sheets.reduce((n, c) => n + c.height, 0) * k);
    const ctx = out.getContext('2d'); let y = 0;
    for (const c of sheets) { ctx.drawImage(c, (out.width - c.width * k) / 2, y, c.width * k, c.height * k); y += c.height * k; }
  }
  const blob = await new Promise(res => out.toBlob(res, 'image/png'));
  if (!blob) throw new Error('This map is too big to save as one picture.');
  triggerDownload(blob, `${safeName(map.name)}.png`);
}
