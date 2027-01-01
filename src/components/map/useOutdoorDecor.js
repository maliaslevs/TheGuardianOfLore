import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isDecorPin } from '@/lib/housePins';
import { useSaver } from '@/lib/saveHub';
import { toast } from '@/components/ui/use-toast';

// Decorating the land of the 3D map while walking about on it, and what was put down there before (see lib/landscape/outdoorDecor.js).
//   houses: see usePlaceBorders; null where nothing can be changed
//   → { can, open: what is being decorated or null, items, skin, start(), stop(), save(items, skin) → false when there is no room for more, decor, surfaces }
export default function useOutdoorDecor({ core, ready, walking, pins, houses, still }) {
  const mine = useMemo(() => pins.filter(isDecorPin), [pins]), sig = useMemo(() => JSON.stringify(mine.map((p) => [p.id, p.x, p.y, p.building_look])), [mine]), [lib, setLib] = useState(null), [open, setOpen] = useState(null), [now, setNow] = useState({ items: [], skin: {} }), [busy, setBusy] = useState(false);
  const all = useRef(mine), housesNow = useRef(houses), q = useRef(null), stillNow = useRef(still); all.current = mine; housesNow.current = houses; stillNow.current = still; // q: what is on its way to being saved
  const fetchLib = useCallback(async () => { const l = await import('@/lib/landscape/outdoorDecor'); setLib(l); return l; }, []);
  useEffect(() => { if (mine.length && !lib) fetchLib().catch((err) => console.error(err)); }, [mine.length, lib, fetchLib]);
  const made = useCallback((l) => { const s = core.current; if (!s?.built) return null; if (!s.outdoor) { s.outdoor = l.createOutdoors(s); s.outdoor.still = () => stillNow.current; s.outdoor.set(all.current.map((p) => ({ x: p.x, y: p.y, look: p.building_look }))); s.wake(); } return s.outdoor; }, [core]);
  useEffect(() => { if (!ready || !lib || !mine.length) return; made(lib)?.set(mine.map((p) => ({ x: p.x, y: p.y, look: p.building_look }))); }, [ready, lib, sig, made]);

  // one save at a time, always of how it is by then
  const send = async () => {
    const c = q.current; if (!c || c.going) return c?.going; clearTimeout(c.t); if (c.look === c.saved) return undefined;
    c.going = (async () => { try { while (c.look !== c.saved) { const look = c.look; const id = await housesNow.current.decorate({ id: c.id, x: c.x, y: c.y, look }); c.id = id; c.saved = look; c.failed = false; } } catch (err) { console.error(err); if (!c.failed) toast({ title: 'What you put down was not saved yet', description: 'It is still here. Press Save, or change something, to try again.', variant: 'destructive' }); c.failed = true; } finally { c.going = null; } })(); return c.going;
  };
  useSaver({ busy: () => !!q.current && !q.current.failed && (q.current.look !== q.current.saved || !!q.current.going), failed: () => !!q.current?.failed, flush: () => send() });

  const start = async () => {
    if (open || busy || !houses?.decorate) return; setBusy(true);
    try {
      const l = lib || await fetchLib(), o = made(l), s = core.current; if (!o || !s?.walk || s.walk.inCave) { if (s?.walk?.inCave) toast({ title: 'Not in a cave', description: 'Step outside to put things down.' }); return; }
      if (q.current) { await send(); if (q.current?.failed) return; } const p = o.hold(MOST), pin = all.current.find((x) => x.x === p.pin.x && x.y === p.pin.y), look = pin?.building_look || ''; q.current = { id: pin?.id || null, x: p.pin.x, y: p.pin.y, look, saved: look, going: null, t: 0 };
      setNow({ items: p.real(), skin: p.skin }); setOpen(p);
    } catch (err) { console.error(err); toast({ title: 'Decorating could not start', description: 'Please try again in a moment.', variant: 'destructive' }); } finally { setBusy(false); }
  };
  const stop = useCallback(() => { setOpen((p) => { if (p) { core.current?.outdoor?.letGo(q.current?.look); send(); } return null; }); }, [core]);
  const save = (items, skin) => {
    const c = q.current, paint = skin || now.skin; if (!open || !c) return false; const look = items.length ? lib.packPatch(open.kept(items), paint) : null; if (items.length && !look) return false;
    setNow({ items, skin: paint }); c.look = look ? JSON.stringify(look) : ''; clearTimeout(c.t); c.t = setTimeout(send, 900); return true;
  };
  useEffect(() => { if (open) open.put(now.items, now.skin, true); }, [open, now]);
  useEffect(() => { if (!walking) stop(); }, [walking, stop]);
  useEffect(() => { // too far off: that is another spot
    if (!open) return undefined; const t = setInterval(() => { const w = core.current?.walk; if (w && open.off(w.me.x, w.me.z) > lib.FAR) { stop(); toast({ title: 'You have walked on', description: 'What you put down is saved. Press Decorate again to go on here.' }); } }, 500); return () => clearInterval(t);
  }, [open, lib, stop, core]);
  useEffect(() => () => { const c = q.current; if (c) { clearTimeout(c.t); send(); } }, []);
  return { can: !!houses?.decorate, busy, open, ...now, start, stop, save, design: lib?.outdoorDesign, theme: lib?.THEME };
}
const MOST = 110; // pieces; a spot with more than that is full, and the next ones go in a new one
