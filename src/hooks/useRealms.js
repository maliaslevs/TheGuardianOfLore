import { base44 } from '@/api/base44Client';
import { mapKind } from '@/lib/mapKinds';
import { intoRealm, outOfRealm, realmHolds, realmsOn } from '@/lib/realms';
import { rectOf } from '@/lib/landscape/places3d';

// Keeps a place's pin on the land and its pin on the map of the kingdom around it in step.
// Only pins that were in step before are touched: one set down elsewhere by hand stays there.
export default function useRealms({ maps, setPins, setWorldPins }) {
  const both = (f) => { setPins(f); setWorldPins(f); };
  const place = (pin, map) => { const m = map || maps.find((q) => q.id === pin?.linked_map_id); return m && mapKind(m) !== 'kingdom' && !pin.portal_to; };
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 2;
  const copyTo = async (realm, pin) => { const { id: _i, created_date: _c, updated_date: _u, created_by: _b, ...rest } = pin, made = await base44.entities.MapPin.create({ ...rest, ...intoRealm(realm, pin), map_id: realm.id }); setWorldPins((l) => [...l, made]); };
  const put = async (pin, at) => { await base44.entities.MapPin.update(pin.id, at); both((l) => l.map((p) => (p.id === pin.id ? { ...p, ...at } : p))); };
  const drop = async (pin) => { await base44.entities.MapPin.delete(pin.id); both((l) => l.filter((p) => p.id !== pin.id)); };
  const quiet = (f) => async (...a) => { try { await f(...a); } catch (err) { console.error('The kingdom’s map was not kept in step', err); } };
  const twins = async (pin) => (await base44.entities.MapPin.filter({ linked_map_id: pin.linked_map_id })).filter((p) => p.id !== pin.id);
  return {
    // set down on the land, inside a kingdom's border
    joined: quiet(async (pin, map) => { if (!place(pin, map)) return; const l = realmsOn(pin.map_id, maps).filter((m) => realmHolds(m, pin)); if (!l.length) return; const there = await twins(pin); for (const m of l) if (!there.some((p) => p.map_id === m.id)) await copyTo(m, pin); }),
    moved: quiet(async (pin, was) => {
      if (!place(pin) || (pin.x === was.x && pin.y === was.y)) return; const here = maps.find((m) => m.id === pin.map_id), realms = realmsOn(pin.map_id, maps), up = here && mapKind(here) === 'kingdom' && rectOf(here); if (!realms.length && !up) return; const there = await twins(pin);
      for (const m of realms) { const t = there.find((p) => p.map_id === m.id), step = t && near(t, intoRealm(m, was)), inn = realmHolds(m, pin); if (inn && !t && !realmHolds(m, was)) await copyTo(m, pin); else if (inn && step) await put(t, intoRealm(m, pin)); else if (!inn && step) await drop(t); }
      if (up) { const t = there.find((p) => p.map_id === here.parent_map_id && near(intoRealm(here, p), was)); if (t) await put(t, outOfRealm(here, pin)); }
    }),
    // taken off the land: off the kingdom's map too
    left: quiet(async (pin) => { if (!place(pin)) return; const l = realmsOn(pin.map_id, maps); if (!l.length) return; for (const t of await twins(pin)) { const m = l.find((q) => q.id === t.map_id); if (m && near(t, intoRealm(m, pin))) await drop(t); } }),
  };
}
