import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { markSent } from '@/lib/planFeed';
import { useSaver } from '@/lib/saveHub';

// Saves a floorplan while you walk about in it: a moment after each change, and
// at once when you leave. Until the server has it, it is also kept on this device.
const keyOf = (id) => `gol-plan:${id}`;
const kept = (id) => { try { return JSON.parse(localStorage.getItem(keyOf(id)) || 'null'); } catch { return null; } };
const keep = (id, s, base) => { try { if (s) localStorage.setItem(keyOf(id), JSON.stringify({ s, base: base || '' })); else localStorage.removeItem(keyOf(id)); } catch { /* storage unavailable */ } };
// A very large plan takes many messages to save, so it is sent less often: too many at once and the server refuses them.
export const saveWait = (s, usual = 400) => (s?.length > 300000 ? 3000 : s?.length > 76000 ? 1500 : usual);
let going = Promise.resolve(true);
// Map Studio waits for this before it reads the maps, so it never opens an older plan.
export const plansSaved = () => going;
// The plan with changes that never reached the server, unless it has been changed somewhere else since.
export const newestPlan = (map) => { const k = kept(map.id); if (!k || map.canvas_data === k.s) return map.canvas_data; if ((map.canvas_data || '') === k.base) return k.s; keep(map.id, null); return map.canvas_data; };

// The same for the 2D plan: keepPlan while a save is on its way, donePlan when the server has it.
export const keepPlan = keep, keptPlan = (id) => !!kept(id);
export const donePlan = (id, s) => { const k = kept(id); if (k) keep(id, k.s === s ? null : k.s, s); }; // (something newer is still on its way)

export default function usePlanSaver(map) {
  const id = map.id, base = useRef(map.canvas_data || ''), now = useRef(null), timer = useRef(null), warned = useRef(false), out = useRef(0), bad = useRef(false); // out: saves on their way
  const send = () => {
    clearTimeout(timer.current); timer.current = null; const s = now.current; if (!s) return going;
    now.current = null; markSent(id, s, base.current); out.current += 1;
    going = going.then(async () => {
      try {
        const back = await base44.entities.WorldMap.update(id, { canvas_data: s }); if (back && 'id' in back && back.canvas_data !== s) throw new Error('the server did not keep the plan');
        bad.current = false; base.current = s; if (now.current) keep(id, now.current, s); else keep(id, null); return true;
      } catch (err) {
        console.error('The floorplan was not saved', err); bad.current = true; if (!now.current) { now.current = s; clearTimeout(timer.current); timer.current = setTimeout(() => sendRef.current(), 8000); }
        if (!warned.current) { warned.current = true; toast({ title: 'This room isn’t saved online yet', description: 'Your changes are kept on this device. They are sent again in a moment.', variant: 'destructive' }); }
        return false;
      } finally { out.current -= 1; }
    });
    return going;
  };
  const sendRef = useRef(send); sendRef.current = send;
  const save = (s) => { now.current = s; keep(id, s, base.current); clearTimeout(timer.current); timer.current = setTimeout(() => sendRef.current(), saveWait(s, 700)); };
  useEffect(() => {
    const k = kept(id); if (k && k.base === base.current && k.s !== base.current) { now.current = k.s; sendRef.current(); } // left over from last time
    const flush = () => { if (timer.current) sendRef.current(); }, hidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hidden); flush(); };
  }, [id]);
  // busy(): a change here hasn't gone out yet · adopt(s): the plan was changed somewhere else and this is it now
  const busy = () => !!(now.current || timer.current || out.current), adopt = (s) => { base.current = s; if (now.current) return; keep(id, null); };
  useSaver({ busy, failed: () => bad.current, flush: () => sendRef.current() });
  return { save, flush: () => sendRef.current(), busy, adopt, known: () => base.current }; // flush() → true when everything is saved
}