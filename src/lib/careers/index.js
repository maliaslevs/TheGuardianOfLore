// Careers of a planet's economy (Resource Bank › Careers): Career records sorted
// into CareerGroup records. Every field of both is the user's to change. A
// planet gets the built-in career atlas (src/lib/careers/defaults/) once, the
// first time its Careers tab opens; World.careers_seeded stops it coming back
// after the user deletes what they don't want. "Restore built-in careers"
// adds back only the built-in ones the planet no longer has (matched by name).
import { fetchAll } from '@/lib/fetchAll';
import { base44 } from '@/api/base44Client';
import part1 from './defaults/part1';
import part2 from './defaults/part2';
import part3 from './defaults/part3';
import part4 from './defaults/part4';
import part5 from './defaults/part5';
import part6 from './defaults/part6';
import part7 from './defaults/part7';
import part8 from './defaults/part8';

export const DEFAULT_GROUPS = [part1, part2, part3, part4, part5, part6, part7, part8].flat();
export const DEFAULT_CAREER_COUNT = DEFAULT_GROUPS.reduce((n, g) => n + g.careers.length, 0);

export const KINDS = ['real', 'fictional'];
export const kindLabel = (k) => (k === 'real' ? 'Real' : k === 'fictional' ? 'Fictional' : k || 'Unlabelled');
export const STATUS_OPTIONS = ['Outcast', 'Low', 'Common', 'Respected', 'Elite'];
export const DANGER_OPTIONS = ['Safe', 'Some risk', 'Dangerous', 'Deadly'];
export const PERIOD_OPTIONS = ['per hour', 'per day', 'per week', 'per month', 'per season', 'per year', 'per job'];

// list fields are stored as JSON strings
export const LIST_FIELDS = ['planet_ids', 'duties', 'skills', 'tools', 'tags', 'resource_ids', 'location_ids', 'faction_ids', 'species_ids', 'people_ids'];
export const parseList = (v) => {
  if (Array.isArray(v)) return v;
  try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
};
export const norm = (s) => String(s || '').trim().toLowerCase();

const groupRecord = (g, i, meta) => ({
  ...meta, name: g.name, description: g.description || '', icon: g.icon || '', color: '', sort_order: i, hidden: false, default_key: g.name,
});
const careerRecord = (c, i, groupId, meta) => ({
  ...meta,
  name: c.name,
  group_id: groupId,
  kind: c.kind || '',
  icon: c.icon || '',
  image_url: '',
  description: c.description || '',
  duties: JSON.stringify(c.duties || []),
  skills: JSON.stringify(c.skills || []),
  tools: JSON.stringify(c.tools || []),
  training: c.training || '',
  workplace: c.workplace || '',
  social_status: c.social_status || '',
  danger: c.danger || '',
  ranks: '[]',
  wage_amount: null,
  wage_currency_id: '',
  wage_period: '',
  planet_ids: '[]',
  resource_ids: '[]', location_ids: '[]', faction_ids: '[]', species_ids: '[]', people_ids: '[]',
  tags: '[]',
  custom_fields: '[]',
  notes: '',
  sort_order: i,
  hidden: false,
  default_key: c.name,
});

// Adds the built-in groups and careers the planet lacks. Groups are matched by
// name (a renamed built-in group keeps its default_key); careers by name across
// the whole planet, so one the user moved to another group isn't added twice.
// Returns how many careers were added.
export async function addDefaultCareers(world, { groups, careers }) {
  const meta = { universe_id: world.universe_id || '', world_id: world.id };
  const groupByKey = new Map();
  for (const g of groups) { groupByKey.set(norm(g.default_key || g.name), g); groupByKey.set(norm(g.name), g); }
  const have = new Set(careers.flatMap((c) => [norm(c.name), norm(c.default_key)]).filter(Boolean));
  let nextGroupOrder = groups.reduce((m, g) => Math.max(m, g.sort_order ?? 0), -1) + 1;
  let added = 0;
  for (const [gi, g] of DEFAULT_GROUPS.entries()) {
    const missing = g.careers.filter((c) => !have.has(norm(c.name)));
    if (!missing.length) continue;
    let group = groupByKey.get(norm(g.name));
    if (!group) group = await base44.entities.CareerGroup.create(groupRecord(g, groups.length ? nextGroupOrder++ : gi, meta));
    const inGroup = careers.filter((c) => c.group_id === group.id).length;
    await base44.entities.Career.bulkCreate(missing.map((c, i) => careerRecord(c, inGroup + i, group.id, meta)));
    added += missing.length;
  }
  return added;
}

export { fetchAll };

// A planet's careers and job groups, plus (when the universe is known) the
// careers from other planets of the universe that also apply to it (`shared`)
// and every job group of the universe (`allGroups`, to place shared ones).
export async function loadCareers(worldId, universeId = '') {
  const [groups, careers, uniCareers, allGroups] = await Promise.all([
    fetchAll(base44.entities.CareerGroup, { world_id: worldId }),
    fetchAll(base44.entities.Career, { world_id: worldId }),
    universeId ? fetchAll(base44.entities.Career, { universe_id: universeId }, 'name') : [],
    universeId ? fetchAll(base44.entities.CareerGroup, { universe_id: universeId }, 'sort_order') : [],
  ]);
  const shared = uniCareers.filter((c) => c.world_id !== worldId && parseList(c.planet_ids).includes(worldId));
  return { groups, careers, shared, allGroups: allGroups.length ? allGroups : groups };
}

// Is this career on this planet (from it, or applying to it)?
export const careerOnPlanet = (c, worldId) => c.world_id === worldId || parseList(c.planet_ids).includes(worldId);

// The job group a career should have on another planet: that planet's group of
// the same name, made there when it has none. Returns its id ('' if ungrouped).
export async function groupOnPlanet(groupId, targetWorld, allGroups) {
  const src = allGroups.find((g) => g.id === groupId);
  if (!src) return '';
  if (src.world_id === targetWorld.id) return src.id;
  const same = allGroups.find((g) => g.world_id === targetWorld.id && norm(g.name) === norm(src.name));
  if (same) return same.id;
  const order = allGroups.filter((g) => g.world_id === targetWorld.id).reduce((m, g) => Math.max(m, g.sort_order ?? 0), -1) + 1;
  const made = await base44.entities.CareerGroup.create({
    universe_id: targetWorld.universe_id || '', world_id: targetWorld.id, name: src.name, description: src.description || '',
    icon: src.icon || '', color: src.color || '', sort_order: order, hidden: false, default_key: src.default_key || '',
  });
  allGroups.push(made);
  return made.id;
}

// First visit: seed the atlas once, then remember it was done.
export async function loadOrSeedCareers(world) {
  let data = await loadCareers(world.id, world.universe_id);
  if (!world.careers_seeded) {
    if (!data.careers.length && !data.groups.length) {
      await addDefaultCareers(world, data);
      data = await loadCareers(world.id, world.universe_id);
    }
    await base44.entities.World.update(world.id, { careers_seeded: true });
  }
  return data;
}

const byOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.name).localeCompare(String(b.name));
export const sortGroups = (groups) => [...groups].sort(byOrder);
export const sortCareers = (careers) => [...careers].sort(byOrder);

// every bit of a career's text, for search
export function careerText(c, groupName = '') {
  const extra = parseList(c.custom_fields).map((f) => `${f?.label || ''} ${f?.value || ''}`);
  const ranks = parseList(c.ranks).map((r) => `${r?.title || ''} ${r?.description || ''}`);
  return [c.name, groupName, c.kind, c.description, c.training, c.workplace, c.social_status, c.danger, c.notes,
    ...parseList(c.duties), ...parseList(c.skills), ...parseList(c.tools), ...parseList(c.tags), ...extra, ...ranks].join(' \n').toLowerCase();
}

// a plain-text version of one career (Librarian, copy)
export function careerPlainText(c, groupName, lookups = {}) {
  const names = (ids, list = []) => parseList(ids).map((id) => list.find((x) => x.id === id)?.title || list.find((x) => x.id === id)?.name).filter(Boolean);
  const lines = [
    `${c.name}${groupName ? ` (${groupName})` : ''}${c.kind ? ` — ${kindLabel(c.kind)}` : ''}`,
    c.description,
    parseList(c.duties).length && `Duties: ${parseList(c.duties).join('; ')}`,
    parseList(c.skills).length && `Skills: ${parseList(c.skills).join(', ')}`,
    parseList(c.tools).length && `Tools: ${parseList(c.tools).join(', ')}`,
    c.training && `Training: ${c.training}`,
    c.workplace && `Workplace: ${c.workplace}`,
    c.social_status && `Social standing: ${c.social_status}`,
    c.danger && `Danger: ${c.danger}`,
    c.wage_amount != null && c.wage_amount !== '' && `Pay: ${c.wage_amount} ${lookups.currencyName || 'base value'} ${c.wage_period || ''}`.trim(),
    parseList(c.ranks).length && `Ranks: ${parseList(c.ranks).map((r) => r?.title).filter(Boolean).join(' → ')}`,
    names(c.resource_ids, lookups.goods).length && `Resources: ${names(c.resource_ids, lookups.goods).join(', ')}`,
    names(c.location_ids, lookups.cards).length && `Practised in: ${names(c.location_ids, lookups.cards).join(', ')}`,
    names(c.faction_ids, lookups.cards).length && `Guilds and factions: ${names(c.faction_ids, lookups.cards).join(', ')}`,
    names(c.species_ids, lookups.cards).length && `Species: ${names(c.species_ids, lookups.cards).join(', ')}`,
    names(c.people_ids, lookups.cards).length && `Notable people: ${names(c.people_ids, lookups.cards).join(', ')}`,
    ...parseList(c.custom_fields).filter((f) => f?.label || f?.value).map((f) => `${f.label}: ${f.value}`),
    parseList(c.tags).length && `Tags: ${parseList(c.tags).join(', ')}`,
    c.notes && `Notes: ${c.notes}`,
  ];
  return lines.filter(Boolean).join('\n');
}
