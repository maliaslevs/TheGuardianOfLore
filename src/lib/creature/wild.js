// The creatures that roam the land of a planet: which of its species do, in what kind of country, how many together, and where their
// herds are. A herd is worked out from its place alone, so whoever comes by again meets it at the same spot. (Nothing here needs 3D;
// see lib/landscape/wildlife.js for the creatures themselves.)
//   on a species card, beside the rest of its look (see lib/sea/cards.js): roams, lands: [], often: 1 seldom, 2, 3 often, band: [fewest, most together], nerve
export const LANDS = [
  ['grass', 'Grassland and plains', ['lowland', 'grassland', 'plains', 'prairie', 'steppe', 'savanna', 'farmland', 'heath', 'scrubland']],
  ['forest', 'Forests', ['forest', 'denseForest', 'taiga', 'autumn', 'blossom', 'bamboo']],
  ['jungle', 'Jungle', ['jungle', 'bamboo', 'mangrove']],
  ['desert', 'Deserts', ['desert', 'dunes', 'badlands', 'saltFlat', 'scrubland']],
  ['snow', 'Snow and tundra', ['tundra', 'snow', 'glacier', 'taiga', 'peak']],
  ['mountain', 'Mountains', ['mountain', 'highMountain', 'alpine', 'peak']],
  ['wet', 'Swamps and wetlands', ['wetland', 'swamp', 'mangrove']],
  ['shore', 'Beaches', ['beach']],
  ['strange', 'Volcanic and blighted land', ['volcanic', 'lava', 'ashWaste', 'fungal', 'blight']],
];
export const NERVES = [['bold', 'Lets you come close'], ['wary', 'Keeps its distance'], ['shy', 'Runs off when you come near'], ['curious', 'Comes over to look at you']];
// how near you may come before one of them makes off, metres (0: it doesn't)
export const fleesAt = (kind) => (kind.nerve === 'bold' || kind.nerve === 'curious' ? 0 : kind.nerve === 'shy' ? 20 + kind.long * 3 : 6 + kind.long * 1.6);
// from how far a curious one comes to look at you, metres (0: it doesn't), and how many of a herd do; the others look up from where they are
export const noticesAt = (kind) => (kind.nerve === 'curious' ? 18 + kind.long * 5 : 0), COME = 4;
export const OFTEN = [[1, 'Rare'], [2, 'Here and there'], [3, 'Common']];
const NAMES = new Set(LANDS.map(([k]) => k)), OF = new Map(); LANDS.forEach(([k, , ids]) => ids.forEach((id) => OF.set(id, [...(OF.get(id) || []), k])));
const WORDS = [['grass', /grass|plain|prairie|steppe|savanna|meadow|farm|heath|lowland|field/i], ['forest', /forest|wood|taiga|grove|autumn|blossom/i], ['jungle', /jungle|rain ?forest|tropic|bamboo/i], ['desert', /desert|dune|badland|arid|salt flat/i], ['snow', /snow|ice|icy|tundra|glaci|arctic|polar|frozen/i], ['mountain', /mountain|alpine|highland|peak|cliff|hill/i], ['wet', /swamp|marsh|wetland|\bbog|mangrove|\bfen\b|river ?bank/i], ['shore', /beach|coast|shore/i], ['strange', /volcan|lava|\bash\b|fung|blight|corrupt/i]];
const { max, min, floor, sqrt, sin, cos, hypot, PI } = Math, obj = (v) => { try { const o = typeof v === 'string' ? JSON.parse(v || '{}') : v; return o && typeof o === 'object' ? o : {}; } catch { return {}; } };

/** What its card says of where it lives, as kinds of country; [] where it says nothing of it */
export const landsSaid = (card) => { const f = obj(card?.structured_fields), said = `${f.Habitat || ''} ${f['Native Range'] || ''} ${f.Homeland || ''}`.replace(/rain ?forest/gi, 'jungle'); return said.trim() ? WORDS.filter(([, re]) => re.test(said)).map(([k]) => k) : []; };
export const goodLands = (l) => (Array.isArray(l) ? l : []).filter((k) => NAMES.has(k));
/** Does it roam the land? What has come to life and doesn't live in the water does, until somebody says otherwise */
// a body that moves by itself on land: an upload with joints, or one from the creature maker
export const comesAlive = (L) => (!!L?.alive && String(L.look).startsWith('asset:')) || L?.look === 'beast';
export const roamsOf = (L) => comesAlive(L) && (L.roams ?? !L.swims);
/** How many keep together until somebody says: small ones more, giants alone */
export const usualBand = (long) => (long > 8 ? [1, 2] : long > 3 ? [1, 4] : [2, 5]);
/** Does this kind live on such ground (the name of a kind of ground, as in lib/landscape/land.js)? One's own kinds of ground are for all */
export const livesOn = (kind, ground) => { const g = OF.get(ground); if (!g) return true; return kind.lands.length ? g.some((k) => kind.lands.includes(k)) : ground !== 'lava' && ground !== 'peak'; };

// ── where the herds are ── all in metres on the map
const seedOf = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
const die = (seed, i, j, n) => { let h = (seed ^ Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** How much country one herd has to itself, and how far off such a creature can be seen */
export const rangeOf = (kind) => max(110, min(900, 90 + kind.long * 26)), sightOf = (kind) => max(50, min(1500, 30 + kind.long * 95));
const SHARE = { 1: 0.07, 2: 0.2, 3: 0.5 };
/** The herds of a kind within so far of a spot · fits(kind, x, z): can a herd be there · many: how many kinds there are → [{ id, kind, x, z, n, seed }] */
export function herdsBy(kind, x, z, far, { salt = '', many = 1, fits = () => true } = {}) {
  const C = rangeOf(kind), seed = seedOf(`${kind.id}|${salt}`), p = SHARE[kind.often] / max(1, sqrt(many / 3)), out = [];
  for (let i = floor((x - far) / C); i <= floor((x + far) / C); i++) for (let j = floor((z - far) / C); j <= floor((z + far) / C); j++) {
    if (die(seed, i, j, 0) > p) continue; const hx = (i + 0.12 + die(seed, i, j, 1) * 0.76) * C, hz = (j + 0.12 + die(seed, i, j, 2) * 0.76) * C; if (hypot(hx - x, hz - z) > far || !fits(kind, hx, hz)) continue;
    out.push({ id: `${kind.id}:${i}:${j}`, kind, x: hx, z: hz, n: kind.few + floor(die(seed, i, j, 3) * (kind.most - kind.few + 1) * 0.9999), seed: 1 + floor(die(seed, i, j, 4) * 9000) });
  } return out;
}
/** The nearest herd of a kind, looked for further and further out · most: how many herds' places are tried → a herd, or null */
export function nearestHerd(kind, x, z, opt = {}, most = 6000) { const C = rangeOf(kind); let tried = 0, r = C * 2, was = 0; const fits = opt.fits || (() => true); while (tried < most) { const l = herdsBy(kind, x, z, r, { ...opt, fits: () => true }).map((h) => ({ h, d: hypot(h.x - x, h.z - z) })).filter((q) => q.d >= was).sort((a, b) => a.d - b.d); for (const { h } of l) { tried += 1; if (fits(kind, h.x, h.z)) return h; } was = r; r *= 1.5; if (r > (opt.reach || 1e7)) return null; } return null; }
/** Where each of a herd starts, about its middle */
export const placesIn = (h) => Array.from({ length: h.n }, (_, i) => { const a = i * 2.4 + h.seed, r = i ? h.kind.long * (0.9 + 0.85 * sqrt(i)) + 0.4 * sqrt(i) : 0; return { x: h.x + sin(a) * r, z: h.z + cos(a) * r, yaw: ((h.seed * 0.7 + i * 0.9) % (PI * 2)) - PI }; });
