import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { CREATURES, WAVE, creatureOf, packSea, readSea } from './creatures';
import { cardFor, isBuiltIn, kindsFrom, missingCards } from './cards';

// The waters of a planet: the built-in creatures as its species cards have them (renamed, recoloured, another size or another
// body), those its author has added, and which of them there are at all. Everything that shows a sea asks here.
// The planet keeps World.sea_life (see readSea) and World.sea_seeded: it was given the built-in cards once, so what is deleted stays deleted.

// gives those with an uploaded body their body; one that cannot be read is left out, or stays the built-in one it is
export async function dressed(kinds) {
  if (!kinds.some((k) => k.asset || k.beast)) return kinds; const [assets, { bodyOf }, { swimmerOf }] = await Promise.all([kinds.some((k) => k.asset) ? fetchAll(base44.entities.CharacterAsset, null, '-created_date') : [], import('./looks'), import('@/lib/beasts/swimmer')]), by = new Map(assets.map((a) => [a.id, a]));
  return (await Promise.all(kinds.map(async (k) => { if (!k.asset && !k.beast) return k; const a = by.get(k.asset); try { if (!a && !k.beast) throw new Error('it is gone'); const made = k.beast ? await swimmerOf(k.beast) : await bodyOf(a, { turn: k.turn, paint: k.paint, move: k.move }); return { ...k, made, heavy: made.heavy, thick: 1, bulk: Math.max(0.15, Math.min(3, made.tall / 0.64)) }; } catch (err) { console.warn('The 3D model of a creature could not be used:', k.name, err); return creatureOf(k.id) ? { ...creatureOf(k.id), name: k.name, card: k.card } : null; } }))).filter(Boolean);
}

// ── a planet's waters, read once and kept until its cards change ──
const planets = new Map(), ears = new Set(), GOOD = 5 * 60e3;
export const onWaters = (fn) => { ears.add(fn); return () => ears.delete(fn); };
const speciesOf = (worldId) => fetchAll(base44.entities.LoreEntry, { world_id: worldId, category: 'species' }, 'title');
export function watersOf(worldId) { // → a promise of { sea, kinds, cards: all its species cards }
  if (!worldId) return Promise.resolve({ sea: readSea(null), kinds: CREATURES, cards: [] }); let p = planets.get(worldId); if (p && Date.now() - p.at < GOOD) return p.is;
  const is = Promise.all([base44.entities.World.get(worldId).catch(() => null), speciesOf(worldId).catch(() => [])]).then(async ([w, cards]) => ({ sea: readSea(w?.sea_life), kinds: await dressed(kindsFrom(cards)).catch(() => CREATURES), cards })); p = { at: Date.now(), is }; planets.set(worldId, p); is.catch(() => planets.delete(worldId)); return is;
}
export const watersChanged = (worldId) => { if (worldId) planets.delete(worldId); else planets.clear(); ears.forEach((fn) => fn(worldId)); };
// keeps something that shows water up to date · live(sea, kinds, cards) → a function that stops it
export function followWaters(worldId, live) { let on = true, n = 0; const ask = () => { const mine = ++n; watersOf(worldId).then((w) => { if (on && mine === n) live(w.sea, w.kinds, w.cards); }).catch((err) => console.warn('This planet’s own sea creatures did not load', err)); }; ask(); const off = onWaters((id) => { if (!id || id === worldId) ask(); }); return () => { on = false; off(); }; }
export async function saveSea(world, sea) { const v = packSea(sea), kept = await base44.entities.World.update(world.id, { sea_life: v ? JSON.stringify(v) : '' }); watersChanged(world.id); return kept; }

// ── the built-in species cards ──
const adding = new Map();
// adds the cards the planet has not got · → how many
//   sea: which of the waters' creatures there are (those out of the old stories get a card once they are let in) · from: only those that came with a later update than this
export function addSeaCards(world, cards, { metric = false, sea = null, from = 0 } = {}) {
  if (adding.has(world.id)) return adding.get(world.id); const p = (async () => { const l = missingCards(cards, sea).filter((c) => c.wave > from).map((c) => cardFor(c, world, metric)); for (let i = 0; i < l.length; i += 65) await base44.entities.LoreEntry.bulkCreate(l.slice(i, i + 65)); if (l.length) watersChanged(world.id); return l.length; })().finally(() => adding.delete(world.id)); adding.set(world.id, p); return p;
}
// The first time a planet's species are looked at it is given all of them; later on only those that have come with an update since,
// and none of these where somebody has deleted all the earlier ones · → how many were added
export const wantsSeaCards = (world) => !world.sea_seeded || readSea(world.sea_life).wave < WAVE;
export async function seedSeaCards(world, cards, opt) {
  if (!world || !wantsSeaCards(world) || adding.has(world.id)) return 0; const sea = readSea(world.sea_life), had = cards.some(isBuiltIn), n = had === !!world.sea_seeded ? await addSeaCards(world, cards, { ...opt, sea, from: world.sea_seeded ? sea.wave : 0 }) : 0;
  await base44.entities.World.update(world.id, { sea_seeded: true, sea_life: JSON.stringify(packSea({ ...sea, wave: WAVE })) }); return n;
}
