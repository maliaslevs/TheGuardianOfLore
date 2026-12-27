// ============================================================================
// Real-world orbital physics for celestial bodies.
//
// Bodies may carry physical data alongside their scene (display) values:
//   semi_major_axis_au | semi_major_axis_km   orbit size
//   orbital_period_days                       one orbit (a "year")
//   mass_solar (stars) | mass_earth (others)
//   planet_radius_km, luminosity_solar, eccentricity, inclination_deg
//
// From those this module derives periods (Kepler's third law), display
// speeds, Hill spheres, Roche limits and habitable zones, lays out
// templates for the 3D scene, and checks a universe for unrealistic orbits.
// ============================================================================

export const AU_KM = 149597870.7;
export const EARTH_RADIUS_KM = 6371;
export const SUN_RADIUS_KM = 695700;
export const EARTH_MASS_KG = 5.9722e24;
export const SUN_MASS_EARTHS = 332946;
export const G = 6.674e-11;
export const YEAR_DAYS = 365.256;

// Display speed of a body with a one-Earth-year orbit. Every other speed is
// scaled from this by the real ratio of orbital periods.
export const EARTH_ORBIT_SPEED = 0.1;
// Very short orbits (e.g. Phobos, 7.6 hours) would strobe on screen.
export const MAX_ORBIT_SPEED = 6;

const STAR_TYPES = new Set(['sun', 'black_hole', 'pulsar', 'quasar']);
export const isStar = (type) => STAR_TYPES.has(type);

// Typical masses used when a body has no mass recorded.
const DEFAULT_MASS_EARTH = {
  sun: SUN_MASS_EARTHS,
  black_hole: 10 * SUN_MASS_EARTHS,
  pulsar: 1.4 * SUN_MASS_EARTHS,
  quasar: 1e8 * SUN_MASS_EARTHS,
  habitable_planet: 1,
  gas_giant: 100,
  dead_planet: 0.1,
  moon: 0.01,
  asteroid: 1e-5,
  comet: 1e-10,
  space_station: 1e-19,
};

export function massEarth(body) {
  if (!body) return 1;
  if (body.mass_solar) return body.mass_solar * SUN_MASS_EARTHS;
  if (body.mass_earth) return body.mass_earth;
  return DEFAULT_MASS_EARTH[body.planet_type] ?? 1;
}

export function semiMajorAxisAU(body) {
  if (body?.semi_major_axis_au) return body.semi_major_axis_au;
  if (body?.semi_major_axis_km) return body.semi_major_axis_km / AU_KM;
  return null;
}

export function luminosity(star) {
  if (star?.luminosity_solar) return star.luminosity_solar;
  const m = massEarth(star) / SUN_MASS_EARTHS;
  return Math.pow(m, 3.5); // main-sequence mass–luminosity relation
}

/** Kepler's third law: orbital period in days around a parent of the given mass. */
export function keplerPeriodDays(aAU, parentMassEarth, bodyMassEarth = 0) {
  const aM = aAU * AU_KM * 1000;
  const mu = G * (parentMassEarth + bodyMassEarth) * EARTH_MASS_KG;
  return (2 * Math.PI * Math.sqrt((aM ** 3) / mu)) / 86400;
}

/** Inverse of Kepler's third law: orbit size in AU for a given period. */
export function keplerAxisAU(periodDays, parentMassEarth) {
  const t = periodDays * 86400;
  const mu = G * parentMassEarth * EARTH_MASS_KG;
  return Math.cbrt((mu * t * t) / (4 * Math.PI * Math.PI)) / (AU_KM * 1000);
}

/** Display speed for a real orbital period (negative = retrograde orbit). */
export function orbitSpeedForPeriod(periodDays, retrogradeOrbit = false) {
  if (!periodDays || periodDays <= 0) return 0;
  const s = Math.min(MAX_ORBIT_SPEED, EARTH_ORBIT_SPEED * (YEAR_DAYS / periodDays));
  return retrogradeOrbit ? -s : s;
}

/**
 * Display speeds for all bodies orbiting the same parent. If the fastest
 * would strobe, the whole group is slowed by one factor so the period
 * ratios between siblings (e.g. Io–Europa–Ganymede's 1:2:4) stay exact.
 * items: [{ period, retrograde }] → speeds in the same order.
 */
export function groupOrbitSpeeds(items) {
  const raw = items.map(({ period }) => (period > 0 ? EARTH_ORBIT_SPEED * (YEAR_DAYS / period) : 0));
  const fastest = Math.max(0, ...raw);
  const factor = fastest > MAX_ORBIT_SPEED ? MAX_ORBIT_SPEED / fastest : 1;
  return raw.map((v, i) => (items[i].retrograde ? -1 : 1) * v * factor);
}

/**
 * Mass a body actually orbits: its parent plus any companion stars orbiting
 * that parent closer in (Proxima Centauri circles both Alpha Cen A and B).
 */
export function centralMassEarth(parent, siblings, body) {
  const a = semiMajorAxisAU(body);
  let m = massEarth(parent);
  if (!a) return m;
  for (const s of siblings) {
    if (s !== body && isStar(s.planet_type) && (semiMajorAxisAU(s) || Infinity) < a) m += massEarth(s);
  }
  return m;
}

/** Hill sphere radius (AU): how far out a body can hold on to moons. */
export function hillRadiusAU(aAU, bodyMassEarth, parentMassEarth, eccentricity = 0) {
  return aAU * (1 - eccentricity) * Math.cbrt(bodyMassEarth / (3 * parentMassEarth));
}

/** Fluid Roche limit (km): closer than this, tides tear a moon apart. */
export function rocheLimitKm(parentRadiusKm, parentMassEarth, moonRadiusKm, moonMassEarth) {
  const density = (m, r) => m / (r ** 3);
  const ratio = moonRadiusKm && moonMassEarth ? density(parentMassEarth, parentRadiusKm) / density(moonMassEarth, moonRadiusKm) : 1;
  return 2.44 * parentRadiusKm * Math.cbrt(ratio);
}

/** Conservative habitable zone (AU) where liquid water can exist on the surface. */
export function habitableZoneAU(star) {
  const l = Math.sqrt(luminosity(star));
  return { inner: 0.95 * l, outer: 1.67 * l };
}

// ---------------------------------------------------------------------------
// Scene layout. Real distances span a factor of 100+ (Mercury → Pluto) and
// moons sit hundreds of times closer than planets, so the 3D view compresses
// distances while keeping their order; true values stay on the body.
// ---------------------------------------------------------------------------

export function sceneSize(body) {
  const type = body.planet_type;
  const r = body.planet_radius_km;
  if (isStar(type)) {
    if (type !== 'sun') return 2;
    return clamp(2.5 * Math.pow((r || SUN_RADIUS_KM) / SUN_RADIUS_KM, 0.35), 1.1, 4);
  }
  if (type === 'comet') return 0.12;
  if (type === 'space_station') return 0.1;
  if (!r) return body.planet_size || 1;
  return clamp(0.6 * Math.sqrt(r / EARTH_RADIUS_KM), 0.12, 2.6);
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The innermost planet of a star sits this many star-radii out in the scene.
export const STAR_ORBIT_FACTOR = 3.2;

/**
 * Turns bodies with real data into scene values (planet_size, orbit_radius,
 * orbit_speed, orbital_period_days). Bodies reference their parent with
 * `parent_key`; top-level stars have none. Returns new objects.
 */
export function layoutBodies(bodies) {
  const byKey = new Map(bodies.map((b) => [b.key, { ...b }]));
  const out = [...byKey.values()];
  out.forEach((b) => { b.planet_size = b.planet_size_override ?? sceneSize(b); });

  const children = new Map();
  for (const b of out) {
    if (!b.parent_key) continue;
    if (!children.has(b.parent_key)) children.set(b.parent_key, []);
    children.get(b.parent_key).push(b);
  }

  for (const [parentKey, kids] of children) {
    const parent = byKey.get(parentKey);
    const starParent = isStar(parent.planet_type);
    const withA = kids.map((k) => ({ k, a: semiMajorAxisAU(k) || 0 })).sort((x, y) => x.a - y.a);
    const aMin = withA.find((x) => x.a > 0)?.a || 1;
    // Moons of ringed planets start outside the rings (the scene draws rings out to size × (1.4 + ring_radius)).
    const ringOuter = parent.has_ring ? parent.planet_size * (1.4 + (parent.ring_radius ?? 2)) : 0;
    const rIn = starParent ? parent.planet_size * STAR_ORBIT_FACTOR : Math.max(parent.planet_size + 0.5, ringOuter + 0.3);
    const exponent = starParent ? 0.5 : parent.has_ring ? 0.22 : 0.3;

    for (const { k, a } of withA) {
      k.orbit_radius = round(k.scene_orbit_override ?? rIn * Math.pow(Math.max(a, aMin) / aMin, exponent));
      if (!k.orbital_period_days && a > 0) {
        k.orbital_period_days = round(keplerPeriodDays(a, centralMassEarth(parent, kids, k), massEarth(k)), 4);
      }
    }
    const speeds = groupOrbitSpeeds(kids.map((k) => ({ period: k.orbital_period_days, retrograde: k.retrograde_orbit })));
    kids.forEach((k, i) => { k.orbit_speed = round(speeds[i], 6); });
  }

  for (const b of out) {
    if (!b.parent_key) { b.orbit_radius = 0; b.orbit_speed = 0; }
  }
  return out;
}

const round = (v, digits = 3) => (v == null ? v : Number(v.toFixed(digits)));

// ---------------------------------------------------------------------------
// Realism check for a universe's bodies.
// ---------------------------------------------------------------------------

const fmt = (n, d = 2) => Number(n).toLocaleString(undefined, { maximumFractionDigits: d });

/**
 * Returns { issues: [{level, body, message}], fixes: [{id, ...changes}] }.
 * level: 'error' (physically impossible), 'warning' (unstable/unlikely), 'info'.
 */
export function checkRealism(worlds) {
  const byId = new Map(worlds.map((w) => [w.id, w]));
  const issues = [];
  const fixes = new Map();
  const addFix = (id, changes) => fixes.set(id, { ...(fixes.get(id) || { id }), ...changes });
  const note = (level, body, message) => issues.push({ level, body: body.name, bodyId: body.id, message });

  // A body's real parent: explicit parent_id, else the system's primary star.
  const primaryStar = new Map();
  for (const w of worlds) {
    if (w.planet_type === 'sun' && w.system_id && !primaryStar.has(w.system_id)) primaryStar.set(w.system_id, w);
  }
  const parentOf = (w) => byId.get(w.parent_id) || (!isStar(w.planet_type) ? primaryStar.get(w.system_id) : null);

  let missingData = 0;
  const periods = new Map();
  for (const w of worlds) {
    const parent = parentOf(w);
    if (!parent || parent.id === w.id) continue;
    const parentStar = isStar(parent.planet_type);
    const a = semiMajorAxisAU(w);
    const pMass = massEarth(parent);

    // Orbit hierarchy (what may orbit what).
    if (w.planet_type === 'moon' && parentStar) note('warning', w, `is a moon but orbits a star (${parent.name}). A body orbiting a star is a planet or dwarf planet.`);
    if (!isStar(w.planet_type) && w.planet_type !== 'moon' && w.planet_type !== 'space_station' && parent.planet_type === 'moon') {
      note('error', w, `orbits a moon (${parent.name}). Moons are too small to hold planets in orbit.`);
    }
    if (isStar(w.planet_type) && !parentStar) note('error', w, `is a star orbiting ${parent.name}, which is less massive. A star can only orbit a more massive body.`);

    // Kepler's third law.
    let expectedPeriod = null;
    if (a) {
      const siblings = worlds.filter((o) => o !== w && parentOf(o)?.id === parent.id);
      expectedPeriod = keplerPeriodDays(a, centralMassEarth(parent, siblings, w), massEarth(w));
      if (w.orbital_period_days && Math.abs(w.orbital_period_days / expectedPeriod - 1) > 0.1) {
        note('warning', w, `has a ${fmt(w.orbital_period_days)}-day orbit, but at ${fmt(a, 4)} AU around ${parent.name} Kepler's third law gives ${fmt(expectedPeriod)} days.`);
        addFix(w.id, { orbital_period_days: round(expectedPeriod, 4) });
      }
    }
    const period = fixes.get(w.id)?.orbital_period_days ?? w.orbital_period_days ?? expectedPeriod;
    if (period) {
      periods.set(w.id, period);
    } else if (w.orbit_radius > 0) {
      // No physical data: treat the drawn distance as real and apply Kepler.
      // Scale reference: Earth sits 8 units from the Sun, the Moon 1.2 units from Earth.
      missingData++;
      periods.set(w.id, parentStar
        ? keplerPeriodDays(Math.pow(w.orbit_radius / 8, 2), pMass)
        : 27.32 * Math.pow(w.orbit_radius / 1.2, 1.5) / Math.sqrt(pMass));
    }

    // Moons: must sit inside the planet's Hill sphere and outside its Roche limit.
    if (!parentStar && a) {
      const grand = parentOf(parent);
      const pa = semiMajorAxisAU(parent);
      if (grand && pa) {
        const hill = hillRadiusAU(pa, pMass, massEarth(grand), parent.eccentricity || 0);
        if (a > hill) note('error', w, `orbits ${fmt(a * AU_KM, 0)} km from ${parent.name}, outside its Hill sphere (${fmt(hill * AU_KM, 0)} km). ${grand.name}'s gravity would pull it away.`);
        else if (a > hill * 0.5) note('warning', w, `is past half of ${parent.name}'s Hill sphere; orbits that wide are usually unstable over long periods.`);
      }
      if (parent.planet_radius_km) {
        const roche = rocheLimitKm(parent.planet_radius_km, pMass, w.planet_radius_km, w.mass_earth);
        if (a * AU_KM < roche) note('warning', w, `is inside ${parent.name}'s Roche limit (${fmt(roche, 0)} km). Only its rock strength holds it together; a loose or icy moon here would be torn into a ring, and tides will eventually do so anyway.`);
      }
    }

    // Habitable zone.
    if (parentStar && a && w.planet_type === 'habitable_planet' && parent.planet_type === 'sun') {
      const hz = habitableZoneAU(parent);
      if (a < hz.inner) note('info', w, `is at ${fmt(a, 3)} AU, inside ${parent.name}'s habitable zone (${fmt(hz.inner, 3)}–${fmt(hz.outer, 3)} AU). It would likely be too hot for liquid water.`);
      else if (a > hz.outer) note('info', w, `is at ${fmt(a, 3)} AU, beyond ${parent.name}'s habitable zone (${fmt(hz.inner, 3)}–${fmt(hz.outer, 3)} AU). It would likely be too cold for surface water unless a thick greenhouse atmosphere warms it.`);
    }
  }

  // Display speeds, set per group of bodies sharing a parent.
  const groups = new Map();
  for (const w of worlds) {
    if (!periods.has(w.id)) continue;
    const pid = parentOf(w).id;
    if (!groups.has(pid)) groups.set(pid, []);
    groups.get(pid).push(w);
  }
  for (const list of groups.values()) {
    const speeds = groupOrbitSpeeds(list.map((w) => ({ period: periods.get(w.id), retrograde: w.retrograde_orbit || (w.orbit_speed || 0) < 0 })));
    list.forEach((w, i) => {
      const cur = w.orbit_speed || 0;
      if (Math.abs(cur - speeds[i]) > Math.max(1e-6, Math.abs(speeds[i]) * 0.05)) addFix(w.id, { orbit_speed: round(speeds[i], 6) });
    });
  }

  // Orbital spacing between neighbouring planets (mutual Hill radii).
  const siblings = new Map();
  for (const w of worlds) {
    const p = parentOf(w);
    if (!p || !isStar(p.planet_type) || isStar(w.planet_type) || !semiMajorAxisAU(w)) continue;
    if (!['habitable_planet', 'gas_giant', 'dead_planet'].includes(w.planet_type)) continue;
    if (!siblings.has(p.id)) siblings.set(p.id, []);
    siblings.get(p.id).push(w);
  }
  for (const [pid, list] of siblings) {
    const star = byId.get(pid);
    list.sort((x, y) => semiMajorAxisAU(x) - semiMajorAxisAU(y));
    for (let i = 1; i < list.length; i++) {
      const [b1, b2] = [list[i - 1], list[i]];
      const [a1, a2] = [semiMajorAxisAU(b1), semiMajorAxisAU(b2)];
      const mutualHill = ((a1 + a2) / 2) * Math.cbrt((massEarth(b1) + massEarth(b2)) / (3 * massEarth(star)));
      const spacing = (a2 - a1) / mutualHill;
      // 2√3 ≈ 3.46 is Gladman's limit below which two planets' orbits cannot stay apart.
      if (spacing < 3.46) note('error', b2, `is only ${fmt(spacing, 1)} mutual Hill radii from ${b1.name}. Their orbits would cross or collide.`);
      else if (spacing < 5 && list.length > 2) note('warning', b2, `is ${fmt(spacing, 1)} mutual Hill radii from ${b1.name}; planets packed this tightly usually go unstable unless locked in an orbital resonance.`);
    }
  }

  if (missingData) {
    issues.push({ level: 'info', body: `${missingData} bodies`, message: 'have no real orbital data. Their speeds are judged from their on-screen distance using Kepler\'s third law.' });
  }

  return { issues, fixes: [...fixes.values()] };
}
