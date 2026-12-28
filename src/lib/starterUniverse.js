import { useSyncExternalStore } from 'react';
import { base44 } from '@/api/base44Client';
import { deleteUniverse } from '@/lib/deleteUniverse';
import { fillOurUniverse, OUR_UNIVERSE, startToday } from '@/lib/ourUniverse';

// Everybody gets Universe A once: the real universe, with Earth and its history, to work or play in.
// Whether you had it is kept with your account (User.starter_universe), so that once you delete it,
// it stays away, on every device. Nothing is made unless that could really be saved.

export const UNIVERSE_A = {
  ...OUR_UNIVERSE, name: 'Universe A',
  description: 'The real universe, as a place to begin: the Milky Way and its neighbours, the Solar System, and Earth with its known history. Change anything you like. If you don’t need it, delete it, and it won’t come back.',
};
const HALF = 'Universe A is being put together. This takes a moment.', STALE = 180000, TRIES = 5; // (HALF: its description until it is whole)
export const isHalfMade = (u) => u?.description === HALF;

// what it is doing, in words; '' when it is not at work
let words = ''; const heard = new Set(), say = (w) => { words = w; heard.forEach((f) => f()); };
const listen = (f) => { heard.add(f); return () => heard.delete(f); };
export const useStarterWords = () => useSyncExternalStore(listen, () => words);

const me = async () => (await base44.auth.me())?.starter_universe || null;
const note = (s) => base44.auth.updateMe({ starter_universe: s });
function browser() { try { return (localStorage.gol_starter ||= crypto.randomUUID()); } catch { return `${Math.random()}`; } }

async function give() {
  const was = await me(), by = browser(); if (was?.state === 'done') return false;
  if (was?.state === 'making' && was.by !== by && Date.now() - was.at < STALE) return false; // (another device is at it)
  const tries = (was?.tries || 0) + 1; if (tries > TRIES) return false;
  await note({ state: 'making', by, at: Date.now(), tries }); const now = await me(); if (now?.state !== 'making' || now.by !== by) return false;
  const E = base44.entities;
  for (const u of await E.Universe.filter({ description: HALF })) await deleteUniverse(u.id); // (left when the page was closed halfway)
  if ((await E.Universe.filter({ description: { $in: [OUR_UNIVERSE.description, UNIVERSE_A.description] } })).length) { await note({ state: 'done', at: Date.now() }); return false; } // (has one like it already)
  say('Making Universe A…'); let made = null;
  try {
    made = await E.Universe.create({ ...UNIVERSE_A, description: HALF, theme: 'cosmic', ...startToday() });
    await fillOurUniverse(made.id, say);
    await E.Universe.update(made.id, { description: UNIVERSE_A.description }); made = null; // (whole: from here on it is theirs)
    await note({ state: 'done', at: Date.now() });
    return true;
  } catch (err) {
    if (made) { await deleteUniverse(made.id); await note({ state: 'making', by, at: 0, tries }); } throw err; // (the next visit tries again)
  } finally { say(''); }
}

let going = null;
/** Gives Universe A to whoever has not had it. → whether it has just been made. One window at a time; never throws. */
export function giveUniverseA() {
  going ||= (navigator.locks ? navigator.locks.request('gol-universe-a', give) : give()).catch((err) => { console.error('Universe A could not be made', err); return false; });
  return going;
}
