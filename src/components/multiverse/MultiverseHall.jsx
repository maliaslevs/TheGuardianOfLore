import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, DoorOpen, GitBranch, GitFork, Hourglass, Plus, Search } from 'lucide-react';
import BackLink from '@/components/BackLink';
import LoadingTale from '@/components/LoadingTale';
import { btn, panel } from '@/components/room/RoomFrame';
import WalkAs, { useEyesKey, useWalkAs } from '@/components/room/WalkAs';
import { DETAIL } from '@/components/DetailSetting';
import { getDetail, plainerThan, setDetail } from '@/lib/detailSetting';
import { still, useStill } from '@/lib/motion';
import { createWalker } from '@/lib/character/walker';
import { startRoom } from '@/lib/room/engine';
import { createHall, nowhere } from '@/lib/multiverse/hall';
import { familyOrder } from '@/lib/multiverse/slots';
import { formatUniversalStardate } from '@/lib/universalStardate';
import { toast } from '@/components/ui/use-toast';

const LAST = 'gol-hall-door'; // the door you went through, so that you come back out of it
const recall = () => { try { const id = sessionStorage.getItem(LAST); sessionStorage.removeItem(LAST); return id; } catch { return null; } };
export const rememberDoor = (id) => { try { sessionStorage.setItem(LAST, id); } catch { /* storage unavailable */ } };
const stardate = (u) => (u.branch_stardate === undefined || u.branch_stardate === null ? '' : formatUniversalStardate(u.branch_stardate, u));
const solid = { ...panel, background: 'rgba(8,14,24,0.93)' }, plain = 'rounded-md border border-white/30 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10';

// The multiverse as a place: a round hall with a door for every universe (see lib/multiverse/hall.js).
// Made anew, by a new key, when the universes or the 3D detail change.
export default function MultiverseHall({ universes, onBranch, onClassic, onNoGraphics }) {
  const navigate = useNavigate(), canvas = useRef(null), room = useRef(null), act = useRef({}), turn = useRef(0);
  const [ready, setReady] = useState(false), [hover, setHover] = useState(null), [near, setNear] = useState(null), [storey, setStorey] = useState(0), [leaving, setLeaving] = useState(false), [hint, setHint] = useState(true), [heavy, setHeavy] = useState(null), [list, setList] = useState(false), [q, setQ] = useState(''), box = useRef(null);
  const calm = useStill(), as = useWalkAs(), asNow = useRef(as); asNow.current = as; useEyesKey(as, ready);
  const order = useMemo(() => familyOrder(universes), [universes]), byId = useMemo(() => new Map(universes.map((u) => [u.id, u])), [universes]);
  const depth = useMemo(() => { const out = new Map(); for (const u of order) out.set(u.id, out.has(u.parent_universe_id) ? out.get(u.parent_universe_id) + 1 : 0); return out; }, [order]);
  const branches = [...depth.values()].filter(Boolean).length, used = room.current?.ship.used || 1, touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  // ── going about ── each new wish puts an end to the one before
  const ride = async (s, mine) => { // to the disc in the middle, and up or down with it
    const r = room.current; if (r.ship.storey === s) return true;
    if (!r.ship.storey) { const me = r.state(); if (Math.hypot(me.x, me.z) > 1) { if (!(await r.go({ x: 0, z: 0.6, yaw: me.yaw, pitch: 0.05 }, 1000)) || turn.current !== mine) return false; } }
    r.ship.rideTo(s); setStorey(s); while (room.current === r && r.ship.lifting) { await new Promise((f) => setTimeout(f, 40)); if (turn.current !== mine) return false; } return room.current === r;
  };
  const visit = async (id) => { const r = room.current, spot = r?.ship.spot(id); if (!spot) return false; const mine = ++turn.current; setHint(false); setList(false); if (!(await ride(spot.s, mine))) return false; return (await r.go(r.ship.pose(id), 1300)) && turn.current === mine; };
  const enter = async (id) => {
    const r = room.current; if (!r || leaving) return; const to = id === 'exit' ? '/' : id.startsWith('new:') ? '/?new=1' : `/universe/${id.slice(2)}`; const spot = r.ship.spot(id); if (r.ship.storey !== spot?.s && !(await visit(id))) return;
    turn.current++; setLeaving(true); if (id.startsWith('u:')) { rememberDoor(id.slice(2)); r.go(r.ship.through(id), 1000); } setTimeout(() => navigate(to), still() ? 150 : id.startsWith('u:') ? 850 : 350);
  };
  const go = async (s) => { const mine = ++turn.current, r = room.current; setHint(false); if (await ride(s, mine)) r.go({ x: 0, z: s ? 0.9 : r.ship.home.z, yaw: 0, pitch: s ? 0.03 : 0.14 }, 900); };
  act.current = { enter, pick: (t) => { const id = t?.station; if (!id || leaving) return; if (near === id) enter(id); else visit(id); } };

  useEffect(() => {
    let r, watch;
    try {
      const ship = createHall({ universes, stardate }); try { r = startRoom(canvas.current, { room: ship, outside: nowhere(), onHover: (t) => setHover(t?.station || null), onPick: (t) => act.current.pick(t), onMove: () => { turn.current++; setHint(false); }, onHeavy: () => setHeavy(plainerThan()), still: still() }); } catch (err) { ship.dispose(); throw err; }
      const last = recall(), at = last && ship.begin(`u:${last}`); if (at) { Object.assign(r.me, at); setStorey(ship.storey); }
      ship.onArrive = (id) => act.current.enter(id); room.current = r; if (import.meta.env.DEV) window.__room = r;
      watch = setInterval(() => setNear(r.ship.near(r.me)?.id || null), 180); setReady(true);
    } catch (err) { console.error(err); onNoGraphics?.(err); return undefined; }
    return () => { clearInterval(watch); turn.current++; room.current = null; r.stop(); };
  }, []);
  useEffect(() => { room.current?.setStill(calm); }, [calm, ready]);
  useEffect(() => { const r = room.current; if (!r || !ready) return undefined; r.walkAs(as.a ? (parent) => createWalker({ parent, a: asNow.current.a, assets: asNow.current.assets, onReady: () => room.current?.stirred(), onFail: (why) => toast({ title: asNow.current.name, description: why }) }) : null); return () => { if (room.current === r) r.walkAs(null); }; }, [ready, as.look, !!as.a]);
  useEffect(() => { room.current?.follow(as.behind); }, [as.behind, ready]);
  useEffect(() => { // Enter and E go through the door before you
    const key = (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || e.target?.closest?.('button, a, input, textarea, select, [contenteditable="true"], [role="dialog"]')) return; if ((e.key === 'Enter' || e.key.toLowerCase() === 'e') && near) { e.preventDefault(); act.current.enter(near); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [near]);
  useEffect(() => { if (!list) return undefined; const away = (e) => { if (!box.current?.contains(e.target)) setList(false); }, key = (e) => { if (e.key === 'Escape') { setList(false); box.current?.querySelector('button')?.focus(); } }; window.addEventListener('pointerdown', away, true); window.addEventListener('keydown', key); return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); }; }, [list]);

  const about = (id) => { // what a door is, in words
    if (!id) return null; if (id === 'exit') return { title: 'The way out', text: 'Back to your list of universes.', go: 'Leave the hall', icon: DoorOpen }; if (id.startsWith('new:')) return { title: 'An unopened door', text: 'Nothing is behind it yet. Create a universe, and it gets a door here.', go: 'Create a universe', icon: Plus };
    const u = byId.get(id.slice(2)); if (!u) return null; const p = u.parent_universe_id !== u.id && byId.get(u.parent_universe_id), kids = universes.filter((x) => x.parent_universe_id === u.id && x.id !== u.id).length; return { u, title: u.name || 'Unnamed universe', text: u.description || '', from: p ? `Branched from ${p.name || 'another universe'}${stardate(u) ? ` at ${stardate(u)}` : ''}` : '', kids: kids ? `${kids} ${kids === 1 ? 'universe has' : 'universes have'} branched from it` : '', go: 'Step through', icon: DoorOpen };
  };
  const shown = about(near), over = hover && hover !== near ? about(hover) : null, t = q.trim().toLowerCase(), rows = order.filter((u) => !t || (u.name || '').toLowerCase().includes(t)), Icon = shown?.icon;
  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <canvas ref={canvas} role="img" aria-label={`A round hall with ${universes.length} open ${universes.length === 1 ? 'door' : 'doors'}, one for each universe. Every one of them is also in the list under Find a universe.`} className="block h-full w-full touch-none" style={{ cursor: 'grab' }} />

      <div className="absolute left-4 top-4 max-w-[60vw] md:left-5 md:max-w-[34vw]" style={{ textShadow: '0 1px 8px rgba(0,0,0,.9)' }}>
        <BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-xs opacity-80 hover:opacity-100" />
        <h1 className="mt-1 text-lg font-bold md:text-2xl">Multiverse</h1><p className="text-xs opacity-85">{universes.length} {universes.length === 1 ? 'universe' : 'universes'}{branches ? `, ${branches} of them ${branches === 1 ? 'a branch' : 'branches'}` : ''}</p>
      </div>

      <div className="absolute right-4 top-4 flex max-w-[calc(100vw-2rem)] flex-wrap justify-end gap-2 max-sm:top-24">
        <div className="relative" ref={box}>
          <button type="button" className={btn} style={panel} aria-expanded={list} onClick={() => setList(!list)}><Search className="h-3.5 w-3.5" /> <span>Find<span className="max-sm:sr-only"> a universe</span></span></button>
          {list && (
            <div className="absolute right-0 top-11 z-20 flex max-h-[min(66vh,30rem)] w-72 flex-col rounded-lg p-1.5 text-left shadow-2xl max-sm:fixed max-sm:inset-x-3 max-sm:top-40 max-sm:w-auto" style={solid}>
              <label className="mb-1 flex items-center gap-2 rounded border border-white/20 px-2 py-1.5"><Search className="h-3.5 w-3.5 opacity-60" /><input autoFocus={!touch} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && rows.length) visit(`u:${rows[0].id}`); }} placeholder="Search by name…" aria-label="Search universes by name" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-current placeholder:opacity-50" /></label>
              <div className="min-h-0 overflow-y-auto">
                {rows.map((u) => <div key={u.id} className="flex items-center rounded hover:bg-white/10" style={{ paddingLeft: t ? 0 : Math.min(4, depth.get(u.id)) * 12 }}><button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 py-1.5 text-left text-xs" title="Go and stand before its door" onClick={() => visit(`u:${u.id}`)}>{depth.get(u.id) > 0 && <GitBranch className="h-3 w-3 shrink-0 opacity-60" />}<span className="truncate">{u.name || 'Unnamed universe'}</span></button><button type="button" className="rounded p-1.5 hover:bg-white/15" title={`Open ${u.name || 'this universe'}`} aria-label={`Open ${u.name || 'this universe'}`} onClick={() => { setLeaving(true); rememberDoor(u.id); navigate(`/universe/${u.id}`); }}><DoorOpen className="h-3.5 w-3.5" /></button></div>)}
                {!rows.length && <p className="px-2.5 py-2 text-xs opacity-75">{q ? 'No universe has that name.' : 'There are no universes yet.'}</p>}
              </div>
            </div>
          )}
        </div>
        <button type="button" className={btn} style={panel} onClick={() => navigate('/?new=1')} title="Create a universe"><Plus className="h-3.5 w-3.5" /> New universe</button>
        <button type="button" className={btn} style={panel} onClick={() => navigate('/multiverse/time')} title="What day it is on every world, and how fast time runs there"><Hourglass className="h-3.5 w-3.5" /> <span className="max-sm:sr-only">Time across worlds</span></button>
        <WalkAs as={as} btn={btn} style={panel} />
        <button type="button" className={btn} style={panel} onClick={onClassic} title="The branching map of your universes. The app remembers your choice."><GitFork className="h-3.5 w-3.5" /> <span className="max-sm:sr-only">Branch map</span></button>
      </div>

      {used > 1 && ready && (
        <div className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-xl p-2 text-xs" style={panel} role="group" aria-label="Floors of the hall">
          <button type="button" className="rounded p-2 hover:bg-white/15 disabled:opacity-30" disabled={storey >= used - 1} onClick={() => go(storey + 1)} aria-label="Up one floor" title="Up one floor"><ArrowUp className="h-4 w-4" /></button>
          <span aria-live="polite" className="whitespace-nowrap text-center">Floor {storey + 1}<br /><span className="opacity-70">of {used}</span></span>
          <button type="button" className="rounded p-2 hover:bg-white/15 disabled:opacity-30" disabled={storey <= 0} onClick={() => go(storey - 1)} aria-label="Down one floor" title="Down one floor"><ArrowDown className="h-4 w-4" /></button>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-6 left-1/2 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2 text-center">
        {over && <div className="rounded-lg px-4 py-2 backdrop-blur-md" style={panel}><p className="text-sm font-bold">{over.title}</p>{(over.from || !over.u) && <p className="text-xs opacity-75">{over.from || over.text}</p>}</div>}
        {shown && !leaving && (
          <section aria-label={shown.title} className="pointer-events-auto max-w-md rounded-xl px-5 py-3 backdrop-blur-md" style={panel}>
            <h2 className="text-base font-bold">{shown.title}</h2>
            {shown.text && <p className="mt-0.5 line-clamp-2 text-xs opacity-85">{shown.text}</p>}{shown.from && <p className="mt-1 text-xs text-amber-200">{shown.from}</p>}{shown.kids && <p className="mt-0.5 text-xs text-amber-200">{shown.kids}</p>}
            <div className="mt-2 flex flex-wrap justify-center gap-2"><button type="button" className={`${plain} flex items-center gap-1.5`} style={{ borderColor: '#ffd24a' }} onClick={() => enter(near)}><Icon className="h-3.5 w-3.5" /> {shown.go}</button>{shown.u && <button type="button" className={`${plain} flex items-center gap-1.5`} onClick={() => { rememberDoor(shown.u.id); onBranch(shown.u); }} title="Begin another universe from this one, which goes its own way"><GitBranch className="h-3.5 w-3.5" /> Branch</button>}</div>
          </section>
        )}
        {hint && ready && !shown && !over && <p className="rounded-full px-4 py-2 text-xs backdrop-blur-md" style={panel}>{touch ? 'Drag to look · tap a door to go to it, and again to step through' : 'Drag to look around · click a door to go to it, and again to step through · W A S D to walk'}</p>}
      </div>

      {heavy && ready && !leaving && (
        <div role="status" className="absolute left-1/2 top-20 z-20 flex w-max max-w-[90vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs" style={solid}>
          <span>The hall is slow on this device at {DETAIL[getDetail()][0]} detail.</span>
          <button type="button" className={plain} onClick={() => setDetail(heavy)}>Use {DETAIL[heavy][0]}</button><button type="button" className={plain} onClick={() => { setHeavy(null); setDetail(getDetail(), true); }}>Keep it as it is</button>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 z-50 transition-opacity duration-700" style={{ opacity: leaving || !ready ? 1 : 0, background: '#000' }} />
      {!ready && <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center"><LoadingTale /></div>}
    </div>
  );
}
