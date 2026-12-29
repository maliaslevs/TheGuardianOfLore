import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { people, tellPeople } from '@/lib/room/decor/person';

// Your characters and what they are made of, for the 3D rooms: read when a room first needs them, and again when it is opened later.
//   wanted: whether they are needed yet → [who there is: { cards: Map(id → lore card), assets, ready }, a number that goes up when that changes]
const heard = new Set(); let run = null, read = 0, turn = 0;
const load = () => (run ||= Promise.all([fetchAll(base44.entities.LoreEntry, { category: 'character' }, 'title'), fetchAll(base44.entities.CharacterAsset, null, '-created_date')]).then(([cards, assets]) => {
  read = Date.now(); tellPeople({ cards: new Map(cards.map((c) => [c.id, c])), assets, ready: true }); turn += 1; heard.forEach((f) => f(turn)); return true;
}).finally(() => { run = null; }));
/** Reads them again now, for something about them was changed here. */
export const readPeopleAgain = () => (run || Promise.resolve()).catch(() => {}).then(load).catch((err) => console.warn('Your characters were not read again', err));
export default function usePeople(wanted) {
  const [n, setN] = useState(turn);
  useEffect(() => { heard.add(setN); setN(turn); return () => { heard.delete(setN); }; }, []);
  useEffect(() => {
    if (!wanted || Date.now() - read < 4000) return undefined; let t = 0, live = true;
    const go = (again) => load().catch((err) => { console.error('Your characters did not load', err); if (live && again) t = setTimeout(() => go(again - 1), 4000); }); go(3); return () => { live = false; clearTimeout(t); };
  }, [wanted]);
  return [people(), n];
}
