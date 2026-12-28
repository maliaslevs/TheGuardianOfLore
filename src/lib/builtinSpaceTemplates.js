// Built-in space templates based on measured astronomical data (NASA/JPL
// planetary fact sheets and published exoplanet parameters). Physical values
// are real; scene distances and sizes are derived from them in astro.js.

import { layoutBodies } from '@/lib/astro';

const day = (hours) => hours; // readability: sidereal_day_hours values below are hours
const locked = (periodDays) => periodDays * 24; // tidally locked: day = orbit

// ---------- Our Solar System ----------

function solBodies() {
  return [
    { key: 'sun', name: 'Sun', planet_type: 'sun', texture_preset: 'yellow_star', planet_color: '#FDB813',
      planet_radius_km: 695700, mass_solar: 1, luminosity_solar: 1, sidereal_day_hours: day(609.12), axial_tilt_degrees: 7.25,
      description: 'A G-type main-sequence star (G2V), about 4.6 billion years old. It holds 99.86% of the Solar System\'s mass.' },

    { key: 'mercury', parent_key: 'sun', name: 'Mercury', planet_type: 'dead_planet', planet_color: '#9C9C9C',
      semi_major_axis_au: 0.387, orbital_period_days: 87.969, eccentricity: 0.2056, inclination_deg: 7.0,
      planet_radius_km: 2439.7, mass_earth: 0.0553, sidereal_day_hours: day(1407.6), axial_tilt_degrees: 0.034,
      description: 'The smallest planet and closest to the Sun. It rotates exactly three times for every two orbits (a 3:2 spin–orbit resonance).' },
    { key: 'venus', parent_key: 'sun', name: 'Venus', planet_type: 'dead_planet', planet_color: '#E8C27A',
      semi_major_axis_au: 0.723, orbital_period_days: 224.701, eccentricity: 0.0068, inclination_deg: 3.39,
      planet_radius_km: 6051.8, mass_earth: 0.815, sidereal_day_hours: day(5832.5), axial_tilt_degrees: 177.4, retrograde_rotation: true,
      description: 'Earth-sized but with a crushing CO₂ atmosphere and 465 °C surface. It spins backwards, and its day is longer than its year.' },
    { key: 'earth', parent_key: 'sun', name: 'Earth', planet_type: 'habitable_planet', planet_color: '#3B82F6',
      semi_major_axis_au: 1.0, orbital_period_days: 365.256, eccentricity: 0.0167, inclination_deg: 0,
      planet_radius_km: 6371, mass_earth: 1, sidereal_day_hours: day(23.934), axial_tilt_degrees: 23.44,
      description: 'The only known world with life, liquid surface water and plate tectonics. Sits in the middle of the Sun\'s habitable zone.' },
    { key: 'moon', parent_key: 'earth', name: 'Moon', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#B0B0B0',
      semi_major_axis_km: 384400, orbital_period_days: 27.322, eccentricity: 0.0549, inclination_deg: 5.14,
      planet_radius_km: 1737.4, mass_earth: 0.0123, sidereal_day_hours: locked(27.322), axial_tilt_degrees: 6.68,
      description: 'Tidally locked to Earth, so the same face always points at us. Slowly drifting away at 3.8 cm per year.' },
    { key: 'mars', parent_key: 'sun', name: 'Mars', planet_type: 'dead_planet', planet_color: '#C1440E',
      semi_major_axis_au: 1.524, orbital_period_days: 686.98, eccentricity: 0.0934, inclination_deg: 1.85,
      planet_radius_km: 3389.5, mass_earth: 0.107, sidereal_day_hours: day(24.623), axial_tilt_degrees: 25.19,
      description: 'A cold desert world with polar ice caps, Olympus Mons and evidence of ancient rivers.' },
    { key: 'phobos', parent_key: 'mars', name: 'Phobos', planet_type: 'moon', texture_preset: 'dark_stone', planet_color: '#7A6A5E',
      semi_major_axis_km: 9376, orbital_period_days: 0.3189, planet_radius_km: 11.1, mass_earth: 1.8e-9, sidereal_day_hours: locked(0.3189),
      description: 'Orbits faster than Mars spins, so it rises in the west. Tides are pulling it inward; it will break apart in about 50 million years.' },
    { key: 'deimos', parent_key: 'mars', name: 'Deimos', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#9C8B7A',
      semi_major_axis_km: 23463, orbital_period_days: 1.263, planet_radius_km: 6.2, mass_earth: 2.5e-10, sidereal_day_hours: locked(1.263),
      description: 'The smaller, outer moon of Mars; probably a captured asteroid or debris from an ancient impact.' },
    { key: 'ceres', parent_key: 'sun', name: 'Ceres', planet_type: 'dead_planet', planet_color: '#8A8A8A',
      semi_major_axis_au: 2.767, orbital_period_days: 1680, eccentricity: 0.0758, inclination_deg: 10.6,
      planet_radius_km: 469.7, mass_earth: 0.00016, sidereal_day_hours: day(9.07), axial_tilt_degrees: 4,
      description: 'Dwarf planet and the largest object in the asteroid belt, with bright salt deposits in Occator crater.' },
    { key: 'jupiter', parent_key: 'sun', name: 'Jupiter', planet_type: 'gas_giant', planet_color: '#D8B48A',
      semi_major_axis_au: 5.203, orbital_period_days: 4332.59, eccentricity: 0.0489, inclination_deg: 1.3,
      planet_radius_km: 69911, mass_earth: 317.8, sidereal_day_hours: day(9.925), axial_tilt_degrees: 3.13,
      description: 'The largest planet: 2.5 times the mass of all other planets combined. Its Great Red Spot is a storm larger than Earth.' },
    { key: 'io', parent_key: 'jupiter', name: 'Io', planet_type: 'moon', texture_preset: 'red_rock', planet_color: '#E9D96B',
      semi_major_axis_km: 421700, orbital_period_days: 1.769, planet_radius_km: 1821.6, mass_earth: 0.015, sidereal_day_hours: locked(1.769),
      description: 'The most volcanically active body known, heated by tides from Jupiter. In a 1:2:4 resonance with Europa and Ganymede.' },
    { key: 'europa', parent_key: 'jupiter', name: 'Europa', planet_type: 'moon', texture_preset: 'icy_white', planet_color: '#D9CFB8',
      semi_major_axis_km: 671034, orbital_period_days: 3.551, planet_radius_km: 1560.8, mass_earth: 0.008, sidereal_day_hours: locked(3.551),
      description: 'An ice shell over a global salt-water ocean holding more water than all of Earth\'s oceans.' },
    { key: 'ganymede', parent_key: 'jupiter', name: 'Ganymede', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#9E9183',
      semi_major_axis_km: 1070412, orbital_period_days: 7.155, planet_radius_km: 2634.1, mass_earth: 0.025, sidereal_day_hours: locked(7.155),
      description: 'The largest moon in the Solar System, bigger than Mercury, and the only moon with its own magnetic field.' },
    { key: 'callisto', parent_key: 'jupiter', name: 'Callisto', planet_type: 'moon', texture_preset: 'dark_stone', planet_color: '#6E6253',
      semi_major_axis_km: 1882709, orbital_period_days: 16.689, planet_radius_km: 2410.3, mass_earth: 0.018, sidereal_day_hours: locked(16.689),
      description: 'The most heavily cratered surface in the Solar System, almost unchanged for four billion years.' },
    { key: 'saturn', parent_key: 'sun', name: 'Saturn', planet_type: 'gas_giant', planet_color: '#E3CF8C', has_ring: true, ring_color: '#CDBA88', ring_radius: 0.87,
      semi_major_axis_au: 9.537, orbital_period_days: 10759.22, eccentricity: 0.0565, inclination_deg: 2.49,
      planet_radius_km: 58232, mass_earth: 95.2, sidereal_day_hours: day(10.656), axial_tilt_degrees: 26.73,
      description: 'Less dense than water. Its rings are mostly ice, span 280,000 km, yet are typically only about 10 m thick.' },
    { key: 'enceladus', parent_key: 'saturn', name: 'Enceladus', planet_type: 'moon', texture_preset: 'icy_white', planet_color: '#F2F5F7',
      semi_major_axis_km: 238020, orbital_period_days: 1.37, planet_radius_km: 252.1, mass_earth: 1.8e-5, sidereal_day_hours: locked(1.37),
      description: 'Sprays geysers of water from a subsurface ocean out of its south pole, feeding Saturn\'s E ring.' },
    { key: 'rhea', parent_key: 'saturn', name: 'Rhea', planet_type: 'moon', texture_preset: 'icy_white', planet_color: '#CFCBC6',
      semi_major_axis_km: 527108, orbital_period_days: 4.518, planet_radius_km: 763.8, mass_earth: 0.00039, sidereal_day_hours: locked(4.518),
      description: 'Saturn\'s second-largest moon: a cold, airless ball of ice and rock.' },
    { key: 'titan', parent_key: 'saturn', name: 'Titan', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#D9A441',
      semi_major_axis_km: 1221870, orbital_period_days: 15.945, planet_radius_km: 2574.7, mass_earth: 0.0225, sidereal_day_hours: locked(15.945),
      description: 'The only moon with a thick atmosphere, and the only other world with stable surface liquids: lakes of methane and ethane.' },
    { key: 'uranus', parent_key: 'sun', name: 'Uranus', planet_type: 'gas_giant', planet_color: '#9FE3E8', has_ring: true, ring_color: '#7E9AA0', ring_radius: 0.6,
      semi_major_axis_au: 19.19, orbital_period_days: 30688.5, eccentricity: 0.0457, inclination_deg: 0.77,
      planet_radius_km: 25362, mass_earth: 14.5, sidereal_day_hours: day(17.24), axial_tilt_degrees: 97.77, retrograde_rotation: true,
      description: 'An ice giant tipped on its side, so each pole gets 42 years of continuous sunlight followed by 42 years of darkness.' },
    { key: 'miranda', parent_key: 'uranus', name: 'Miranda', planet_type: 'moon', texture_preset: 'icy_white', planet_color: '#B9B6B0',
      semi_major_axis_km: 129390, orbital_period_days: 1.413, planet_radius_km: 235.8, mass_earth: 1.1e-5, sidereal_day_hours: locked(1.413),
      description: 'Has Verona Rupes, the tallest known cliff in the Solar System, about 20 km high.' },
    { key: 'titania', parent_key: 'uranus', name: 'Titania', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#A8A29A',
      semi_major_axis_km: 435910, orbital_period_days: 8.706, planet_radius_km: 788.4, mass_earth: 0.00057, sidereal_day_hours: locked(8.706),
      description: 'The largest moon of Uranus, scarred by enormous canyons.' },
    { key: 'oberon', parent_key: 'uranus', name: 'Oberon', planet_type: 'moon', texture_preset: 'dark_stone', planet_color: '#8F8880',
      semi_major_axis_km: 583520, orbital_period_days: 13.463, planet_radius_km: 761.4, mass_earth: 0.00051, sidereal_day_hours: locked(13.463),
      description: 'The outermost large moon of Uranus, with dark material on its crater floors.' },
    { key: 'neptune', parent_key: 'sun', name: 'Neptune', planet_type: 'gas_giant', planet_color: '#4166F5',
      semi_major_axis_au: 30.07, orbital_period_days: 60182, eccentricity: 0.0113, inclination_deg: 1.77,
      planet_radius_km: 24622, mass_earth: 17.1, sidereal_day_hours: day(16.11), axial_tilt_degrees: 28.32,
      description: 'The windiest planet (up to 2,100 km/h). Its existence was predicted mathematically before it was ever seen.' },
    { key: 'triton', parent_key: 'neptune', name: 'Triton', planet_type: 'moon', texture_preset: 'icy_white', planet_color: '#C9B8B0',
      semi_major_axis_km: 354759, orbital_period_days: 5.877, planet_radius_km: 1353.4, mass_earth: 0.0036, sidereal_day_hours: locked(5.877), retrograde_orbit: true,
      description: 'Orbits backwards, the sign of a captured Kuiper Belt object. It has nitrogen geysers and is slowly spiralling toward Neptune.' },
    { key: 'pluto', parent_key: 'sun', name: 'Pluto', planet_type: 'dead_planet', planet_color: '#D9C2A5',
      semi_major_axis_au: 39.48, orbital_period_days: 90560, eccentricity: 0.2488, inclination_deg: 17.16,
      planet_radius_km: 1188.3, mass_earth: 0.0022, sidereal_day_hours: day(153.29), axial_tilt_degrees: 122.53, retrograde_rotation: true,
      description: 'Dwarf planet in the Kuiper Belt with a heart-shaped nitrogen glacier. In a 2:3 resonance with Neptune, so they never collide.' },
    { key: 'charon', parent_key: 'pluto', name: 'Charon', planet_type: 'moon', texture_preset: 'rocky_gray', planet_color: '#8F8A86',
      semi_major_axis_km: 19591, orbital_period_days: 6.387, planet_radius_km: 606, mass_earth: 0.00027, sidereal_day_hours: locked(6.387),
      description: 'Half Pluto\'s size. The two are mutually tidally locked, always showing each other the same face.' },
    { key: 'halley', parent_key: 'sun', name: "Halley's Comet", planet_type: 'comet', texture_preset: 'dirty_snowball', planet_color: '#CFE3F0',
      semi_major_axis_au: 17.83, orbital_period_days: 27510, eccentricity: 0.967, inclination_deg: 162.3, retrograde_orbit: true,
      planet_radius_km: 5.5, mass_earth: 3.7e-11,
      description: 'Returns every 75–76 years on a highly stretched orbit that runs backwards relative to the planets. Next visit: 2061.' },
  ];
}

// ---------- Alpha Centauri ----------

function alphaCenBodies() {
  return [
    { key: 'acen_a', name: 'Alpha Centauri A', planet_type: 'sun', texture_preset: 'yellow_star', planet_color: '#FFE08A',
      planet_radius_km: 1.2234 * 695700, mass_solar: 1.0788, luminosity_solar: 1.5059, sidereal_day_hours: 22 * 24,
      description: 'A G2V star slightly larger and brighter than the Sun. The nearest Sun-like star, 4.37 light-years away.' },
    { key: 'acen_b', parent_key: 'acen_a', name: 'Alpha Centauri B', planet_type: 'sun', texture_preset: 'yellow_star', planet_color: '#FFB866',
      semi_major_axis_au: 23.3, orbital_period_days: 79.91 * 365.256, eccentricity: 0.5179, inclination_deg: 79.2,
      planet_radius_km: 0.8632 * 695700, mass_solar: 0.9092, luminosity_solar: 0.4981, sidereal_day_hours: 36 * 24,
      description: 'A K1V orange dwarf. A and B orbit each other every 79.9 years, between 11 and 35 AU apart.' },
    { key: 'proxima', parent_key: 'acen_a', name: 'Proxima Centauri', planet_type: 'sun', texture_preset: 'red_giant', planet_color: '#E5533D',
      semi_major_axis_au: 8700, orbital_period_days: 547000 * 365.256, eccentricity: 0.5,
      planet_radius_km: 0.1542 * 695700, mass_solar: 0.1221, luminosity_solar: 0.0017, sidereal_day_hours: 89.8 * 24,
      scene_orbit_override: 40,
      description: 'An M5.5 red dwarf flare star, the closest star to the Sun (4.24 light-years). It circles A and B about 8,700 AU out; the view brings it much closer so it fits on screen.' },
    { key: 'proxima_d', parent_key: 'proxima', name: 'Proxima d', planet_type: 'dead_planet', planet_color: '#A7896B',
      semi_major_axis_au: 0.02885, orbital_period_days: 5.122, planet_radius_km: 0.81 * 6371, mass_earth: 0.26,
      description: 'A small rocky planet about a quarter of Earth\'s mass, too hot for liquid water.' },
    { key: 'proxima_b', parent_key: 'proxima', name: 'Proxima b', planet_type: 'habitable_planet', planet_color: '#7FA36B',
      semi_major_axis_au: 0.04857, orbital_period_days: 11.186, eccentricity: 0.02, planet_radius_km: 1.07 * 6371, mass_earth: 1.07,
      sidereal_day_hours: locked(11.186),
      description: 'An Earth-mass planet in Proxima\'s habitable zone. Likely tidally locked, with a permanent day side and night side, and battered by stellar flares.' },
  ];
}

// ---------- TRAPPIST-1 ----------

function trappistBodies() {
  const planet = (key, name, a, p, rEarth, mEarth, type, color, note) => ({
    key, parent_key: 'trappist1', name, planet_type: type, planet_color: color,
    semi_major_axis_au: a, orbital_period_days: p, planet_radius_km: rEarth * 6371, mass_earth: mEarth,
    sidereal_day_hours: locked(p), description: note,
  });
  return [
    { key: 'trappist1', name: 'TRAPPIST-1', planet_type: 'sun', texture_preset: 'red_giant', planet_color: '#D9442B',
      planet_radius_km: 0.1192 * 695700, mass_solar: 0.0898, luminosity_solar: 0.000553, sidereal_day_hours: 3.3 * 24,
      description: 'An ultra-cool M8 red dwarf barely larger than Jupiter, 40.7 light-years away, with seven Earth-sized planets.' },
    planet('t1b', 'TRAPPIST-1b', 0.01154, 1.5109, 1.116, 1.374, 'dead_planet', '#9B6A4E', 'Too hot to keep water; JWST found little or no atmosphere.'),
    planet('t1c', 'TRAPPIST-1c', 0.0158, 2.4218, 1.097, 1.308, 'dead_planet', '#A0785C', 'A bare or thin-atmosphere rocky world.'),
    planet('t1d', 'TRAPPIST-1d', 0.02227, 4.0491, 0.788, 0.388, 'dead_planet', '#B08D6E', 'At the hot inner edge of the habitable zone.'),
    planet('t1e', 'TRAPPIST-1e', 0.02925, 6.0996, 0.92, 0.692, 'habitable_planet', '#5E9C7A', 'The most promising candidate for liquid water in the system.'),
    planet('t1f', 'TRAPPIST-1f', 0.03849, 9.2067, 1.045, 1.039, 'habitable_planet', '#5A88A6', 'In the habitable zone; possibly an ocean or ice-covered world.'),
    planet('t1g', 'TRAPPIST-1g', 0.04683, 12.3529, 1.129, 1.321, 'habitable_planet', '#6F8FB0', 'At the outer edge of the habitable zone.'),
    planet('t1h', 'TRAPPIST-1h', 0.06189, 18.7671, 0.755, 0.326, 'dead_planet', '#AFC3D1', 'A frozen outer world. All seven planets form a chain of orbital resonances.'),
  ];
}

// ---------- assembling templates ----------

const withoutLayoutKeys = ({ key, parent_key, scene_orbit_override, planet_size_override, ...rest }) => rest;

function systemData(key, name, description, bodies, extra = {}) {
  const laid = layoutBodies(bodies);
  return {
    system: { _orig_id: key, name, description, orbit_radius: 0.001, orbit_speed: 0, label_color: '#ffffff', ...extra },
    worlds: laid.map((b) => ({
      _orig_id: b.key,
      system_id: key,
      parent_id: b.parent_key || '',
      ...withoutLayoutKeys(b),
    })),
  };
}

const SOL = () => systemData('sol', 'Solar System', 'Our home: the Sun, eight planets, dwarf planets, major moons and Halley\'s Comet.', solBodies());
const ACEN = () => systemData('acen', 'Alpha Centauri', 'The nearest star system to the Sun: a Sun-like binary (A and B) with the red dwarf Proxima Centauri and its planets.', alphaCenBodies());
const TRAPPIST = () => systemData('trappist1', 'TRAPPIST-1', 'Seven rocky planets packed inside an orbit smaller than Mercury\'s, three of them in the habitable zone.', trappistBodies());

const systemTemplate = (id, make, name) => {
  const { system, worlds } = make();
  return { id, builtin: true, kind: 'system', name: name || system.name, description: system.description, data: { galaxies: [], systems: [system], worlds } };
};

const planetTemplate = (id, systemMaker, rootKey) => {
  const { worlds } = systemMaker();
  const keep = new Set([rootKey]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const w of worlds) if (!keep.has(w._orig_id) && keep.has(w.parent_id)) { keep.add(w._orig_id); grew = true; }
  }
  const list = worlds.filter((w) => keep.has(w._orig_id)).map((w) => ({ ...w, system_id: '' }));
  const root = list.find((w) => w._orig_id === rootKey);
  root.parent_id = '';
  return { id, builtin: true, kind: 'planet', name: root.name, description: root.description, data: { galaxies: [], systems: [], worlds: list } };
};

function milkyWay() {
  const placed = (maker, radius, offset) => {
    const { system, worlds } = maker();
    return { system: { ...system, galaxy_id: 'milkyway', orbit_radius: radius, orbit_offset: offset, orbit_speed: 0.0000004 }, worlds };
  };
  const parts = [placed(SOL, 120, 0), placed(ACEN, 120, 0.4), placed(TRAPPIST, 120, -0.45)];
  const center = {
    system: { _orig_id: 'galactic_center', galaxy_id: 'milkyway', name: 'Galactic Center', description: 'The core of the Milky Way.', orbit_radius: 0.001, orbit_speed: 0, label_color: '#ffffff' },
    worlds: [{
      _orig_id: 'sgr_a', system_id: 'galactic_center', parent_id: '', name: 'Sagittarius A*', planet_type: 'black_hole', planet_color: '#000000',
      planet_size: 3, orbit_radius: 0, orbit_speed: 0, mass_solar: 4.3e6, planet_radius_km: 12.7e6,
      description: 'The Milky Way\'s supermassive black hole: 4.3 million Suns packed inside a region smaller than Mercury\'s orbit. Imaged by the Event Horizon Telescope in 2022.',
    }],
  };
  const all = [center, ...parts];
  return {
    id: 'builtin-galaxy-milky-way',
    builtin: true,
    kind: 'galaxy',
    name: 'Milky Way',
    description: 'A barred spiral galaxy 100,000 light-years across with 100–400 billion stars. Includes the Galactic Center, the Solar System, Alpha Centauri and TRAPPIST-1. Real distances between stars are far too large to show, so the systems are drawn side by side; the Sun really orbits the center once every ~230 million years.',
    data: {
      galaxies: [{
        _orig_id: 'milkyway', name: 'Milky Way', description: 'Our home galaxy, a barred spiral about 13.6 billion years old.',
        color: '#B9A6F2', gas_color_secondary: '#2A1F5C', gas_size: 70, gas_density: 0.7, gas_turbulence: 0.35,
        orbit_radius: 0.001, orbit_speed: 0, orbit_offset: 0, parent_galaxy_id: '', label_color: '#ffffff',
      }],
      systems: all.map((p) => p.system),
      worlds: all.flatMap((p) => p.worlds),
    },
  };
}

// ---------- The known universe ----------

// The Milky Way in the middle, the galaxies people know best around it, nearer ones closer in.
// Real distances run from 160,000 to billions of light-years, so they are only shown in order.
function knownUniverse() {
  const home = milkyWay().data;
  const galaxy = (key, name, description, orbit_radius, orbit_offset, gas_size, color, gas_color_secondary, o = {}) => ({
    _orig_id: key, name, description, color, gas_color_secondary, gas_size, gas_density: 0.6, gas_turbulence: 0.4,
    orbit_radius, orbit_offset, orbit_speed: 0, parent_galaxy_id: '', label_color: '#ffffff', ...o,
  });
  const core = (galaxyKey, key, name, body) => ({
    system: { _orig_id: `${key}_system`, galaxy_id: galaxyKey, name, description: `The core of ${name.replace(/ Center$/, '')}.`, orbit_radius: 0.001, orbit_speed: 0, label_color: '#ffffff' },
    world: { _orig_id: key, system_id: `${key}_system`, parent_id: '', planet_size: 3, orbit_radius: 0, orbit_speed: 0, ...body },
  });
  const m87 = core('m87', 'm87_star', 'Messier 87 Center', {
    name: 'M87*', planet_type: 'black_hole', planet_color: '#000000', mass_solar: 6.5e9,
    description: 'A black hole of about 6.5 billion Suns, and the first ever to be pictured, by the Event Horizon Telescope. The picture was shown to the world on 10 April 2019.',
  });
  const quasar = core('3c273', '3c273_core', '3C 273 Center', {
    name: '3C 273', planet_type: 'quasar', planet_color: '#FEF3C7',
    description: 'The first quasar to be recognised, in 1963: a feeding black hole that outshines its whole galaxy. It is the brightest quasar in our sky.',
  });
  return {
    id: 'builtin-galaxy-known-universe',
    builtin: true,
    kind: 'galaxy',
    name: 'The Known Universe',
    description: 'The Milky Way with our Solar System and its neighbours, its satellite galaxies, Andromeda and Triangulum, and well-known galaxies further out, up to one of the most distant ever seen. Distances are not to scale: nearer galaxies are drawn closer in.',
    data: {
      galaxies: [
        ...home.galaxies,
        galaxy('lmc', 'Large Magellanic Cloud', 'A small satellite galaxy of the Milky Way, about 160,000 light-years away. From the southern half of Earth it can be seen without a telescope.', 200, 2.4, 16, '#A5B4FC', '#312E81', { parent_galaxy_id: 'milkyway', gas_turbulence: 0.8 }),
        galaxy('smc', 'Small Magellanic Cloud', 'A dwarf galaxy near the Milky Way, about 200,000 light-years away.', 235, 2.85, 11, '#C4B5FD', '#3B0764', { parent_galaxy_id: 'milkyway', gas_turbulence: 0.8 }),
        galaxy('andromeda', 'Andromeda Galaxy', 'Messier 31, the nearest large galaxy: a spiral about 2.5 million light-years away. It is the furthest thing most people can see with the naked eye.', 430, 0.6, 85, '#93C5FD', '#1E3A8A'),
        galaxy('m32', 'Messier 32', 'A small, dense elliptical galaxy beside Andromeda.', 115, 1.2, 8, '#FDE68A', '#78350F', { parent_galaxy_id: 'andromeda', gas_turbulence: 0.2 }),
        galaxy('m110', 'Messier 110', 'A dwarf elliptical galaxy that goes with Andromeda.', 135, 4.1, 10, '#FCD34D', '#713F12', { parent_galaxy_id: 'andromeda', gas_turbulence: 0.2 }),
        galaxy('triangulum', 'Triangulum Galaxy', 'Messier 33, the third-largest galaxy of our Local Group: a spiral about 2.7 million light-years away.', 520, 1.35, 38, '#7DD3FC', '#0C4A6E'),
        galaxy('cena', 'Centaurus A', 'A bright galaxy with a dark band of dust, about 12 million light-years away. Jets of matter shoot out from the black hole in its core.', 620, 2.6, 46, '#FBBF24', '#7C2D12'),
        galaxy('whirlpool', 'Whirlpool Galaxy', 'Messier 51, a spiral seen from above, about 30 million light-years away. In 1845 it was the first galaxy in which spiral arms were seen.', 740, 4.5, 44, '#F0ABFC', '#4A044E'),
        galaxy('sombrero', 'Sombrero Galaxy', 'Messier 104, a galaxy with a bright, bulging middle and a wide brim of dust, about 30 million light-years away.', 790, 5.5, 42, '#FDE68A', '#451A03'),
        galaxy('m87', 'Messier 87', 'A giant elliptical galaxy in the Virgo Cluster, about 54 million light-years away. The black hole in its core was the first to be pictured.', 920, 3.5, 90, '#FDBA74', '#7C2D12', { gas_turbulence: 0.15 }),
        galaxy('3c273', '3C 273 Host Galaxy', 'The galaxy around the quasar 3C 273. Its light has been on its way to us for about 2.4 billion years.', 1150, 1.95, 34, '#FEF08A', '#713F12'),
        galaxy('momz14', 'MoM-z14', 'One of the most distant galaxies known. The James Webb Space Telescope sees it as it was about 280 million years after the Big Bang.', 1400, 5.0, 9, '#F87171', '#450A0A'),
      ],
      systems: [...home.systems, m87.system, quasar.system],
      worlds: [...home.worlds, m87.world, quasar.world],
    },
  };
}

let cache = null;
export function builtinTemplates() {
  if (!cache) {
    cache = [
      systemTemplate('builtin-system-sol', SOL, 'Our Solar System'),
      systemTemplate('builtin-system-acen', ACEN),
      systemTemplate('builtin-system-trappist1', TRAPPIST),
      planetTemplate('builtin-planet-earth', SOL, 'earth'),
      planetTemplate('builtin-planet-mars', SOL, 'mars'),
      planetTemplate('builtin-planet-jupiter', SOL, 'jupiter'),
      planetTemplate('builtin-planet-saturn', SOL, 'saturn'),
      planetTemplate('builtin-planet-proxima-b', ACEN, 'proxima_b'),
      planetTemplate('builtin-planet-trappist1e', TRAPPIST, 't1e'),
      milkyWay(),
      knownUniverse(),
    ];
  }
  return cache;
}
