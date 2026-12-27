// One library for planet, solar-system and galaxy templates: built-in presets
// (including real astronomy), templates you saved, and template files shared
// by others. Solar systems and galaxies are stored as GalaxyTemplate records
// and planets as SpaceTemplate. The Space Templates window is the one place
// they are browsed, saved, shared and deleted.

import { base44 } from '@/api/base44Client';
import { builtinTemplates } from '@/lib/builtinSpaceTemplates';
import { PRESET_GROUPS } from '@/lib/universePresets';
import { serializeGalaxyTemplate, serializeSystemTemplate, instantiateGalaxyTemplate, PHYSICS_FIELDS } from '@/lib/galaxyTemplate';
import { keplerPeriodDays, massEarth, luminosity, orbitSpeedForPeriod, semiMajorAxisAU, isStar, checkRealism, STAR_ORBIT_FACTOR } from '@/lib/astro';

export const FILE_FORMAT = 'guardian-of-lore-space-template';
const OLD_FILE_FORMATS = ['guardian-of-tomes-template'];
export const KINDS = ['planet', 'system', 'galaxy'];
export const KIND_LABELS = { planet: 'Planets', system: 'Solar Systems', galaxy: 'Galaxies' };

const parseData = (d) => (typeof d === 'string' ? JSON.parse(d) : d);
const kindOfData = (d) => ((d?.galaxies || []).length ? 'galaxy' : 'system');

// ---------- library ----------

export async function listTemplates() {
  const presets = PRESET_GROUPS.flatMap((group) => group.presets.map((p) => {
    const data = p.build();
    return { id: `preset-${group.key}-${p.id}`, builtin: true, real: !!p.real, kind: kindOfData(data), name: p.name, description: p.description, data };
  }));
  const planets = builtinTemplates().filter((t) => t.kind === 'planet').map((t) => ({ ...t, real: true }));

  const [savedArrangements, savedPlanets] = await Promise.all([
    base44.entities.GalaxyTemplate.list('-created_date', 200),
    base44.entities.SpaceTemplate.list('-created_date', 200),
  ]);
  const mine = [
    ...savedPlanets.map((t) => ({ id: t.id, entity: 'SpaceTemplate', kind: 'planet', name: t.name, description: t.description || '', data: parseData(t.template_data) })),
    ...savedArrangements.map((t) => {
      const data = parseData(t.template_data);
      return { id: t.id, entity: 'GalaxyTemplate', kind: kindOfData(data), name: t.name, description: t.description || '', data };
    }),
  ];
  return [...planets, ...presets, ...mine];
}

async function saveData(kind, { name, description, data, universeId }) {
  if (kind === 'planet') {
    return base44.entities.SpaceTemplate.create({ kind, name, description: description || '', template_data: JSON.stringify(data) });
  }
  return base44.entities.GalaxyTemplate.create({ name, description: description || '', universe_id: universeId || '', template_data: JSON.stringify(data) });
}

export async function deleteTemplate(t) {
  if (t.builtin || !t.entity) return;
  await base44.entities[t.entity].delete(t.id);
}

// ---------- save from a universe ----------

export async function capturePlanet(universeId, worldId) {
  const all = await base44.entities.World.filter({ universe_id: universeId });
  const keep = new Set([worldId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const w of all) if (!keep.has(w.id) && keep.has(w.parent_id)) { keep.add(w.id); grew = true; }
  }
  const FIELDS = [
    'name', 'parent_id', 'planet_type', 'texture_preset', 'planet_color', 'planet_style', 'planet_size', 'has_ring', 'ring_color', 'ring_radius',
    'orbit_radius', 'orbit_speed', 'orbit_offset', 'label_color', 'sidereal_day_hours', 'orbital_period_days',
    'axial_tilt_degrees', 'planet_radius_km', 'retrograde_rotation', ...PHYSICS_FIELDS,
  ];
  const worlds = all.filter((w) => keep.has(w.id)).map((w) => {
    const out = { _orig_id: w.id };
    FIELDS.forEach((k) => { if (w[k] !== undefined) out[k] = w[k]; });
    return out;
  });
  worlds.find((w) => w._orig_id === worldId).parent_id = '';
  return { galaxies: [], systems: [], worlds };
}

export async function saveFromUniverse(kind, universeId, sourceId, { name, description }) {
  const data = kind === 'planet' ? await capturePlanet(universeId, sourceId)
    : kind === 'system' ? await serializeSystemTemplate(universeId, sourceId)
    : await serializeGalaxyTemplate(universeId, sourceId);
  return saveData(kind, { name, description, data, universeId });
}

// ---------- files ----------

const safeFileName = (s) => String(s || 'template').replace(/[/\\:*?"<>|]+/g, '-').trim();

export function downloadTemplate(t) {
  const file = { format: FILE_FORMAT, version: 1, kind: t.kind, name: t.name, description: t.description || '', exported_at: new Date().toISOString(), data: t.data };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeFileName(t.name)}.space-template.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Checks an imported file and saves it to your templates. */
export async function importTemplateFile(file, universeId) {
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch { throw new Error(`${file.name} is not a template file.`); }
  if (!parsed) throw new Error(`${file.name} is empty.`);

  let { kind, data } = parsed;
  if (parsed.format !== FILE_FORMAT && !OLD_FILE_FORMATS.includes(parsed.format)) {
    if (Array.isArray(parsed.worlds) && (Array.isArray(parsed.galaxies) || Array.isArray(parsed.systems))) { data = parsed; kind = kindOfData(parsed); }
    else throw new Error(`${file.name} is not a space template from The Guardian of Lore.`);
  }
  if (!KINDS.includes(kind)) throw new Error(`${file.name} has an unknown template type.`);
  data = { galaxies: data?.galaxies || [], systems: data?.systems || [], worlds: data?.worlds || [] };
  if (kind === 'galaxy' && !data.galaxies.length) throw new Error(`${file.name} has no galaxy in it.`);
  if (kind === 'system' && !data.systems.length) throw new Error(`${file.name} has no solar system in it.`);
  if (kind === 'planet' && !data.worlds.length) throw new Error(`${file.name} has no planet in it.`);
  for (const list of [data.galaxies, data.systems, data.worlds]) {
    for (const item of list) if (!item._orig_id || typeof item.name !== 'string') throw new Error(`${file.name} is damaged (an item is missing its id or name).`);
  }
  const name = parsed.name || file.name.replace(/\..*$/, '');
  await saveData(kind, { name, description: parsed.description, data, universeId });
  return name;
}

// ---------- placing into a universe ----------

export async function placeArrangement(t, universeId, { galaxyId = '', name } = {}) {
  return instantiateGalaxyTemplate({ template_data: t.data }, universeId, { galaxyId, name });
}

/**
 * Places a planet (with its moons) around a star. Its year is recalculated
 * from the star's mass with Kepler's third law, so an Earth placed around a
 * dim red dwarf at 1 AU gets the much longer year it would really have.
 */
export async function placePlanet(t, universeId, { starId, distanceAU, name }) {
  const star = (await base44.entities.World.filter({ id: starId }))[0];
  if (!star) throw new Error('That star no longer exists.');
  const worlds = t.data.worlds;
  const root = worlds.find((w) => !w.parent_id) || worlds[0];
  const a = Number(distanceAU) || semiMajorAxisAU(root) || 1;

  // Same compressed layout the built-in systems use: the innermost reference
  // orbit scales with the star's brightness, distances grow with sqrt(AU).
  const refAU = 0.387 * Math.sqrt(star.planet_type === 'sun' ? luminosity(star) : 1);
  const orbitRadius = Number(((star.planet_size || 2.5) * STAR_ORBIT_FACTOR * Math.sqrt(a / refAU)).toFixed(3));
  const period = keplerPeriodDays(a, massEarth(star), massEarth(root));

  const strip = ({ _orig_id, parent_id, ...rest }) => rest;
  const created = await base44.entities.World.bulkCreate(worlds.map((w) => ({
    ...strip(w),
    universe_id: universeId,
    system_id: star.system_id || '',
    parent_id: '',
    ...(w === root ? {
      parent_id: star.id,
      semi_major_axis_au: a,
      orbital_period_days: Number(period.toFixed(4)),
      orbit_radius: orbitRadius,
      orbit_speed: Number(orbitSpeedForPeriod(period, root.retrograde_orbit).toFixed(6)),
      ...(name ? { name } : {}),
    } : {}),
  })));
  const idMap = Object.fromEntries(worlds.map((w, i) => [w._orig_id, created[i].id]));
  const fixes = worlds.filter((w) => w !== root && idMap[w.parent_id]).map((w) => ({ id: idMap[w._orig_id], parent_id: idMap[w.parent_id] }));
  if (fixes.length) await base44.entities.World.bulkUpdate(fixes);

  // Re-balance display speeds of everything orbiting this star as one group.
  const siblings = await base44.entities.World.filter({ universe_id: universeId, parent_id: star.id });
  await applyRealismFixes(universeId, new Set(siblings.map((w) => w.id)));
  return created;
}

/** Applies the automatic fixes from a realism check (optionally only for some bodies). */
export async function applyRealismFixes(universeId, onlyIds = null) {
  const worlds = await base44.entities.World.filter({ universe_id: universeId });
  const { fixes } = checkRealism(worlds);
  const chosen = onlyIds ? fixes.filter((f) => onlyIds.has(f.id)) : fixes;
  if (chosen.length) await base44.entities.World.bulkUpdate(chosen);
  return chosen.length;
}

export function summarize(t) {
  const d = t.data || {};
  const worlds = d.worlds || [];
  const stars = worlds.filter((w) => isStar(w.planet_type)).length;
  const moons = worlds.filter((w) => w.planet_type === 'moon').length;
  const bodies = worlds.length - stars - moons;
  const parts = [];
  if (d.galaxies?.length) parts.push(`${d.galaxies.length} galax${d.galaxies.length === 1 ? 'y' : 'ies'}`);
  if (d.systems?.length && t.kind !== 'planet') parts.push(`${d.systems.length} system${d.systems.length === 1 ? '' : 's'}`);
  if (stars) parts.push(`${stars} star${stars === 1 ? '' : 's'}`);
  if (bodies) parts.push(`${bodies} planet${bodies === 1 ? '' : 's'} & other bodies`);
  if (moons) parts.push(`${moons} moon${moons === 1 ? '' : 's'}`);
  return parts.join(' · ');
}
