import { immediateFamily } from '@/lib/immediateFamily';
import { parseAppearance } from '@/lib/character/catalog';
import { onLand, seaBound } from '@/lib/character/merfolk';
import { guessJob } from './jobs';
import { jobWanted, madeUp } from './grow';
import { MOST_PEOPLE, newPerson, settleIn } from './life';

// What the 3D map and the rooms both need to know about the people of a town: how they look, and how they come to live there.
const json = (s) => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const plainLook = parseAppearance(''), HUES = ['#7c5a3a', '#4b6b4a', '#7b3f3f', '#3f5673', '#8a7440', '#5d4a6b', '#6b6b63'], hashOf = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
// a character without an appearance of their own yet: everyday clothes, always the same for the same one
const everyday = (id) => { const h = hashOf(id), pick = (l, k) => l[Math.floor(h / k) % l.length]; return { ...plainLook, primary: pick(HUES, 1), secondary: pick(['#3b342c', '#4a4338', '#2f3640'], 7), hair: pick(['short', 'long', 'bun', 'ponytail', 'short'], 3), hairColor: pick(['#0f0d0c', '#3b2a1a', '#7b4a26', '#a33b20', '#8c8478'], 11), skin: pick(['#f6d7c3', '#e0ac8a', '#c68863', '#8d5524', '#5c3a21'], 13), legs: h % 3 ? 'pants' : 'skirt' }; };
const jobOf = (e) => { const f = json(e.structured_fields), age = parseFloat(f.Age); if (age > 0 && age < 13) return 'child'; return guessJob([f.Occupation, f.Career, f.Role, f.Profession, f.Title].flat().filter(Boolean).join(' ')); };

// e: their lore card, or none · p: them, in the town's life → { name, look: an appearance, sig: changes when that does, small }
export const seenAs = (id, e, p) => ({ name: e?.title || p?.n || '…', look: e?.appearance ? onLand(parseAppearance(e.appearance)) : everyday(id), sig: `${e?.title || p?.n || ''}|${e?.appearance?.length || 0}|${e?.updated_date || ''}|${p?.job === 'child'}`, small: p?.job === 'child' });
// those of these cards who can't leave the water
export const tailsIn = (cards) => new Set([...cards].filter((e) => e.appearance?.includes('"tail":"fish"') && seaBound(parseAppearance(e.appearance))).map((e) => e.id));
// some characters come to live here · byId, cards: the lore cards of the planet
export function bringIn(l, town, ids, byId, cards) {
  for (const id of ids) { if (l.people.length >= MOST_PEOPLE || l.people.some((p) => p.id === id)) continue; const e = byId.get(id); if (!e) continue; let kin = []; try { const f = immediateFamily(e, cards); kin = [...f.parents, ...f.partners, ...f.siblings, ...f.children].map((q) => q.id); } catch (err) { console.warn(err); } settleIn(l, town, newPerson(id, { job: jobOf(e), kin, rise: 6 + (hashOf(id) % 5) * 0.25 })); }
}
// townspeople nobody has written about yet, to begin a town with
export function beginWith(l, town, n) { for (let i = 0; i < n && l.people.length < MOST_PEOPLE; i++) { const p = madeUp(l, Math.random, { job: ['farmer', 'builder', 'woodcutter', 'miner'].find((j) => !l.people.some((q) => q.job === j)) || jobWanted(l, town) }); settleIn(l, town, newPerson(p.id, p)); } }
// what it is like at an hour of the planet's clock (see life.js)
export const envOf = (clock, at) => { const { year } = clock, r = clock.readDay(at / 24), { look } = r; return { at, hour: ((at % 24) + 24) % 24, day: r.abs, season: r.season?.look && r.season.look !== 'none' ? r.season.look : null, rain: Math.max(look.wet || 0, (look.snow || 0) * 0.9, look.on ? (look.fresh || 0) * 0.55 : 0.4) * r.spell, year: year.days }; };
// lives a town on until now
export const liveOn = (keeper, clock) => { if (!clock?.on) return; const r = clock.read(), day = clock.daySeconds; keeper.run((r.abs + r.share) * 24, (at) => envOf(clock, at), Number.isFinite(day) ? Math.max(120, (1.5 * day) / 24) : 120); };
