import { base44 } from '@/api/base44Client';

// Real orbital data used by the physics engine (src/lib/astro.js).
export const PHYSICS_FIELDS = [
  'semi_major_axis_au', 'semi_major_axis_km', 'eccentricity', 'inclination_deg',
  'mass_earth', 'mass_solar', 'luminosity_solar', 'retrograde_orbit',
];
const physicsOf = (w) => Object.fromEntries(PHYSICS_FIELDS.filter((k) => w[k] != null).map((k) => [k, w[k]]));

// Only the physical arrangement is kept — no descriptions, images, lore, levels or history.
const ARRANGEMENT_FIELDS = [
  'name', 'galaxy_id', 'parent_galaxy_id', 'system_id', 'parent_id', 'parent_body_id',
  'planet_type', 'texture_preset', 'planet_color', 'planet_style', 'planet_size', 'has_ring', 'ring_color', 'ring_radius',
  'orbit_radius', 'orbit_speed', 'orbit_offset', 'label_color', 'color', 'gas_color_secondary',
  'gas_size', 'gas_density', 'gas_turbulence', 'position_x', 'position_y', 'position_z',
  'sidereal_day_hours', 'orbital_period_days', 'axial_tilt_degrees', 'planet_radius_km', 'peak_height_km', 'retrograde_rotation',
  ...PHYSICS_FIELDS,
];
const strip = (e) => {
  const out = { _orig_id: e.id };
  ARRANGEMENT_FIELDS.forEach((k) => { if (e[k] !== undefined) out[k] = e[k]; });
  return out;
};

/** Collects one solar system and every body in it (moons included) into a template. */
export async function serializeSystemTemplate(universeId, systemId) {
  const system = (await base44.entities.SolarSystem.filter({ id: systemId }))[0];
  if (!system) throw new Error('Solar system not found');
  const worlds = await base44.entities.World.filter({ universe_id: universeId, system_id: systemId });
  return {
    summary: { galaxy_count: 0, system_count: 1, world_count: worlds.length },
    galaxies: [],
    systems: [{ ...strip(system), galaxy_id: '', parent_body_id: '' }],
    worlds: worlds.map(strip),
  };
}

/**
 * Collects a galaxy and its entire nested structure (child galaxies,
 * solar systems, and worlds) into a serializable template.
 */
export async function serializeGalaxyTemplate(universeId, galaxyId) {
  const allGalaxies = await base44.entities.Galaxy.filter({ universe_id: universeId });
  const root = allGalaxies.find((g) => g.id === galaxyId);
  if (!root) throw new Error('Galaxy not found');

  // Recursively collect all descendant galaxies
  const galaxyIds = new Set();
  const collectGalaxy = (gid) => {
    if (galaxyIds.has(gid)) return;
    galaxyIds.add(gid);
    allGalaxies.filter((g) => g.parent_galaxy_id === gid).forEach((g) => collectGalaxy(g.id));
  };
  collectGalaxy(galaxyId);

  const galaxies = allGalaxies.filter((g) => galaxyIds.has(g.id));

  // Collect solar systems belonging to these galaxies
  const allSystems = await base44.entities.SolarSystem.filter({ universe_id: universeId });
  const systems = allSystems.filter((s) => s.galaxy_id && galaxyIds.has(s.galaxy_id));
  const systemIds = new Set(systems.map((s) => s.id));

  // Collect worlds: those in these systems, plus worlds orbiting other collected worlds
  const allWorlds = await base44.entities.World.filter({ universe_id: universeId });
  const worldIds = new Set();
  let added = true;
  while (added) {
    added = false;
    for (const w of allWorlds) {
      if (worldIds.has(w.id)) continue;
      if (w.system_id && systemIds.has(w.system_id)) {
        worldIds.add(w.id);
        added = true;
      } else if (w.parent_id && worldIds.has(w.parent_id)) {
        worldIds.add(w.id);
        added = true;
      }
    }
  }
  // Also include worlds referenced as parent_body_id by collected systems
  for (const s of systems) {
    if (s.parent_body_id && !worldIds.has(s.parent_body_id)) {
      const referenced = allWorlds.find((w) => w.id === s.parent_body_id);
      if (referenced) {
        worldIds.add(referenced.id);
      }
    }
  }

  const worlds = allWorlds.filter((w) => worldIds.has(w.id));

  return {
    root_galaxy_id: galaxyId,
    summary: {
      galaxy_count: galaxies.length,
      system_count: systems.length,
      world_count: worlds.length,
    },
    galaxies: galaxies.map(strip),
    systems: systems.map(strip),
    worlds: worlds.map(strip),
  };
}

/**
 * Instantiates a galaxy template into a target universe, creating all
 * galaxies, solar systems, and worlds with fully remapped IDs.
 * Returns the root galaxy.
 */
export async function instantiateGalaxyTemplate(template, targetUniverseId, overrides = {}) {
  const data = typeof template.template_data === 'string'
    ? JSON.parse(template.template_data)
    : template.template_data;

  const { galaxies = [], systems = [], worlds = [] } = data;
  if (galaxies.length === 0 && systems.length === 0) throw new Error('Invalid template: nothing to place');

  const galaxyIdMap = {};
  const systemIdMap = {};
  const worldIdMap = {};

  // 1. Create galaxies (parent_galaxy_id fixed after)
  const newGalaxies = galaxies.length === 0 ? [] : await base44.entities.Galaxy.bulkCreate(
    galaxies.map((g, i) => ({
      universe_id: targetUniverseId,
      name: i === 0 ? (overrides.name || g.name) : g.name,
      description: g.description || '',
      color: g.color || '#7C3AED',
      gas_color_secondary: g.gas_color_secondary || '#1E1B4B',
      gas_size: g.gas_size ?? 40,
      gas_density: g.gas_density ?? 0.6,
      gas_turbulence: g.gas_turbulence ?? 0.5,
      orbit_radius: g.orbit_radius ?? 300,
      orbit_speed: g.orbit_speed ?? 0.01,
      orbit_offset: g.orbit_offset ?? 0,
      parent_galaxy_id: '',
      label_color: g.label_color || '#ffffff',
    }))
  );
  galaxies.forEach((g, i) => { galaxyIdMap[g._orig_id] = newGalaxies[i].id; });

  const galaxyFixes = [];
  for (const g of galaxies) {
    if (g.parent_galaxy_id && galaxyIdMap[g.parent_galaxy_id]) {
      galaxyFixes.push({ id: galaxyIdMap[g._orig_id], parent_galaxy_id: galaxyIdMap[g.parent_galaxy_id] });
    }
  }
  if (galaxyFixes.length > 0) await base44.entities.Galaxy.bulkUpdate(galaxyFixes);

  // 2. Create solar systems (parent_body_id fixed after worlds)
  const newSystems = systems.length > 0
    ? await base44.entities.SolarSystem.bulkCreate(
        systems.map((s, i) => ({
          universe_id: targetUniverseId,
          galaxy_id: s.galaxy_id && galaxyIdMap[s.galaxy_id] ? galaxyIdMap[s.galaxy_id] : (overrides.galaxyId || ''),
          parent_body_id: '',
          // A solar-system template takes the chosen name on its (only) system.
          name: galaxies.length === 0 && i === 0 && overrides.name ? overrides.name : s.name,
          description: s.description || '',
          position_x: s.position_x ?? 0,
          position_y: s.position_y ?? 0,
          position_z: s.position_z ?? 0,
          orbit_radius: s.orbit_radius ?? 100,
          orbit_speed: s.orbit_speed ?? 0.05,
          orbit_offset: s.orbit_offset ?? 0,
          label_color: s.label_color || '#ffffff',
        }))
      )
    : [];
  systems.forEach((s, i) => { systemIdMap[s._orig_id] = newSystems[i].id; });

  // 3. Create worlds (parent_id fixed after)
  const newWorlds = worlds.length > 0
    ? await base44.entities.World.bulkCreate(
        worlds.map((w) => ({
          universe_id: targetUniverseId,
          system_id: w.system_id && systemIdMap[w.system_id] ? systemIdMap[w.system_id] : '',
          parent_id: '',
          name: w.name,
          planet_type: w.planet_type || 'habitable_planet',
          texture_preset: w.texture_preset || '',
          planet_color: w.planet_color ?? '#7C3AED',
          planet_style: w.planet_style || null,
          planet_size: w.planet_size ?? 1.0,
          has_ring: w.has_ring ?? false,
          ring_color: w.ring_color || '#C4B5A0',
          ring_radius: w.ring_radius ?? 2.0,
          orbit_radius: w.orbit_radius ?? 5,
          orbit_speed: w.orbit_speed ?? 0.3,
          orbit_offset: w.orbit_offset ?? 0,
          label_color: w.label_color || '#ffffff',
          sidereal_day_hours: w.sidereal_day_hours ?? null,
          orbital_period_days: w.orbital_period_days ?? null,
          axial_tilt_degrees: w.axial_tilt_degrees ?? 0,
          planet_radius_km: w.planet_radius_km ?? null,
          peak_height_km: w.peak_height_km ?? null,
          retrograde_rotation: w.retrograde_rotation ?? false,
          theme: w.theme || 'inherit',
          accent_color: w.accent_color || '',
          enable_map: w.enable_map ?? true,
          enable_lore: w.enable_lore ?? true,
          enable_timeline: w.enable_timeline ?? true,
          enable_taxonomy: w.enable_taxonomy ?? true,
          enable_economy: w.enable_economy ?? true,
          enable_trade: w.enable_trade ?? true,
          ...physicsOf(w),
          // Built-in real-astronomy presets carry a short factual description.
          ...(w.description ? { description: w.description } : {}),
        }))
      )
    : [];
  worlds.forEach((w, i) => { worldIdMap[w._orig_id] = newWorlds[i].id; });

  // Fix world parent_id references
  const worldParentFixes = [];
  for (const w of worlds) {
    if (w.parent_id && worldIdMap[w.parent_id]) {
      worldParentFixes.push({ id: worldIdMap[w._orig_id], parent_id: worldIdMap[w.parent_id] });
    }
  }
  if (worldParentFixes.length > 0) await base44.entities.World.bulkUpdate(worldParentFixes);

  // Fix solar system parent_body_id references
  const systemParentFixes = [];
  for (const s of systems) {
    if (s.parent_body_id && worldIdMap[s.parent_body_id]) {
      systemParentFixes.push({ id: systemIdMap[s._orig_id], parent_body_id: worldIdMap[s.parent_body_id] });
    }
  }
  if (systemParentFixes.length > 0) await base44.entities.SolarSystem.bulkUpdate(systemParentFixes);

  return newGalaxies[0] || newSystems[0];
}