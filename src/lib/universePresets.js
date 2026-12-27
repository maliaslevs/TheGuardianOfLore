// Built-in starting arrangements for the universe view. Each preset uses the
// same shape as a saved galaxy template ({ galaxies, systems, worlds }) so it
// can be placed with instantiateGalaxyTemplate.

import { builtinTemplates } from '@/lib/builtinSpaceTemplates';

let n = 0;
const uid = () => `p${++n}`;

const body = (parent, name, type, radius, o = {}) => ({
  _orig_id: uid(), parent_id: parent?._orig_id || '', name, planet_type: type,
  orbit_radius: radius, orbit_speed: o.speed ?? +(0.6 / Math.sqrt(Math.max(radius, 1))).toFixed(3),
  orbit_offset: o.offset ?? +((n * 2.399) % 6.28).toFixed(2), planet_size: 1, ...o,
});
const star = (name, o = {}) => body(null, name, 'sun', 0, { planet_color: '#FDB813', planet_size: 2.5, speed: 0, ...o });

// A solar system: returns { system, worlds } with system_id wired up.
function system(name, build, o = {}) {
  const sys = { _orig_id: uid(), name, galaxy_id: '', orbit_radius: o.orbit_radius ?? 100, orbit_speed: 0.05, orbit_offset: o.orbit_offset ?? 0, label_color: '#ffffff', description: o.description || '' };
  const worlds = build().map((w) => ({ ...w, system_id: sys._orig_id }));
  return { system: sys, worlds };
}

function galaxy(name, o = {}) {
  return { _orig_id: uid(), name, color: '#7C3AED', gas_color_secondary: '#1E1B4B', gas_size: 40, gas_density: 0.6, gas_turbulence: 0.5, orbit_radius: 300, orbit_speed: 0.01, orbit_offset: 0, label_color: '#ffffff', parent_galaxy_id: '', ...o };
}

// --- Solar system builders ---
const singleStar = () => system('Sol-like System', () => {
  const s = star('Primary Star');
  const home = body(s, 'Homeworld', 'habitable_planet', 10, { planet_color: '#3B82F6', planet_size: 1.2 });
  return [s,
    body(s, 'Ember', 'dead_planet', 6, { planet_color: '#9CA3AF', planet_size: 0.6 }),
    home, body(home, 'Luna', 'moon', 3, { planet_color: '#D1D5DB', planet_size: 0.4 }),
    body(s, 'Rust', 'dead_planet', 14, { planet_color: '#B45309', planet_size: 0.8 }),
    body(s, 'Titan Major', 'gas_giant', 22, { planet_color: '#D97706', planet_size: 2.2 }),
    body(s, 'Halo', 'gas_giant', 30, { planet_color: '#FCD34D', planet_size: 1.8, has_ring: true, ring_color: '#E5D3B3' }),
  ];
});

const binaryStar = () => system('Binary System', () => {
  const a = star('Alpha', { planet_color: '#FDB813' });
  const b = body(a, 'Beta', 'sun', 6, { planet_color: '#F87171', planet_size: 1.6, speed: 0.15 });
  return [a, b,
    body(null, 'Twin-Sun World', 'habitable_planet', 16, { planet_color: '#22C55E', planet_size: 1.1 }),
    body(null, 'Scorched Rock', 'dead_planet', 22, { planet_color: '#78716C', planet_size: 0.7 }),
    body(null, 'Far Giant', 'gas_giant', 32, { planet_color: '#60A5FA', planet_size: 2 }),
  ];
});

const trinaryStar = () => system('Trinary System', () => {
  const a = star('Prime', { planet_color: '#FDE68A', planet_size: 2.8 });
  return [a,
    body(a, 'Second Sun', 'sun', 7, { planet_color: '#FB923C', planet_size: 1.4, speed: 0.12 }),
    body(a, 'Third Sun', 'sun', 34, { planet_color: '#F87171', planet_size: 1.1, speed: 0.04 }),
    body(null, 'Triad', 'habitable_planet', 16, { planet_color: '#14B8A6', planet_size: 1.1 }),
    body(null, 'Shard Belt', 'asteroid', 24, { planet_color: '#A8A29E', planet_size: 0.4 }),
  ];
});

const redDwarf = () => system('Red Dwarf System', () => {
  const s = star('Crimson Dwarf', { planet_color: '#EF4444', planet_size: 1.6 });
  return [s,
    body(s, 'Tidelock', 'habitable_planet', 5, { planet_color: '#A3E635', planet_size: 0.9 }),
    body(s, 'Dusk', 'habitable_planet', 8, { planet_color: '#0EA5E9', planet_size: 1 }),
    body(s, 'Cinder', 'dead_planet', 11, { planet_color: '#57534E', planet_size: 0.7 }),
    body(s, 'Wanderer', 'comet', 18, { planet_color: '#BAE6FD', planet_size: 0.3 }),
  ];
});

const giantMoons = () => system('Gas Giant & Moons', () => {
  const s = star('Amber Star', { planet_color: '#FBBF24' });
  const g = body(s, 'Colossus', 'gas_giant', 16, { planet_color: '#C2410C', planet_size: 3, has_ring: true, ring_color: '#FDE68A', ring_radius: 2.2 });
  return [s, g,
    body(g, 'Verdant Moon', 'habitable_planet', 5, { planet_color: '#16A34A', planet_size: 0.7 }),
    body(g, 'Ice Moon', 'moon', 7, { planet_color: '#E0F2FE', planet_size: 0.5 }),
    body(g, 'Volcanic Moon', 'moon', 9, { planet_color: '#F59E0B', planet_size: 0.5 }),
    body(s, 'Inner Rock', 'dead_planet', 7, { planet_color: '#9CA3AF', planet_size: 0.6 }),
  ];
});

const SYSTEM_BUILDERS = { singleStar, binaryStar, trinaryStar, redDwarf, giantMoons };

// Places a list of system builders inside a galaxy, spread around its center.
function galaxyWith(g, builders, radius = 100) {
  const parts = builders.map((b, i) => {
    const s = b();
    s.system.galaxy_id = g._orig_id;
    s.system.orbit_radius = radius + (i % 2) * 40;
    s.system.orbit_offset = +((i / builders.length) * 6.28).toFixed(2);
    return s;
  });
  return { galaxies: [g], systems: parts.map((p) => p.system), worlds: parts.flatMap((p) => p.worlds) };
}

function merge(...packs) {
  return {
    galaxies: packs.flatMap((p) => p.galaxies || []),
    systems: packs.flatMap((p) => p.systems || []),
    worlds: packs.flatMap((p) => p.worlds || []),
  };
}

const sysOnly = (key) => () => { const s = SYSTEM_BUILDERS[key](); return { galaxies: [], systems: [s.system], worlds: s.worlds }; };

// Body-centered arrangement: one system whose center is a special object.
const centered = (sysName, center, rings) => () => {
  const s = system(sysName, () => {
    const c = body(null, center.name, center.type, 0, { speed: 0, planet_size: center.size, planet_color: center.color });
    return [c, ...rings.map(([name, type, r, o]) => body(c, name, type, r, o))];
  });
  return { galaxies: [], systems: [s.system], worlds: s.worlds };
};

// Real systems from measured astronomical data (see builtinSpaceTemplates.js).
// Standalone systems sit 100 units out like the other presets.
const realPreset = (id) => () => {
  const t = builtinTemplates().find((x) => x.id === id);
  const data = structuredClone(t.data);
  if (t.kind === 'system') data.systems.forEach((sys) => { sys.orbit_radius = 100; sys.orbit_speed = 0.05; });
  if (t.kind === 'galaxy') data.galaxies.forEach((g) => { g.orbit_radius = 300; });
  return data;
};
const realEntry = (id) => {
  const t = builtinTemplates().find((x) => x.id === id);
  return { id: id.replace(/^builtin-/, ''), name: t.name, description: t.description, real: true, build: realPreset(id) };
};

export const PRESET_GROUPS = [
  {
    key: 'real', label: 'Real Astronomy', placeInGalaxy: true,
    presets: ['builtin-system-sol', 'builtin-system-acen', 'builtin-system-trappist1'].map(realEntry),
  },
  {
    key: 'realgalaxies', label: 'Real Galaxies',
    presets: [realEntry('builtin-galaxy-milky-way')],
  },
  {
    key: 'systems', label: 'Solar Systems', placeInGalaxy: true,
    presets: [
      { id: 'single', name: 'Sol-like System', description: 'One star with rocky inner worlds, a habitable planet and moon, and two outer gas giants.', build: sysOnly('singleStar') },
      { id: 'binary', name: 'Binary Stars', description: 'Two stars orbiting each other, with planets circling the pair.', build: sysOnly('binaryStar') },
      { id: 'trinary', name: 'Trinary Stars', description: 'A close pair plus a distant third sun, with a habitable world and an asteroid belt.', build: sysOnly('trinaryStar') },
      { id: 'reddwarf', name: 'Red Dwarf', description: 'A compact system of tightly orbiting worlds around a dim red star.', build: sysOnly('redDwarf') },
      { id: 'giantmoons', name: 'Gas Giant & Moons', description: 'A ringed gas giant with a habitable moon and icy and volcanic companions.', build: sysOnly('giantMoons') },
    ],
  },
  {
    key: 'galaxies', label: 'Galaxies',
    presets: [
      { id: 'spiral', name: 'Spiral Galaxy', description: 'A violet spiral galaxy holding three varied solar systems.',
        build: () => galaxyWith(galaxy('Spiral Galaxy', { color: '#7C3AED', gas_size: 50 }), [singleStar, binaryStar, redDwarf]) },
      { id: 'dwarf', name: 'Dwarf Galaxy', description: 'A small, faint galaxy with a single red dwarf system.',
        build: () => galaxyWith(galaxy('Dwarf Galaxy', { color: '#F472B6', gas_color_secondary: '#4C1D95', gas_size: 22, gas_density: 0.4 }), [redDwarf], 60) },
      { id: 'elliptical', name: 'Elliptical Galaxy', description: 'A dense, golden galaxy of old stars with four systems.',
        build: () => galaxyWith(galaxy('Elliptical Galaxy', { color: '#F59E0B', gas_color_secondary: '#78350F', gas_size: 45, gas_turbulence: 0.2, gas_density: 0.8 }), [singleStar, trinaryStar, giantMoons, redDwarf]) },
      { id: 'pair', name: 'Galaxy & Satellite', description: 'A large galaxy with a smaller satellite galaxy orbiting it.',
        build: () => {
          const main = galaxy('Grand Galaxy', { color: '#3B82F6', gas_color_secondary: '#1E3A8A', gas_size: 50 });
          const sat = galaxy('Satellite Cloud', { color: '#A78BFA', gas_size: 20, orbit_radius: 220, parent_galaxy_id: main._orig_id });
          return merge(galaxyWith(main, [singleStar, giantMoons]), galaxyWith(sat, [redDwarf], 50));
        } },
    ],
  },
  {
    key: 'other', label: 'Other Arrangements', placeInGalaxy: true,
    presets: [
      { id: 'blackhole', name: 'Black Hole Core', description: 'A black hole with stars and debris caught in its orbit.',
        build: centered('Black Hole Core', { name: 'The Maw', type: 'black_hole', size: 2.5, color: '#111827' }, [
          ['Captured Star', 'sun', 10, { planet_color: '#F97316', planet_size: 1.6 }],
          ['Event Debris', 'asteroid', 16, { planet_color: '#6B7280', planet_size: 0.4 }],
          ['Blue Giant', 'sun', 24, { planet_color: '#60A5FA', planet_size: 2 }],
        ]) },
      { id: 'nebula', name: 'Stellar Nursery', description: 'A nebula with newborn stars and a drifting comet.',
        build: centered('Stellar Nursery', { name: 'Veil Nebula', type: 'nebula', size: 3, color: '#EC4899' }, [
          ['Protostar', 'sun', 8, { planet_color: '#FDE68A', planet_size: 1.2 }],
          ['Young Star', 'sun', 14, { planet_color: '#FCA5A5', planet_size: 1.4 }],
          ['Ice Comet', 'comet', 20, { planet_color: '#BAE6FD', planet_size: 0.3 }],
        ]) },
      { id: 'pulsar', name: 'Pulsar System', description: 'A spinning pulsar with scorched worlds around it.',
        build: centered('Pulsar System', { name: 'Beacon', type: 'pulsar', size: 1.5, color: '#67E8F9' }, [
          ['Irradiated World', 'dead_planet', 7, { planet_color: '#A1A1AA', planet_size: 0.8 }],
          ['Glass Planet', 'dead_planet', 12, { planet_color: '#C4B5FD', planet_size: 1 }],
        ]) },
      { id: 'wormhole', name: 'Wormhole Gateway', description: 'A wormhole guarded by a space station and an outpost world.',
        build: centered('Wormhole Gateway', { name: 'The Gate', type: 'wormhole', size: 2, color: '#8B5CF6' }, [
          ['Gate Station', 'space_station', 5, { planet_color: '#E5E7EB', planet_size: 0.5 }],
          ['Outpost World', 'habitable_planet', 12, { planet_color: '#10B981', planet_size: 1 }],
        ]) },
      { id: 'quasar', name: 'Quasar Heart', description: 'A blazing quasar with gas giants in distant orbit.',
        build: centered('Quasar Heart', { name: 'Radiant Core', type: 'quasar', size: 3, color: '#FEF08A' }, [
          ['Outer Giant', 'gas_giant', 18, { planet_color: '#FB7185', planet_size: 2 }],
          ['Far Giant', 'gas_giant', 28, { planet_color: '#38BDF8', planet_size: 1.8, has_ring: true }],
        ]) },
    ],
  },
];

export function presetSummary(data) {
  return { galaxy_count: data.galaxies.length, system_count: data.systems.length, world_count: data.worlds.length };
}