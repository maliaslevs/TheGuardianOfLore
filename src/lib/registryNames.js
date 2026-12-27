// Intergalactic Planetary Registry designations.
// Planets take their star's name plus their orbit order (Sol 1, Sol 2, Sol 3...),
// and moons add a letter after their planet's designation (Sol 3a, Sol 3b...).
const STAR_TYPES = ['sun', 'black_hole', 'pulsar', 'quasar'];
const NUMBERED_TYPES = ['habitable_planet', 'gas_giant', 'dead_planet', 'moon'];

const byOrbit = (a, b) => (a.orbit_radius ?? 0) - (b.orbit_radius ?? 0);
const letter = (i) => String.fromCharCode(97 + (i % 26));

export const buildRegistryNames = (worlds = []) => {
  const ids = new Set(worlds.map((w) => w.id));
  const kids = {};
  worlds.forEach((w) => {
    if (w.parent_id && ids.has(w.parent_id)) (kids[w.parent_id] ||= []).push(w);
  });
  const out = {};

  const label = (parent, prefix, isStar) => {
    const children = kids[parent.id] || [];
    children
      .filter((c) => NUMBERED_TYPES.includes(c.planet_type))
      .sort(byOrbit)
      .forEach((c, i) => {
        const designation = isStar ? `${prefix} ${i + 1}` : `${prefix}${letter(i)}`;
        out[c.id] = designation;
        label(c, designation, false);
      });
    // Companion stars in multi-star systems number their own planets
    children.filter((c) => STAR_TYPES.includes(c.planet_type)).forEach((s) => label(s, s.name, true));
  };

  worlds
    .filter((w) => STAR_TYPES.includes(w.planet_type) && !(w.parent_id && ids.has(w.parent_id)))
    .forEach((star) => label(star, star.name, true));
  return out;
};

// The name to show: the local name, or the registry designation when the locals never named it
export const displayName = (world, registryNames = {}) =>
  world?.has_local_name === false && registryNames[world.id] ? registryNames[world.id] : world?.name;