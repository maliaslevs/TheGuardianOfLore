const PREFIXES = [
  'Aether', 'Nyx', 'Vortex', 'Helios', 'Selene', 'Zephyr', 'Astra', 'Orin',
  'Calix', 'Drakon', 'Erebos', 'Fenrir', 'Gaia', 'Hydra', 'Io', 'Jora',
  'Kael', 'Lumen', 'Mira', 'Nadir', 'Onyx', 'Pyra', 'Quasar', 'Rhea',
  'Solis', 'Thalas', 'Umbra', 'Vega', 'Wraith', 'Xenon', 'Ymir', 'Zion',
  'Aurora', 'Borealis', 'Chronos', 'Dysis', 'Eos', 'Frost', 'Galen', 'Halcyon',
  'Ignis', 'Juno', 'Khaos', 'Lyra', 'Morpheus', 'Nemo', 'Oberon', 'Phos',
];

const SUFFIXES = [
  'Prime', 'Major', 'Minor', 'Nova', 'Rex', 'Alpha', 'Beta', 'Gamma',
  'Delta', 'Theta', 'Omega', 'Sigma', 'Tau', 'Phi', 'Psi', 'Chi',
  'IX', 'VII', 'III', 'XII', 'IV', 'VI', 'XI', 'II',
];

const SUFFIX_BY_TYPE = {
  sun: ['Sol', 'Star', 'Corona', 'Lux', 'Ignis'],
  moon: ['Luna', 'Moon', 'Selene', 'Crescent'],
  gas_giant: ['Jovis', 'Titan', 'Colossus', 'Goliath'],
  dead_planet: ['Tomb', 'Wastes', 'Barrens', 'Desolus'],
  habitable_planet: ['Terra', 'Verdant', 'Haven', 'Eden', 'Bastion'],
  asteroid: ['Cluster', 'Shard', 'Fragment', 'Drift'],
  comet: ['Tail', 'Wisp', 'Streamer', 'Frost'],
  black_hole: ['Singularity', 'Void', 'Maw', 'Abyss', 'Collapse'],
  quasar: ['Beacon', 'Flare', 'Pulse', 'Lighthouse'],
  nebula: ['Veil', 'Expanse', 'Mist', 'Cradle', 'Bloom'],
  pulsar: ['Heartbeat', 'Clock', 'Metronome', 'Lighthouse'],
  wormhole: ['Gate', 'Portal', 'Threshold', 'Nexus'],
  space_station: ['Station', 'Outpost', 'Bastion', 'Citadel', 'Anchor'],
};

function pick(arr, seed) {
  return arr[Math.floor(seed * arr.length) % arr.length];
}

export function generateBodyName(type = 'habitable_planet') {
  const seed = Math.random();
  const prefix = pick(PREFIXES, seed);
  const typeSuffixes = SUFFIX_BY_TYPE[type] || SUFFIXES;
  const useTypeSuffix = seed > 0.5;
  const suffix = useTypeSuffix ? pick(typeSuffixes, 1 - seed) : pick(SUFFIXES, seed * 7);
  return `${prefix} ${suffix}`;
}

const GALAXY_PREFIXES = [
  'Andromeda', 'Sombrero', 'Pinwheel', 'Whirlpool', 'Somnus',
  'Caelum', 'Vortex', 'Astrum', 'Nebulis', 'Corvus',
  'Draco', 'Lyrus', 'Orion', 'Pegasus', 'Cygnus',
  'Aquila', 'Phoenix', 'Centaurus', 'Hydra', 'Perseus',
  'Eridanus', 'Carina', 'Vela', 'Crux', 'Lupus',
];

const GALAXY_SUFFIXES = [
  'Nebula', 'Cluster', 'Expanse', 'Reach', 'Drift',
  'Vortex', 'Halo', 'Bloom', 'Cradle', 'Veil',
  'Swirl', 'Maelstrom', 'Tendril', 'Expanse', 'Galaxy',
  'Spiral', 'Barred Spiral', 'Elliptical', 'Irregular', 'Ring',
];

const GALAXY_DESIGNATIONS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII',
  'A', 'B', 'C', 'Alpha', 'Beta', 'Gamma', 'Prime',
];

export function generateGalaxyName() {
  const seed = Math.random();
  const style = seed;
  if (style < 0.33) {
    return `${pick(GALAXY_PREFIXES, seed)} ${pick(GALAXY_SUFFIXES, 1 - seed)}`;
  } else if (style < 0.66) {
    return `${pick(GALAXY_PREFIXES, seed * 3)} ${pick(GALAXY_DESIGNATIONS, 1 - seed)}`;
  } else {
    return `NGC-${Math.floor(Math.random() * 9000 + 1000)} ${pick(GALAXY_PREFIXES, seed)}`;
  }
}