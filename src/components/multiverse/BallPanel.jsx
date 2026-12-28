import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { BookHeadphones, ChevronDown, DoorOpen, GitBranch, Hourglass, Link2, Search, X } from 'lucide-react';
import { TieEditor } from '@/pages/TimeAcross';
import { useToast } from '@/components/ui/use-toast';
import { longName } from '@/lib/worldTime';
import { loadTimes } from '@/lib/worldTimeStore';

const act = 'flex items-center gap-1.5 rounded-md border border-white/25 px-2.5 py-1.5 font-medium hover:bg-white/10';

// What the crystal ball tells: every universe, what day it is there and on its planets, the way to its door, and the floors of the hall.
//   order: the universes, families together · depth: how many branches down each is · onGaze(id or null): show its view in the ball · onVisit(id), onOpen(id)
//   floors, storey, onFloor(s) · onAsk(universe id): ask the Librarian (left out when there is no AI)
export default function BallPanel({ order, depth, onGaze, onVisit, onOpen, floors, storey, onFloor, onAsk, onClose, style }) {
  const navigate = useNavigate(), { toast } = useToast(), touch = window.matchMedia?.('(pointer: coarse)').matches;
  const [q, setQ] = useState(''), [times, setTimes] = useState(null), [failed, setFailed] = useState(false), [open, setOpen] = useState(null), [tying, setTying] = useState(null), [, tick] = useState(0), live = useRef(true), tie = useRef(null); tie.current = tying;
  const load = useCallback(async () => { try { const t = await loadTimes(); if (live.current) { setTimes(t); setFailed(false); } } catch (err) { console.error('The time on your worlds could not be read', err); if (live.current) setFailed(true); } }, []);
  useEffect(() => { live.current = true; load(); const t = setInterval(() => { if (document.visibilityState !== 'hidden') tick((n) => n + 1); }, 2000); return () => { live.current = false; clearInterval(t); onGaze(null); }; }, []);
  useEffect(() => { const key = (e) => { if (e.key !== 'Escape' || e.defaultPrevented) return; if (tie.current) setTying(null); else onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);
  const day = (id) => { if (!times?.get(id)) return ''; try { const m = times.now(id); return m ? times.say(id, m) : ''; } catch { return ''; } };
  const planets = useMemo(() => { const out = new Map(); for (const p of times?.places || []) if (p.kind === 'world' && !times.isAlias(p.id)) out.set(p.universe.id, [...(out.get(p.universe.id) || []), p]); return out; }, [times]);
  const t = q.trim().toLowerCase(), hit = (id) => (t ? (planets.get(id) || []).filter((p) => (p.name || '').toLowerCase().includes(t)) : []), rows = order.filter((u) => !t || (u.name || '').toLowerCase().includes(t) || hit(u.id).length);
  const worlds = (u) => { const all = planets.get(u.id) || []; if (open === u.id) return all; if (!t || (u.name || '').toLowerCase().includes(t)) return []; return hit(u.id); };
  return (
    <section role="dialog" aria-label="The crystal ball" className="absolute bottom-4 right-4 top-16 z-30 flex w-80 flex-col rounded-xl p-3 text-xs shadow-2xl backdrop-blur-md max-sm:left-2 max-sm:right-2 max-sm:top-auto max-sm:h-[52vh] max-sm:w-auto" style={style}>
      <div className="mb-2 flex items-start gap-2"><div className="flex-1"><h2 className="text-sm font-bold">The crystal ball</h2><p className="opacity-70">Every universe you have, and what day it is there.</p></div><button type="button" className="rounded p-1 hover:bg-white/15" aria-label="Step back from the ball" onClick={onClose}><X className="h-4 w-4" /></button></div>
      <label className="mb-1.5 flex items-center gap-2 rounded border border-white/20 px-2 py-1.5"><Search className="h-3.5 w-3.5 opacity-60" /><input autoFocus={!touch} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && rows.length) onVisit(rows[0].id); }} placeholder="Find a universe or planet…" aria-label="Find a universe or planet" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-current placeholder:opacity-50" /></label>
      <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto" onPointerLeave={() => onGaze(null)}>
        {rows.map((u) => { const own = planets.get(u.id) || [], list = worlds(u); return (
          <li key={u.id} data-universe={u.name} style={{ paddingLeft: t ? 0 : Math.min(4, depth.get(u.id)) * 10 }} onPointerEnter={() => onGaze(u.id)} onFocus={() => onGaze(u.id)}>
            <div className="flex items-center rounded hover:bg-white/10">
              <button type="button" className="min-w-0 flex-1 px-2 py-1.5 text-left" title="Go and stand before its door" onClick={() => onVisit(u.id)}><span className="flex items-center gap-1.5 text-[13px] font-medium">{depth.get(u.id) > 0 && <GitBranch className="h-3 w-3 shrink-0 opacity-60" />}<span className="truncate">{u.name || 'Unnamed universe'}</span></span>{times && <span data-day className="block truncate text-amber-200/90">{day(u.id)}</span>}</button>
              {own.length > 0 && <button type="button" className="rounded p-1.5 hover:bg-white/15" aria-expanded={open === u.id} aria-label={`What day it is on the planets of ${u.name || 'this universe'}`} title="What day it is on its planets" onClick={() => setOpen(open === u.id ? null : u.id)}><ChevronDown className={`h-3.5 w-3.5 transition-transform ${open === u.id ? 'rotate-180' : ''}`} /></button>}
              <button type="button" className="rounded p-1.5 hover:bg-white/15" title={`Open ${u.name || 'this universe'}`} aria-label={`Open ${u.name || 'this universe'}`} onClick={() => onOpen(u.id)}><DoorOpen className="h-3.5 w-3.5" /></button>
            </div>
            {list.length > 0 && <ul className="mb-1 ml-3 border-l border-white/20 pl-2">{list.map((p) => <li key={p.id} className="px-1.5 py-1"><span className="block truncate">{p.name}{p.tie ? <Link2 className="ml-1 inline h-3 w-3 opacity-60" aria-label="Tied to another world" /> : null}</span><span className="block truncate opacity-75">{day(p.id)}</span></li>)}</ul>}
          </li>); })}
        {!rows.length && <li className="px-2 py-2 opacity-75">{q ? 'The ball knows no universe or planet of that name.' : 'There are no universes yet. Open one of the shut doors to create the first.'}</li>}
      </ul>
      {failed && <p role="alert" className="py-1.5">The time on your worlds could not be read. <button type="button" className="underline" onClick={load}>Try again</button></p>}
      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/15 pt-2.5">
        {onAsk && order.length > 0 && <button type="button" className={act} title="Ask about the time on any world, or about anything else in your lore" onClick={() => onAsk(open || order[0].id)}><BookHeadphones className="h-3.5 w-3.5" /> Ask the Librarian</button>}
        {times?.places.length > 1 && <button type="button" className={act} title="Set how fast time runs on one world compared with another" onClick={() => setTying({})}><Link2 className="h-3.5 w-3.5" /> Tie two worlds</button>}
        {order.length > 0 && <button type="button" className={act} title="Every world at any date you like" onClick={() => navigate('/multiverse/time')}><Hourglass className="h-3.5 w-3.5" /> Other dates</button>}
      </div>
      {floors > 1 && <div role="group" aria-label="Rise to a floor" className="mt-2 flex flex-wrap items-center gap-1.5"><span className="mr-1 opacity-75">Rise to floor</span>{Array.from({ length: floors }, (_, s) => <button key={s} type="button" className="h-7 min-w-7 rounded-md border px-1.5 hover:bg-white/10" style={{ borderColor: s === storey ? '#ffd24a' : 'rgba(255,255,255,.25)' }} aria-current={s === storey || undefined} aria-label={`Floor ${s + 1}`} onClick={() => onFloor(s)}>{s + 1}</button>)}</div>}
      {tying && times && createPortal(<div role="dialog" aria-modal="true" aria-label="Tie the time of two worlds" className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/60 p-4 pt-[12vh]" onPointerDown={(e) => { if (e.target === e.currentTarget) setTying(null); }}><div className="w-full max-w-2xl"><TieEditor times={times} start={tying} onClose={() => setTying(null)} onSaved={async (done, plan) => { setTying(null); await load(); toast({ title: `${longName(plan.place, plan.times)} now follows ${longName(plan.to, plan.times)}`, action: <button type="button" className="shrink-0 rounded-md border px-2 py-1 text-xs" onClick={async () => { try { await done.undo(); await load(); toast({ title: 'Undone' }); } catch (err) { toast({ title: 'Nothing was undone', description: err?.message, variant: 'destructive' }); } }}>Undo</button> }); }} /></div></div>, document.body)}
    </section>
  );
}
