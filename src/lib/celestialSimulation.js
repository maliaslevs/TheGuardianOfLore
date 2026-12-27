// ============================================================================
// Deterministic Celestial Simulation
//
// Given a Universal Stardate and the orbital parameters of every celestial
// body, this module computes the exact position of every body at that moment.
//
// This is the authoritative "where is everything at Stardate X" function.
// It does NOT require the 3D scene to be running — positions are derived
// purely from stored orbital parameters, making it usable anywhere in the app.
// ============================================================================

import { GOLDEN_ANGLE } from '@/lib/universalStardate';

/**
 * Compute the complete celestial state at a given Universal Stardate.
 *
 * @param {number} stardate
 * @param {Array} worlds       - World entities
 * @param {Array} solarSystems - SolarSystem entities
 * @param {Array} galaxies     - Galaxy entities
 * @returns {object} { stardate, bodies: {}, systems: {}, galaxies: {} }
 */
export function computeCelestialState(stardate, worlds = [], solarSystems = [], galaxies = []) {
  const state = {
    stardate,
    bodies: {},
    systems: {},
    galaxies: {},
  };

  // --- Galaxy positions (hierarchical, parent-first) ---
  const galaxyMap = new Map();
  galaxies.forEach((g) => galaxyMap.set(g.id, g));

  const galaxyDepth = (g, seen = new Set()) => {
    if (!g.parent_galaxy_id || !galaxyMap.has(g.parent_galaxy_id) || seen.has(g.id)) return 0;
    seen.add(g.id);
    return 1 + galaxyDepth(galaxyMap.get(g.parent_galaxy_id), seen);
  };

  const sortedGalaxies = [...galaxies].sort((a, b) => galaxyDepth(a) - galaxyDepth(b));
  const galaxyPositions = new Map();

  sortedGalaxies.forEach((g, gIdx) => {
    const orbitRadius = g.orbit_radius || 300;
    const orbitOffset = g.orbit_offset ?? (gIdx * GOLDEN_ANGLE);
    const speed = g.orbit_speed ?? 0.01;
    const angle = stardate * speed + orbitOffset;

    let px = 0, pz = 0;
    if (g.parent_galaxy_id && galaxyPositions.has(g.parent_galaxy_id)) {
      const pp = galaxyPositions.get(g.parent_galaxy_id);
      px = pp[0]; pz = pp[2];
    }

    const pos = [px + Math.cos(angle) * orbitRadius, 0, pz + Math.sin(angle) * orbitRadius];
    galaxyPositions.set(g.id, pos);
    state.galaxies[g.id] = { name: g.name, position: pos, orbitRadius, orbitSpeed: speed, orbitOffset };
  });

  // --- Solar system positions ---
  const systemPositions = new Map();
  const systemsByGalaxy = {};
  solarSystems.forEach((s) => {
    const galId = s.galaxy_id || '__no_galaxy__';
    if (!systemsByGalaxy[galId]) systemsByGalaxy[galId] = [];
    systemsByGalaxy[galId].push(s);
  });

  let orbitingSysIdx = 0;
  Object.keys(systemsByGalaxy).forEach((galId) => {
    const systems = systemsByGalaxy[galId];
    const parentPos = galId === '__no_galaxy__' ? [0, 0, 0] : (galaxyPositions.get(galId) || [0, 0, 0]);

    systems.forEach((sys) => {
      const baseRadius = sys.orbit_radius || (60 + orbitingSysIdx * 30);
      const sysOrbitOffset = sys.orbit_offset ?? (orbitingSysIdx * GOLDEN_ANGLE);
      const speed = sys.orbit_speed ?? 0.05;
      const angle = stardate * speed + sysOrbitOffset;

      let px = parentPos[0], pz = parentPos[2];
      if (sys.parent_body_id && state.bodies[sys.parent_body_id]) {
        const bp = state.bodies[sys.parent_body_id].position;
        px = bp[0]; pz = bp[2];
      }

      const pos = [px + Math.cos(angle) * baseRadius, 0, pz + Math.sin(angle) * baseRadius];
      systemPositions.set(sys.id, pos);
      state.systems[sys.id] = { name: sys.name, position: pos, orbitRadius: baseRadius, orbitSpeed: speed, orbitOffset: sysOrbitOffset };
      orbitingSysIdx++;
    });
  });

  // --- Celestial body positions (per system, hierarchical) ---
  const worldsBySystem = {};
  worlds.forEach((w) => {
    const sid = w.system_id || '__unassigned__';
    if (!worldsBySystem[sid]) worldsBySystem[sid] = [];
    worldsBySystem[sid].push(w);
  });

  Object.keys(worldsBySystem).forEach((sid) => {
    const sysPos = systemPositions.get(sid) || [0, 0, 0];
    const sysWorlds = worldsBySystem[sid];

    const suns = sysWorlds.filter((w) => w.planet_type === 'sun');
    const others = sysWorlds.filter((w) => w.planet_type !== 'sun').sort((a, b) => (a.orbit_radius || 0) - (b.orbit_radius || 0));
    const allBodies = [...suns, ...others];

    const bodyPositions = new Map();

    allBodies.forEach((w, i) => {
      const speed = w.orbit_speed ?? (w.planet_type === 'sun' ? 0.15 : 0.2);
      const offset = w.orbit_offset || (i * 1.5);
      const orbitRadius = w.orbit_radius || (6 + i * 4);
      const angle = stardate * speed + offset;

      let px, pz;
      if (w.parent_id && bodyPositions.has(w.parent_id)) {
        const pp = bodyPositions.get(w.parent_id);
        px = pp[0]; pz = pp[2];
      } else {
        px = sysPos[0]; pz = sysPos[2];
      }

      const pos = [px + Math.cos(angle) * orbitRadius, 0, pz + Math.sin(angle) * orbitRadius];
      bodyPositions.set(w.id, pos);
      state.bodies[w.id] = {
        name: w.name,
        type: w.planet_type,
        position: pos,
        rotation: (stardate * 0.005) % (Math.PI * 2),
        parentId: w.parent_id || null,
        systemId: w.system_id || null,
        orbitRadius,
        orbitSpeed: speed,
        orbitOffset: offset,
      };
    });
  });

  return state;
}