import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { comesAlive } from '@/lib/creature/wild';
import { lookOf } from '@/lib/sea/cards';
import { creatures, tellCreatures } from '@/lib/room/decor/creature';

// The species cards of the creatures that live in 3D rooms (see lib/room/decor/creature.js). Those in the room are read by themselves;
// all of them only once somebody wants to choose one, those of this planet first.
//   pieces: what is in the room · choosing: whether one is to be chosen · home: { world } → a number that goes up when more are known
const heard = new Set(), asked = new Map(), GOOD = 4 * 60e3; let turn = 0;
const alive = (c) => comesAlive(lookOf(c)), tell = (cards, more = {}) => { const all = new Map(creatures().cards); for (const c of cards) if (c) all.set(c.id, c); tellCreatures({ cards: all, ...more }); turn += 1; heard.forEach((f) => f(turn)); };
const once = (key, ask) => { const was = asked.get(key); if (was && Date.now() - was < GOOD) return; asked.set(key, Date.now()); ask().catch((err) => { console.error('Your creatures did not load', err); asked.delete(key); }); };
const some = (query) => fetchAll(base44.entities.LoreEntry, { ...query, category: 'species' }, 'title').then((l) => l.filter((c) => alive(c) && !c.source_record_id && !c.is_multiversal_copy));
/** Reads them again when they are next needed, for a card was changed here. */
export const readCreaturesAgain = () => asked.clear();
export default function useCreatures(pieces, choosing, home) {
  const [n, setN] = useState(turn), ids = [...new Set(pieces.filter((x) => x.k === 'creature' && x.who?.startsWith('s:')).map((x) => x.who.slice(2)))].sort().join(), world = home?.world || '';
  useEffect(() => { heard.add(setN); setN(turn); return () => { heard.delete(setN); }; }, []);
  useEffect(() => { const l = ids ? ids.split(',') : []; if (l.length) once(`ids ${ids}`, async () => { const got = await Promise.all(l.map((id) => base44.entities.LoreEntry.get(id).catch((err) => { if (err?.status && err.status !== 404) throw err; return null; }))); tell(got, { ready: true }); }); }, [ids]);
  useEffect(() => { if (!choosing) return; if (world) once(`world ${world}`, async () => tell(await some({ world_id: world }))); once('all', async () => tell(await some({}))); }, [choosing, world]);
  return n;
}
