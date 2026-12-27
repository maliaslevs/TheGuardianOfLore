// Flattens a system's bodies into orbit order: each central body first, then what orbits it
// (nearest first), with moons listed right under the planet they circle.
const byOrbit = (a, b) => (a.orbit_radius || 0) - (b.orbit_radius || 0);
const isCentral = (w) => ['sun', 'black_hole', 'pulsar', 'quasar'].includes(w.planet_type);

export const orbitOrder = (worlds = []) => {
  const ids = new Set(worlds.map((w) => w.id));
  const kids = {};
  worlds.forEach((w) => {
    if (w.parent_id && ids.has(w.parent_id)) (kids[w.parent_id] ||= []).push(w);
  });
  const roots = worlds
    .filter((w) => !(w.parent_id && ids.has(w.parent_id)))
    .sort((a, b) => (isCentral(b) - isCentral(a)) || byOrbit(a, b));

  const out = [];
  const walk = (w, depth) => {
    out.push({ world: w, depth });
    (kids[w.id] || []).sort(byOrbit).forEach((c) => walk(c, depth + 1));
  };
  roots.forEach((r) => walk(r, 0));
  return out;
};