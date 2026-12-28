import { useCallback, useEffect, useReducer, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { getWorldCalendar } from '@/lib/calendars';
import { clockOf } from '@/lib/worldClock';
import { timeOf } from '@/lib/worldTime';

// The clock of a planet, on any page that shows it: it runs for as long as one of them is open.
//   world: its record (or null while it loads); or { id, name, adrift: true } for a place that is on no planet: its clock is kept on this device
//           · universe: its record, if the page has it already
//   → { clock, calendar (undefined while it loads), reload() } · the page is drawn again when the clock is set, not as it ticks (see useClockNow)
export default function useWorldClock(world, universe = null) {
  const id = world?.id || null, clock = id ? clockOf(id) : null, [, again] = useReducer((n) => n + 1, 0), [calendar, setCalendar] = useState(undefined);
  const adrift = !!world?.adrift, reload = useCallback(async () => { if (!id) return; if (adrift) { clockOf(id).feed({ calendar: null }); setCalendar(null); return; } const c = await getWorldCalendar(id).catch((err) => { console.error(err); return null; }); clockOf(id).feed({ calendar: c }); setCalendar(c); }, [id, adrift]);
  useEffect(() => { setCalendar(undefined); reload(); }, [reload]);
  const tie = world?.time_flow, stored = world?.clock, uid = world?.universe_id;
  useEffect(() => { if (id) clockOf(id).feed({ stored, send: adrift ? null : (text) => base44.entities.World.update(id, { clock: text }) }); }, [id, stored, adrift]);
  useEffect(() => { if (!id) return undefined; const own = (u) => timeOf(tie ? { time_flow: tie } : null, u); if (universe) { clockOf(id).feed({ universe: own(universe) }); return undefined; } let on = true; if (uid) base44.entities.Universe.get(uid).then((u) => { if (on && u) clockOf(id).feed({ universe: own(u) }); }).catch(() => {}); return () => { on = false; }; }, [id, uid, universe, tie]);
  useEffect(() => {
    if (!id) return undefined; const c = clockOf(id), leave = c.use(), deaf = c.hear(again), t = setInterval(c.tick, 2000), seen = () => c.seen();
    const other = (e) => { if (e.key === `gol-clock:${id}` && e.newValue) c.feed({ stored: e.newValue }); }; // set in another window
    document.addEventListener('visibilitychange', seen); window.addEventListener('pagehide', seen); window.addEventListener('storage', other); again();
    return () => { clearInterval(t); deaf(); leave(); document.removeEventListener('visibilitychange', seen); window.removeEventListener('pagehide', seen); window.removeEventListener('storage', other); };
  }, [id]);
  return { clock, calendar, reload };
}

// what the clock says, read again every so often → see readAt, or null while there is none
export function useClockNow(clock, every = 500) {
  const [, again] = useReducer((n) => n + 1, 0), on = !!clock?.on;
  useEffect(() => { if (!clock) return undefined; const deaf = clock.hear(again), t = on ? setInterval(() => { if (document.visibilityState !== 'hidden') again(); }, every) : null; return () => { deaf(); clearInterval(t); }; }, [clock, on, every]);
  return on ? clock.read() : null;
}
