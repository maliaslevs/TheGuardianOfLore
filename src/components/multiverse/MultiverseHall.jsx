import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Armchair, ArrowDown, ArrowUp, DoorOpen, LibraryBig, Paintbrush, Palette, PersonStanding, Plus, Settings, Sparkles } from 'lucide-react';
import BackLink from '@/components/BackLink';
import LoadingTale from '@/components/LoadingTale';
import LoreLibrarian from '@/components/LoreLibrarian';
import { btn, panel } from '@/components/room/RoomFrame';
import DecorPanel from '@/components/room/DecorPanel';
import { EditTabs } from '@/components/room/EditHead';
import PaintPanel from '@/components/room/PaintPanel';
import UseBar from '@/components/room/UseBar';
import MyHands from '@/components/room/MyHands';
import { useEyesKey, useWalkAs, WalkAsHere } from '@/components/room/WalkAs';
import { DETAIL } from '@/components/DetailSetting';
import { useAIEnabled } from '@/lib/aiSettings';
import { getDetail, plainerThan, setDetail } from '@/lib/detailSetting';
import { ensureFont } from '@/lib/fonts';
import { still, useStill } from '@/lib/motion';
import { createWalker } from '@/lib/character/walker';
import useKept from '@/hooks/useKept';
import useMapSettings from '@/hooks/useMapSettings';
import usePeople from '@/hooks/usePeople';
import useCreatures from '@/hooks/useCreatures';
import BallPanel from './BallPanel';
import DoorMenu from './DoorMenu';
import HallSettings from './HallSettings';
import PortalPanel from './PortalPanel';
import RoomMapViewer from '@/components/room/RoomMapViewer';
import { tableOpt } from '@/lib/room/decor/mapTable';
import { hallTools } from '@/lib/multiverse/tools';
import { base44 } from '@/api/base44Client';
import { startRoom } from '@/lib/room/engine';
import { createDecor, nameOf } from '@/lib/room/decor';
import { createSurfaces } from '@/lib/room/surfaces';
import { createUsing, sayUse } from '@/lib/room/use';
import { HANDS } from '@/lib/room/use/hands';
import { createHall, nowhere } from '@/lib/multiverse/hall';
import { designOf, HALL_KEY, openFurniture, packFurniture } from '@/lib/multiverse/furnish';
import { doorKey, lookOf } from '@/lib/multiverse/looks';
import { RECORDS_NAME, recallDoor, rememberDoor } from '@/lib/multiverse/records';
import { familyOrder } from '@/lib/multiverse/slots';
import { formatUniversalStardate } from '@/lib/universalStardate';
import { toast } from '@/components/ui/use-toast';

const stardate = (u) => (u.branch_stardate === undefined || u.branch_stardate === null ? '' : formatUniversalStardate(u.branch_stardate, u));
const solid = { ...panel, background: 'rgba(8,14,24,0.93)' }, NONE = [], NO_HOME = {}, plain = 'rounded-md border border-white/30 px-2.5 py-1.5 text-xs font-medium hover:bg-white/10';

// The multiverse as a place: a round hall with a door for every universe (see lib/multiverse/hall.js).
// Made anew, by a new key, when the universes or the 3D detail change.
//   onChanged(id, patch): something of a universe was changed and is kept
export default function MultiverseHall({ universes, onBranch, onChanged, onClassic, onNoGraphics }) {
  const navigate = useNavigate(), canvas = useRef(null), room = useRef(null), act = useRef({}), turn = useRef(0);
  const [ready, setReady] = useState(false), [hover, setHover] = useState(null), [near, setNear] = useState(null), [storey, setStorey] = useState(0), [up, setUp] = useState(true), [leaving, setLeaving] = useState(false), [hint, setHint] = useState(true), [heavy, setHeavy] = useState(null);
  const [menu, setMenu] = useState(null), [gazing, setGazing] = useState(false), [asking, setAsking] = useState(false), [viewing, setViewing] = useState(null), [bad, setBad] = useState(null), ai = useAIEnabled(); // at the crystal ball · the Librarian was called by a piece of furniture · the one whose view is being changed, and one whose 3D scene can't be opened
  const [look, setLook] = useKept('multiverse_hall', null), lookNow = useRef(look); lookNow.current = look;
  // furnishing: the same tools as in the rooms
  const [edit, setEdit] = useState(null), editing = useRef(edit), tabMoved = useRef(false), [first, setFirst] = useState(null), [piece, setPiece] = useState(null), [surface, setSurface] = useState(null), logs = useRef({ decor: { past: { current: [] }, future: { current: [] }, items: null }, paint: { past: [], future: [] } }).current;
  const [stock, setStock] = useKept('multiverse_furniture', null), { items, skin } = useMemo(() => openFurniture(stock), [stock]), design = useMemo(() => designOf(look, skin), [look, skin]), [people, turned] = usePeople(edit === 'decorate' || edit === 'people' || items.some((x) => x.k === 'person' || x.k === 'creature')), pets = useCreatures(items, edit === 'people', null), myHands = useMapSettings().kept?.hands;
  const tools = useMemo(() => hallTools(ai), [ai]), [map, setMap] = useState(null), mapNow = useRef(null); mapNow.current = map; // what furniture can open here · the map that is open
  const [use, setUse] = useState(null), [hands, setHands] = useState(false), dark = useRef(null);
  const toEdit = (tab, id = null) => { if (tab !== editing.current || id) { setFirst(id); setPiece(null); setSurface(null); } editing.current = tab; setEdit(tab); if (tab) { setGazing(false); setViewing(null); setHint(false); room.current?.using.stop(); } };
  const furnish = (list, paint) => { const packed = packFurniture(list, paint || skin); if (!packed) return false; setStock(packed); if (paint) logs.paint.past.length = logs.paint.future.length = 0; return true; };
  const calm = useStill(), as = useWalkAs(), asNow = useRef(as); asNow.current = as; useEyesKey(as, ready && (!edit || edit === 'room'));
  const order = useMemo(() => familyOrder(universes), [universes]), byId = useMemo(() => new Map(universes.map((u) => [u.id, u])), [universes]);
  const depth = useMemo(() => { const out = new Map(); for (const u of order) out.set(u.id, out.has(u.parent_universe_id) ? out.get(u.parent_universe_id) + 1 : 0); return out; }, [order]);
  const branches = [...depth.values()].filter(Boolean).length, floors = room.current?.ship.floors || 1, touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  // with AI on, the crystal ball speaks as the Lore Librarian, about one universe at a time; it always finds any of them
  const [side1, setSide1] = useState(null), finding = !ai || !!side1, setFinding = setSide1, [thinking, setThinking] = useState(false), [askedOf, setAskedOf] = useState(null), likely = useMemo(() => { const last = recallDoor(); return byId.has(last) ? last : [...order].sort((a, b) => String(b.updated_date || b.created_date || '').localeCompare(String(a.updated_date || a.created_date || '')))[0]?.id; }, [order, byId]), askingOf = byId.has(askedOf) ? askedOf : likely;
  const hush = () => { setGazing(false); setAsking(false); room.current?.ship.highlight(null); };
  useEffect(() => { const r = room.current; if (!r || !ready) return; r.ship.gaze(gazing && !finding && ai && !thinking ? askingOf : null); }, [gazing, finding, thinking, askingOf, ai, ready]);
  useEffect(() => { if (!gazing || finding) return undefined; const key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) hush(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [gazing, finding]);

  // ── going about ── each new wish puts an end to the one before
  const ride = async (s, mine) => { // by the disc in the middle, that goes up and down
    const r = room.current; if (!r.ship.aboard && !r.ship.climbing && r.ship.storey === s) return true;
    if (!r.ship.aboard) { if (r.ship.storey || r.ship.climbing) r.ship.board(r.me); const me = r.state(); if (Math.hypot(me.x, me.z) > 1.22) { if (!(await r.go(r.ship.round(r.me, { x: 0, z: 1.05, yaw: 0, pitch: 0.05 }), 1000)) || turn.current !== mine) return false; } r.ship.board(r.me); }
    r.ship.rideTo(s); setStorey(s); while (room.current === r && r.ship.lifting) { await new Promise((f) => setTimeout(f, 40)); if (turn.current !== mine) return false; } return room.current === r;
  };
  const climb = async (id) => { // up or down the stairs, on foot
    const r = room.current, c = r?.ship.spot(id); if (!c) return; const mine = ++turn.current; setHint(false); setGazing(false);
    if (r.ship.aboard) { const s = r.ship.storey, by = s === c.s || s === c.s + 1; if (!by && (!(await ride(0, mine)) || c.s)) return; if (by && (!(await r.go(r.ship.round(r.me, r.ship.shore(id)), 1500)) || turn.current !== mine)) return; await new Promise((f) => setTimeout(f, 60)); if (r.ship.aboard) return; }
    else if (!r.ship.climbing && r.ship.storey !== c.s && r.ship.storey !== c.s + 1) return;
    const w = r.ship.climb(id, r.me); await r.go(w, w.ms);
  };
  const consult = async () => { // up to the crystal ball; upstairs it comes to you, and takes you down
    const r = room.current; if (!r || leaving) return; const mine = ++turn.current; setHint(false); setViewing(null); if (r.ship.storey && !r.ship.aboard && !(await ride(0, mine))) return; if (r.ship.climbing) return; const w = r.ship.toBall(r.state(), window.innerWidth < 640); if ((await r.go(w.to, w.ms)) && turn.current === mine) { setGazing(true); r.ship.highlight('ball'); }
  };
  const visit = async (id) => {
    if (id === 'ball') { consult(); return false; } const r = room.current, spot = r?.ship.spot(id); if (!spot) return false; if (id.startsWith('stairs:')) { climb(id); return false; } const mine = ++turn.current; setHint(false); setGazing(false);
    if (!(await ride(spot.s, mine))) return false; const w = r.ship.walking ? r.ship.walk(id, r.me) : { to: r.ship.round(r.me, r.ship.pose(id)), ms: 1300 }; return (await r.go(w.to, w.ms)) && turn.current === mine;
  };
  const openPage = (to) => { // and one comes back to the same spot
    const r = room.current; if (!r || leaving) return; turn.current++; setLeaving(true); const me = r.state(); rememberDoor(JSON.stringify({ s: r.ship.aboard ? 0 : r.ship.storey, x: r.ship.aboard ? 0 : me.x, z: r.ship.aboard ? r.ship.home.z : me.z, yaw: me.yaw, pitch: me.pitch })); setTimeout(() => navigate(to), still() ? 150 : 350);
  };
  const enter = async (id) => {
    const r = room.current; if (!r || leaving) return; if (id.startsWith('stairs:')) { climb(id); return; } if (id === 'ball') { consult(); return; } if (id === 'library') { openPage('/multiversal'); return; } const to = id === 'exit' ? '/' : id.startsWith('new:') ? '/?new=1' : `/universe/${id.slice(2)}`; const spot = r.ship.spot(id); if (r.ship.storey !== spot?.s && !(await visit(id))) return;
    turn.current++; setLeaving(true); if (id.startsWith('u:')) rememberDoor(id.slice(2)); if (id.startsWith('u:') || id === 'exit') r.go(r.ship.through(id), 1000); setTimeout(() => navigate(to, { state: { hall: true } }), still() ? 150 : id.startsWith('new:') ? 350 : 850); // (hall: into the control room, whatever was looked at last)
  };
  const walkThrough = async (id) => { if (near === id || id === 'library' || id === 'ball' || id.startsWith('stairs:')) { enter(id); return; } if (await visit(id)) act.current.enter(id); }; // up to a door and through it
  const viewDoor = async (id) => { if (near === `u:${id}` || await visit(`u:${id}`)) { setNear(`u:${id}`); setViewing(id); } };
  const go = async (s) => { const mine = ++turn.current, r = room.current; setHint(false); setGazing(false); if (await ride(s, mine)) r.go(r.ship.round(r.me, { x: 0, z: s ? 1.05 : r.ship.home.z, yaw: 0, pitch: s ? 0.03 : 0.14 }), 900); };
  // what a piece of furniture opens: a part of the Multiversal Library, a map, or somebody's lore card
  const opens = (id) => { const D = room.current?.decor, l = D?.linkOf(id), it = l && D.item(id); if (!l) return null; if (l.role) return { tool: tools.find((x) => x.role === l.role) }; if (l.map) return { map: { id: l.map, src: it.k === 'picture' ? it.src : '' } }; if (l.table) return { table: l.table, it }; if (l.person || (l.special && it.lo)) return { card: l.person || it.lo }; return null; };
  const openPiece = async (t, o) => {
    if (o.table) { const s = t.sheet || o.table[0]; if (!s) { toEdit('decorate', t.piece); return; } setMap({ id: s.m, floor: s.fl || '', spot: s.spot || null, look: tableOpt(o.it, 'pp'), font: o.it.ft }); return; }
    if (o.map) { setMap(o.map); return; } if (o.tool?.act === 'librarian') { setGazing(false); setAsking(true); return; } if (o.tool) { openPage(o.tool.to); return; }
    const e = typeof o.card === 'string' ? await base44.entities.LoreEntry.get(o.card).catch(() => null) : o.card; if (e?.world_id) openPage(`/world/${e.world_id}/lore/${e.id}`); else toast({ title: 'This lore card is no longer there' });
  };
  // a colour for one closed door, or none: the same as the others again
  const dyeDoor = (id, hue) => setLook((was) => { const each = { ...(was?.each || {}) }; if (hue) each[doorKey(id)] = hue; else delete each[doorKey(id)]; return { ...(was || {}), theme: lookOf(was).theme, each }; });
  const flick = (id) => { const list = room.current?.decor.flick(id); if (list) furnish(list); }; act.flick = flick;
  act.current = { enter, pick: (t) => { if (t?.piece && !leaving) { const D = room.current?.decor, o = opens(t.piece); setHint(false); setGazing(false); if (o) { room.current.using.stop(); openPiece(t, o); return; } if (D?.purpose(t.piece)) room.current.using.pick(t.piece, { at: t.at, name: nameOf(D.item(t.piece)) }); else flick(t.piece); return; } const id = t?.station; if (!id || leaving) return; room.current?.using.stop(); walkThrough(id); }, menu: (t, at) => { if (leaving || editing.current) return; setHint(false); if (t?.station && about(t.station)) setMenu({ id: t.station, ...at }); } };

  useEffect(() => {
    let r, watch;
    try {
      const ship = createHall({ universes, stardate, look: lookNow.current }); try { r = startRoom(canvas.current, { room: ship, outside: nowhere(), onHover: (t) => setHover(t?.piece ? { piece: t.piece, sheet: t.sheet } : t?.station || null), onPick: (t) => act.current.pick(t), onMenu: (t, at) => act.current.menu(t, at), onMove: () => { turn.current++; setHint(false); }, onHeavy: () => setHeavy(plainerThan()), still: still() }); } catch (err) { ship.dispose(); throw err; }
      const last = recallDoor(); let spot = null; if (last?.startsWith('{')) try { spot = JSON.parse(last); } catch { /* not a place */ } const at = last && ship.begin(spot || `u:${last}`); if (at) { Object.assign(r.me, at); setStorey(ship.storey); }
      r.decor = createDecor({ room: r, theme: 'tower', look: HALL_KEY, scope: 'multiverse' }); r.surfaces = createSurfaces({ room: r, look: HALL_KEY, within: r.decor.root, nameOf: (id) => { const it = r.decor.item(id); return it && nameOf(it); } });
      r.using = createUsing({ room: r, onChange: (v) => { setUse(v.on ? v : null); if (!v.on) setHands(false); }, onFlick: (id) => act.flick(id), onDark: (k, hue = '#000') => { if (dark.current) { dark.current.style.opacity = k; dark.current.style.background = hue; } }, isNight: () => true, still: still() });
      ship.onBad = (id) => setBad(id); ship.onArrive = (id) => act.current.enter(id); room.current = r; if (import.meta.env.DEV) window.__room = r;
      watch = setInterval(() => { if (Math.hypot(r.me.x, r.me.z) > 2.2) setGazing(false); setNear(r.ship.near(r.me)?.id || null); setUp(r.ship.climbing || r.ship.near(r.me)?.turn ? r.ship.upFrom(r.ship.near(r.me).id) : true); if (!r.ship.lifting) setStorey(r.ship.storey); }, 180); setReady(true);
    } catch (err) { console.error(err); onNoGraphics?.(err); return undefined; }
    return () => { clearInterval(watch); turn.current++; room.current = null; r.stop(); };
  }, []);
  useEffect(() => { const r = room.current; if (!r || !ready) return; r.ship.setLook(look); r.shine?.stale(); }, [look, ready]);
  useEffect(() => { room.current?.setStill(calm); }, [calm, ready]);
  useEffect(() => { const r = room.current; if (!r || !ready) return undefined; r.walkAs(as.a ? (parent) => createWalker({ parent, a: asNow.current.a, assets: asNow.current.assets, onReady: () => room.current?.stirred(), onFail: (why) => toast({ title: asNow.current.name, description: why }) }) : null); return () => { if (room.current === r) r.walkAs(null); }; }, [ready, as.look, !!as.a]);
  useEffect(() => { room.current?.follow(as.behind && !gazing && (!edit || edit === 'room')); }, [as.behind, edit, gazing, ready]);
  useEffect(() => {
    const r = room.current; if (!r) return undefined; let live = true; const put = () => r.decor.set(items, design); put(); r.surfaces.set(design); r.surfaces.fresh();
    const fonts = items.map((x) => x.ft).filter(Boolean); if (fonts.length) Promise.all(fonts.map(ensureFont)).then(() => { if (live) put(); }); return () => { live = false; };
  }, [items, design, ready]);
  useEffect(() => { room.current?.decor.tell(tools, NONE); }, [tools, ready]);
  useEffect(() => { room.current?.decor.folk(); }, [turned, pets, ready]);
  useEffect(() => { room.current?.using.dress({ ...HANDS, ...myHands }); }, [myHands, ready]);
  useEffect(() => { const dress = (e) => room.current?.using.dress(e.detail), key = (e) => { const u = room.current?.using; if (e.key === 'Escape' && u?.active() && !editing.current && !e.defaultPrevented) { e.preventDefault(); u.leave(); } }; window.addEventListener('gol-hands', dress); window.addEventListener('keydown', key); return () => { window.removeEventListener('gol-hands', dress); window.removeEventListener('keydown', key); }; }, []);
  useEffect(() => { if (viewing && near !== `u:${viewing}`) setViewing(null); }, [near, viewing]);
  useEffect(() => { // Enter and E go through the door before you
    const key = (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || e.target?.closest?.('button, a, input, textarea, select, [contenteditable="true"], [role="dialog"]') || e.target?.closest?.('[role="menu"]') || editing.current || mapNow.current) return; if ((e.key.toLowerCase() === 'm' || e.key === 'ContextMenu') && near) { e.preventDefault(); act.current.menu({ station: near }, { x: window.innerWidth / 2, y: window.innerHeight * 0.45 }); return; } if (e.key.toLowerCase() === 'e' && !near) { const t = room.current?.ahead(); if (t?.piece) { e.preventDefault(); act.current.pick(t); } return; } if ((e.key === 'Enter' || e.key.toLowerCase() === 'e') && near) { e.preventDefault(); act.current.enter(near); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [near]);

  const about = (id) => { // what a door is, in words
    if (!id) return null; if (id.piece) { const D = room.current?.decor, it = D?.item(id.piece), does = it && D.purpose(id.piece), lamp = it && D.lamp(id.piece), o = it && opens(id.piece); if (o) return { title: o.table && id.sheet?.name ? id.sheet.name : nameOf(it), text: o.table ? (o.table.length ? 'Click a map to look closer, or to travel' : 'No map on it yet. Click to choose one') : o.map ? 'Click to look at the map' : o.card ? `Click to open ${typeof o.card === 'string' && !it.who ? 'its' : 'their'} lore card` : o.tool?.act ? 'Click to ask the Lore Librarian' : `Click to open: ${o.tool.title}` }; return it ? { title: nameOf(it), text: does && !(does.do === 'light' && lamp?.click) ? `Click to ${sayUse(does)}` : lamp?.click ? 'Click to light it, or put it out' : '' } : null; } if (id === 'ball') return { title: 'The crystal ball', text: 'Ask it anything about your lore. It finds any universe, and knows what day it is on every world.', go: 'Look into it', icon: Sparkles }; if (id === 'library') return { title: 'Multiversal Library', text: 'The bookcases hold the lore of all your universes together.', go: 'Open the library', icon: LibraryBig }; if (id === 'exit') return { title: 'The magic mirror', text: 'The way out, back to your list of universes.', go: 'Step through the mirror', icon: DoorOpen }; if (id.startsWith('stairs:')) { const c = room.current?.ship.spot(id), to = up ? c?.s + 2 : c?.s + 1; return { title: up ? 'Stairs up' : 'Stairs down', text: to === 1 ? 'To the ground floor.' : `To floor ${to}.`, go: up ? 'Climb the stairs' : 'Go down', icon: up ? ArrowUp : ArrowDown }; } if (id.startsWith('new:')) return { title: 'An unopened door', text: 'Nothing is behind it yet. Create a universe, and it gets a door here.', go: 'Create a universe', icon: Plus };
    const u = byId.get(id.slice(2)); if (!u) return null; const p = u.parent_universe_id !== u.id && byId.get(u.parent_universe_id), kids = universes.filter((x) => x.parent_universe_id === u.id && x.id !== u.id).length; return { u, title: u.name || 'Unnamed universe', text: u.description || '', from: p ? `Branched from ${p.name || 'another universe'}${stardate(u) ? ` at ${stardate(u)}` : ''}` : '', kids: kids ? `${kids} ${kids === 1 ? 'universe has' : 'universes have'} branched from it` : '', go: 'Step through', icon: DoorOpen };
  };
  const shown = about(near), over = hover && !menu ? about(hover) : null, dockStyle = { ...panel, background: 'rgba(8,14,24,0.93)' }, whose = NO_HOME, casting = edit === 'people', decorating = edit === 'decorate' || casting, dock = edit || gazing || asking || viewing;
  const tabs = [['decorate', 'Furnish', Armchair, 'Put furniture, plants, pictures and your own 3D models in the hall'], ['people', 'Characters & creatures', PersonStanding, 'Put your characters in the hall, sit them down and pose them, and let your creatures live in it'], ['paint', 'Paint', Paintbrush, 'Change the colour, pattern and shine of the furniture'], ['room', 'Hall', Palette, 'Themes and colours, who you walk about as, and the branch map']];
  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <canvas ref={canvas} role="img" aria-label={`A round hall with ${universes.length} open ${universes.length === 1 ? 'door' : 'doors'}, one for each universe. The crystal ball in the middle lists every one of them.`} className="block h-full w-full touch-none" style={{ cursor: 'grab' }} />

      <div className="absolute left-4 top-4 max-w-[60vw] md:left-5 md:max-w-[34vw]" style={{ textShadow: '0 1px 8px rgba(0,0,0,.9)' }}>
        <BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-xs opacity-80 hover:opacity-100" />
        <h1 className="mt-1 text-lg font-bold md:text-2xl">{RECORDS_NAME}</h1><p className="text-xs opacity-85">{universes.length} {universes.length === 1 ? 'universe' : 'universes'}{branches ? `, ${branches} of them ${branches === 1 ? 'a branch' : 'branches'}` : ''}</p>
      </div>

      <div className="absolute right-4 top-4 flex gap-2" inert={!ready ? '' : undefined}>
        <button type="button" className={`${btn} sr-only focus:not-sr-only`} style={panel} onClick={consult}>Look into the crystal ball: {ai ? 'ask about your lore, ' : ''}find a universe, and see what day it is on every world</button>
        <button type="button" className={btn} style={edit ? { ...panel, border: '1px solid #ffd24a' } : panel} aria-expanded={!!edit} onClick={() => toEdit(edit ? null : 'room')} title="Furnish the hall, change its colours, and choose who you walk about as"><Settings className="h-3.5 w-3.5" /> Edit hall</button>
      </div>

      <EditTabs.Provider value={{ title: 'Edit the hall', list: tabs, at: edit, moved: tabMoved, go: (id) => { tabMoved.current = true; toEdit(id); } }}>
        {edit === 'room' && ready && <WalkAsHere.Provider value={{ as, home: whose }}><HallSettings look={look} onChange={setLook} onClassic={onClassic} onClose={() => toEdit(null)} style={dockStyle} /></WalkAsHere.Provider>}
        {edit === 'paint' && ready && <PaintPanel log={logs.paint} surfaces={room.current.surfaces} skin={skin} first={first} onSave={(all) => furnish(items, all)} onOver={setSurface} onClose={() => toEdit(null)} style={dockStyle} />}
        {decorating && ready && <DecorPanel key={edit} cast={casting} pets={pets} decor={room.current.decor} items={items} skin={skin} design={design} theme="tower" sections={tools} docs={NONE} people={people} home={whose} first={first} onPaint={(id) => toEdit('paint', id)} onBanner={() => {}} others={NONE} onSave={furnish} onOver={setPiece} log={logs.decor} onClose={() => toEdit(null)} style={dockStyle} />}
      </EditTabs.Provider>
      {ready && !leaving && <LoreLibrarian title={gazing ? 'The crystal ball' : undefined} closeLabel={gazing ? 'Step back from the ball' : undefined} shown={gazing || (ai && asking)} onClose={hush} universeId={askingOf} worldName="" universes={order} onUniverse={setAskedOf} onVisit={(id) => { setAsking(false); visit(`u:${id}`); }} onThinking={setThinking}
        side={gazing ? { label: 'Find a universe', on: finding, onTurn: ai ? setFinding : undefined, body: <BallPanel order={order} depth={depth} floors={floors} storey={storey} onGaze={(id) => room.current?.ship.gaze(id)} onVisit={(id) => visit(`u:${id}`)} onOpen={(id) => { setLeaving(true); rememberDoor(id); navigate(`/universe/${id}`, { state: { hall: true } }); }} onFloor={go} onClose={hush} /> } : undefined} />}
      {viewing && byId.get(viewing) && !leaving && <PortalPanel key={viewing} u={byId.get(viewing)} usual={room.current?.ship.usualView(viewing)} bad={bad === viewing} onView={(text) => { setBad(null); room.current?.ship.setView(viewing, text); }} onSaved={onChanged} onClose={() => setViewing(null)} style={dockStyle} />}
      {menu && !leaving && about(menu.id) && <DoorMenu key={`${menu.id}${menu.x}${menu.y}`} at={menu} about={about(menu.id)} colour={doorKey(menu.id) ? { now: room.current?.ship.doorHue(menu.id, look) || '#7a4a26', own: !!look?.each?.[doorKey(menu.id)], set: (hue) => dyeDoor(menu.id, hue) } : null} onEnter={() => walkThrough(menu.id)} onView={() => viewDoor(menu.id.slice(2))} onBranch={() => { const { u } = about(menu.id); rememberDoor(u.id); onBranch(u); }} onClose={() => setMenu(null)} />}
      {map && !leaving && <RoomMapViewer key={map.id} {...map} mapId={map.id} design={design} onClose={() => setMap(null)} onOpen={(to) => { setMap(null); openPage(to); }} onTravel={(to) => { setMap(null); openPage(to); }} />}
      {use && hands && !edit && <section aria-label="Your hands" className="absolute left-3 top-28 max-h-[calc(100%-10rem)] w-72 overflow-y-auto rounded-xl p-3 text-left text-xs shadow-2xl" style={dockStyle}><MyHands /></section>}
      <div ref={dark} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: 0 }} />

      <div className={`pointer-events-none absolute bottom-6 flex w-max -translate-x-1/2 flex-col items-center gap-2 text-center ${dock ? 'left-[calc(50%-10.5rem)] max-w-[calc(100vw-24rem)] max-sm:hidden' : 'left-1/2 max-w-[92vw]'}`}>
        {edit && edit !== 'room' && <p className="rounded-2xl px-4 py-2 text-xs backdrop-blur-md" style={panel}>{edit === 'paint' ? (surface ? `${surface.label} · click to paint it` : 'Click a piece of furniture to paint it · drag to look around') : piece ? `${nameOf(piece)} · drag to move it, scroll while dragging to turn it` : casting ? 'Click a character or creature to choose it, then drag it · drag anywhere else to look around' : 'Click a piece to choose it, then drag it · drag anywhere else to look around'}</p>}
        {use && !edit && <div className="pointer-events-auto"><UseBar view={use} using={room.current?.using} hands={hands} onHands={setHands} style={panel} /></div>}
        {over && !edit && !use && !gazing && !leaving && <div className="rounded-lg px-4 py-2 backdrop-blur-md" style={panel}><p className="text-sm font-bold">{over.title}</p>{(over.from || !over.u) && <p className="text-xs opacity-75">{over.from || over.text}</p>}</div>}
        <p role="status" className="sr-only">{shown && !leaving && !edit && !gazing && !use ? `${shown.title}. Enter: ${shown.go}. M: more to do here.` : ''}</p>
        {hint && ready && !shown && !over && !dock && <p className="rounded-full px-4 py-2 text-xs backdrop-blur-md" style={panel}>{touch ? `Drag to look · tap a door to step through · hold your finger on it to view or branch · tap the crystal ball to ${ai ? 'ask it anything' : 'find a universe'}` : `Drag to look around · click a door to step through · right-click it to view or branch · ${ai ? 'ask the crystal ball anything' : 'find a universe in the crystal ball'} · W A S D to walk`}</p>}
      </div>

      {heavy && ready && !leaving && (
        <div role="status" className={`absolute ${dock ? 'left-[calc(50%-15rem)] max-w-[calc(100vw-36rem)] max-sm:left-1/2 max-sm:max-w-[90vw]' : 'left-1/2 max-w-[90vw]'} top-20 z-20 max-sm:top-44 flex w-max -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs`} style={solid}>
          <span>The hall is slow on this device at {DETAIL[getDetail()][0]} detail.</span>
          <button type="button" className={plain} onClick={() => setDetail(heavy)}>Use {DETAIL[heavy][0]}</button><button type="button" className={plain} onClick={() => { setHeavy(null); setDetail(getDetail(), true); }}>Keep it as it is</button>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 z-50 transition-opacity duration-700" style={{ opacity: leaving || !ready ? 1 : 0, background: '#000' }} />
      {!ready && <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center"><LoadingTale /></div>}
    </div>
  );
}
