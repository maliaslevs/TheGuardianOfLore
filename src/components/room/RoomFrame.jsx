import SaveButton from '@/components/SaveButton';
import LoadingTale from '@/components/LoadingTale';
import React, { Suspense, lazy, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Armchair, ArrowLeft, ChevronDown, Compass, Eye, EyeOff, LayoutGrid, Paintbrush, PencilRuler, Settings, Moon, Sun, SquarePen, Volume2, VolumeX, PersonStanding, Users } from 'lucide-react';
import Kitchen from '@/components/food/Kitchen';
import useKitchen from '@/components/food/useKitchen';
import DecorPanel from '@/components/room/DecorPanel';
import PaintPanel from '@/components/room/PaintPanel';
import RoomComputer from '@/components/room/RoomComputer';
import { ensureFont } from '@/lib/fonts';
import { createDecor, isOwn, nameOf } from '@/lib/room/decor';
import { setRays, useRays } from '@/lib/ray/setting';
import useMapSettings from '@/hooks/useMapSettings';
import usePeople from '@/hooks/usePeople';
import useCreatures from '@/hooks/useCreatures';
import { useEyesKey, useWalkAs, WalkAsHere } from '@/components/room/WalkAs';
import { onLand, seaBound } from '@/lib/character/merfolk';
import { createWalker } from '@/lib/character/walker';
import { startRoom } from '@/lib/room/engine';
import { getDetail, plainerThan, setDetail, useDetail } from '@/lib/detailSetting';
import { DETAIL } from '@/components/DetailSetting';
import { createSurfaces } from '@/lib/room/surfaces';
import { isOutside } from '@/lib/room/outerWalls';
import { placesOf, takePlace } from '@/lib/room/furniture';
import { docLine } from '@/lib/docKinds';
import { byShelf } from '@/lib/room/shelf';
import { base44 } from '@/api/base44Client';
import steadySave from '@/lib/steadySave';
import { toast } from '@/components/ui/use-toast';
import ShelfBookList from '@/components/room/ShelfBookList';
import RoomMapViewer from '@/components/room/RoomMapViewer';
import { setOff, wayBack } from '@/lib/room/chart';
import { isOut } from '@/lib/room/lampSwitch';
import { tableOpt } from '@/lib/room/decor/mapTable';
import { KIND_INFO } from '@/lib/mapKinds';
import { hasRail } from '@/lib/room/decor/stairPieces';
import { EditTabs } from '@/components/room/EditHead';
import UseBar from '@/components/room/UseBar';
import MyHands from '@/components/room/MyHands';
import { createUsing, sayUse } from '@/lib/room/use';
import { HANDS } from '@/lib/room/use/hands';
import { formOf, insideOn } from '@/lib/room/inside/skins';
import { still, useStill } from '@/lib/motion';
import { setSoundSetting, useSound } from '@/lib/room/soundSetting';
import useAmbience from '@/components/room/useAmbience';

const loadInside = () => import('@/components/room/inside/Inside'), Inside = lazy(loadInside); // books, scrolls and boards: only fetched when one is opened

const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
// spreadsheets keep to their own page, and a universe's table of planets isn't a chest of maps
const canOpen = (d) => !!d && d.kind !== 'sheet' && (d.kind === 'written' || !!d.file_url), inRoom = (s) => /^\/(world|universe)\/[^/]+\//.test(s.to) && (s.role !== 'map' || s.to.startsWith('/world/'));
export const panel = { background: 'rgba(8,14,24,0.86)', border: '1px solid rgba(255,255,255,0.16)', color: '#eef6ff' };
export const btn = 'flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium backdrop-blur-md transition hover:brightness-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

const sameSkin = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((q) => b[q] && JSON.stringify(a[q]) === JSON.stringify(b[q])); };
const NONE = [], NO_PAINT = {}, FULL = 60000; // letters of settings; a record can hold about 100,000
const shelfLine = (s, on) => (s?.docs?.length > on ? { ...s, stat: `${s.stat} · the newest ${on} stand here, all are in the list` } : s);

// What every 3D room shares: walking about, pointing at things, sitting at
// its screens, the Go to menu, colours, and the way back to Classic view.
//   stations: [{ id, title, stat, to? (opens on the computer), act?, near? (works without walking there), lines, kind, docs? (books that open by themselves) }]
//   place: { theme, look, size, scope, looks: [[look, label]] } which room this is, for its decor
//   settingsOpen, paintOpen: begin with that tab open · walls, paintLog: see PaintPanel · coat: { skin, save(skin) → false when there is no space } the paint on the outside of the building (see outerWalls.js)
//   special(item) → { title, stat, run(frame) }: what a piece with a lore card, or stairs, does · back: { label, title } in place of Classic view
//   links: [{ label, icon, title, run }] other pages, at the foot of the Go to menu · night, onNight(): day or night outside
//   air: { out: what is outside, and for a room of a floorplan type, floor, open }, for how it sounds
//   clock(className, style): the planet's clock, for the top of the room · timed: the room goes by it · wakes: whether sleeping in a bed can bring the morning
//   tool: { label, title, icon, hint, open (begin with it open), onOpen(on), render(close, style, room) } another tab of Edit room
//   plot: { open, onOpen(on), render(close, style, frame) } and the one with its floorplan
//   cover: a picture of the room as it was, shown while it is built again
//   folk: { town: { name, keeper } the town round it (see lib/life/keep.js), count, said(id) → { title, stat }, pick(id), open, toggle() } the people of the town who are in the building
//   owner: { world, universe } whose room it is, by their ids
//   a station with quiet: true is only opened by furniture, and isn't in the menu
//   make(): { room, outside } · onAct(station, frame): anything that isn't a page
// Another level of 3D detail builds the room again behind a picture of it, with you where you stood and the same tab open.
export default forwardRef(function RoomFrame(props, ref) {
  const level = useDetail(), last = useRef(level), leave = useRef(null), was = useRef(null);
  if (last.current !== level) { last.current = level; was.current = leave.current?.() || null; } // (asked before the new one is made)
  return <Room key={level} ref={ref} was={was.current} leave={leave} {...props} />;
});

const Room = forwardRef(function Room({ was, leave: onLeave, name, subtitle, label, spot, place, make, stations: given, design, look, onDesign, colours, air, links, night, onNight, clock, timed, wakes = true, menuExtra, folds = false, settingsOpen, paintOpen, walls, coat, paintLog, onRoom, canBack, classicTitle, onClassic, onAct, special, afar = null, back, onWorld, onBackTo, onNoGraphics, onUsed, tool, plot, owner, cover: coverNow, folk, children }, ref) {
  const cover = was?.cover || coverNow, [heavy, setHeavy] = useState(null); // heavy: the level to suggest, as it is slow here
  const navigate = useNavigate();
  const canvasRef = useRef(null), room = useRef(null), pc = useRef(null);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState(null);
  const [menu, setMenu] = useState(false);
  const [edit, setEdit] = useState(plot?.open ? 'plot' : tool?.open ? 'doors' : paintOpen ? 'paint' : settingsOpen ? 'room' : was?.edit || null), editing = useRef(edit); // which tab of Edit room is open
  const casting = edit === 'people', decorating = edit === 'decorate' || casting, painting = edit === 'paint', tooling = edit === 'doors', moved = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [hint, setHint] = useState(true);
  const [seat, setSeat] = useState(null); // the screen in use
  const [inside, setInside] = useState(null); // a book taken from the shelf: its own page
  const [opened, setOpened] = useState(null), openRef = useRef(null); openRef.current = opened; // { s, doc, id, away } a book, scroll or board open before you · away: still walking to it, or its page is on the computer
  const [changed, setChanged] = useState(0); // goes up when what is open may have changed
  const [books, setBooks] = useState(false); // the shelf's books listed in the menu
  const [rect, setRect] = useState(null);
  const [surface, setSurface] = useState(null); // the surface pointed at
  const [piece, setPiece] = useState(null); // the piece of decor pointed at
  const [first, setFirst] = useState(null); // the piece to begin decorating or painting with
  const logs = useRef(was?.logs || { decor: { past: { current: [] }, future: { current: [] }, items: null }, paint: { past: [], future: [] } }).current; // steps to undo, kept while another tab is open
  const [fitted, setFitted] = useState(null); // decor moved to fit a room that changed size
  const [viewing, setViewing] = useState(null); // { id, src } a map a piece of furniture shows; from a map table also { look, font, floor, spot }
  const [use, setUse] = useState(null), [hands, setHands] = useState(false), dark = useRef(null), nightRef = useRef(null); nightRef.current = { night: night && wakes, onNight }; // a piece of furniture being used, and whether your hands are being changed
  const [home] = useState(() => wayBack(spot.id)); // the map table you travelled from
  const [shelved, setShelved] = useState(null); // { id: place } books just moved on the shelf, shown before they're saved
  const [inks, setInks] = useState(null); // { id: colour } titles just coloured on their spines
  const stations = useMemo(() => (shelved || inks ? given.map((s) => (s.docs ? { ...s, docs: s.docs.map((d) => ({ ...d, ...(shelved && d.id in shelved ? { shelf_order: shelved[d.id] } : {}), ...(inks && d.id in inks ? { title_color: inks[d.id] } : {}) })).sort(byShelf) } : s)) : given), [given, shelved, inks]);
  const inkSpine = (id, title_color) => { setInks((q) => ({ ...q, [id]: title_color })); steadySave('Document', id, { title_color }, 'The colour of a title'); };
  const reorderShelf = async (list) => {
    const next = Object.fromEntries(list.map((d, i) => [d.id, i])); setShelved(next);
    const rows = list.filter((d) => d.shelf_order !== next[d.id]).map((d) => ({ id: d.id, shelf_order: next[d.id] }));
    try { for (let i = 0; i < rows.length; i += 500) await base44.entities.Document.bulkUpdate(rows.slice(i, i + 500)); } catch (err) { console.error(err); setShelved(null); toast({ title: 'The shelf’s order wasn’t saved', description: 'Please try again in a moment.', variant: 'destructive' }); }
  };
  // open a tab of Edit room (null: close it), beginning with one piece
  const toEdit = (tab, id = null) => {
    if (tab && folk?.open) folk.toggle();
    const was = editing.current; editing.current = tab; if (tab !== was || id) { setFirst(id); setPiece(null); setSurface(null); }
    if ((tab === 'doors') !== (was === 'doors')) tool?.onOpen(tab === 'doors'); if ((tab === 'plot') !== (was === 'plot')) plot?.onOpen(tab === 'plot');
    if (tab) { setMenu(false); try { localStorage.setItem('gol-room-tab', tab); } catch { /* storage unavailable */ } } setEdit(tab);
  };
  const tabs = [['decorate', 'Decorate', Armchair, 'Move the furniture, and add plants, pictures, documents and your own 3D models'], ['people', 'Characters & creatures', PersonStanding, 'Put your characters in the room, sit them down and pose them, and let your creatures live in it'], ['paint', 'Paint', Paintbrush, 'Change the colour, pattern and shine of any wall, floor or piece of furniture'], tool && ['doors', tool.label, tool.icon, tool.title], plot && ['plot', 'Floorplan', PencilRuler, 'Add rooms to this one, or change those it has'], ['room', 'Room', Settings, 'Walls, ceiling, size, colours, lettering, light, and who you walk about as']].filter(Boolean);
  const lastTab = () => { let t = null; try { t = localStorage.getItem('gol-room-tab'); } catch { /* storage unavailable */ } return tabs.some(([k]) => k === t) ? t : 'decorate'; };
  const kept = design.decor?.[place.look], decor = fitted || kept?.items || NONE;
  const folded = folds ? design.folded || [] : [];
  const screens = stations.filter((s) => s.to), library = stations.find((s) => s.role === 'documents'), docs = library?.docs || NONE;

  // your characters who are in the room or in one seen from here, or may be put in it
  const [near, setNear] = useState(false), [people, turned] = usePeople(near || decorating || decor.some((x) => x.k === 'person' || x.k === 'creature')), pets = useCreatures(useMemo(() => [...decor, ...(room.current?.ship.beyond?.rest || []).map((x) => x.it)], [decor, near]), casting, owner); // (and in the rooms seen from here)
  useEffect(() => { setNear(!!room.current?.ship.beyond?.rest?.some((x) => x.it.k === 'person' || x.it.k === 'creature')); }, [ready, decor]);
  useEffect(() => { room.current?.decor.folk(); }, [turned, pets, ready]);
  // who you walk about as
  const as = useWalkAs(), asNow = useRef(as); asNow.current = as; useEyesKey(as, ready && !seat && !opened && (!edit || edit === 'room'));
  useEffect(() => { const r = room.current; if (!r || !ready) return undefined; const afloat = seaBound(as.a); if (afloat) toast({ title: `${asNow.current.name} can’t come ashore`, description: 'They have a tail and nothing that gives them legs, so here you look through your own eyes. In the Character Creator, Features has Legs on land.' }); r.walkAs(as.a && !afloat ? (parent) => createWalker({ parent, a: onLand(asNow.current.a), assets: asNow.current.assets, onReady: () => room.current?.stirred(), onFail: (why) => toast({ title: asNow.current.name, description: why }) }) : null); return () => { if (room.current === r) r.walkAs(null); }; }, [ready, as.look, !!as.a]);
  useEffect(() => { room.current?.follow(as.behind && (!edit || edit === 'room')); }, [as.behind, edit, ready]);
  const myHands = useMapSettings().kept?.hands; // (your height comes with them)
  const act = useRef(null), busy = useRef(false), designRef = useRef(design), decorRef = useRef(decor); designRef.current = design; decorRef.current = decor;
  useEffect(() => {
    let r;
    try {
      let start = null;
      try { const s = JSON.parse(sessionStorage.getItem(spot.key) || 'null'); if (s?.u === spot.id) start = s.at; sessionStorage.removeItem(spot.key); } catch { /* storage unavailable */ }
      r = startRoom(canvasRef.current, { ...make(), onHover: setHover, onPick: (t) => act.current?.(t), onMove: () => setHint(false), onSlow: () => setRays(0, true), onHeavy: () => setHeavy(plainerThan()), still: still(), start });
    } catch (err) { console.error(err); onNoGraphics(err); return undefined; }
    r.decor = createDecor({ room: r, theme: place.theme, look: place.look, scope: place.scope });
    r.surfaces = createSurfaces({ room: r, look: place.look, nameOf: (id) => { const it = r.decor.item(id); return it && nameOf(it); } });
    r.using = createUsing({ room: r, onChange: (v) => { setUse(v.on ? v : null); if (!v.on) setHands(false); }, onFlick: (id) => act.flick(id), onDark: (k, hue = '#000') => { if (dark.current) { dark.current.style.opacity = k; dark.current.style.background = hue; } }, isNight: () => !!nightRef.current.night, onMorning: nightRef.current.onNight ? () => nightRef.current.onNight() : null, still: still() });
    if (was) { const { x, z, yaw, pitch } = was.me; Object.assign(r.me, { x, z, yaw, pitch }); }
    room.current = r; r.ship.setFolded?.(folded, true);
    if (import.meta.env.DEV) window.__room = r;
    setReady(true); onRoom?.(r);
    onLeave.current = () => { let shot = ''; try { shot = r.shot(); } catch { /* it is dark for a moment then */ } const list = canvasRef.current?.parentElement?.querySelector('[data-room-settings]'); return { me: r.state(), cover: shot, edit: editing.current, logs, down: list?.scrollTop, held: !!list?.contains(document.activeElement) }; };
    return () => { room.current = null; onRoom?.(null); r.stop(); };
  }, []);

  useEffect(() => { // the settings, where they were
    const list = was?.edit === 'room' && ready && canvasRef.current?.parentElement?.querySelector('[data-room-settings]'); if (!list) return; list.scrollTop = was.down || 0; if (was.held) list.querySelector('[aria-labelledby="detail-3d"] [aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [ready]);
  const calm = useStill(), heard = useSound().on; useEffect(() => { room.current?.setStill(calm); }, [calm, ready]);
  useAmbience(ready ? room.current : null, { design, air, night, quiet: seat || opened || viewing });
  const { level: rays } = useRays(); useEffect(() => { room.current?.setRays(rays); }, [rays, ready]);
  useEffect(() => { room.current?.using.dress({ ...HANDS, ...myHands }); }, [myHands, ready]);
  useEffect(() => { // E uses what is before you, Escape lets go · a colour of your hands being chosen
    const key = (e) => { const u = room.current?.using; if (!u || editing.current || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], iframe')) return; if (e.key === 'Escape' && u.active()) { e.preventDefault(); u.leave(); } else if (e.key.toLowerCase() === 'e' && !act.seated) { const t = room.current.ahead(); if (t && (t.piece || t.station || t.person)) { e.preventDefault(); act.current?.(t); } } };
    const dress = (e) => room.current?.using.dress(e.detail); window.addEventListener('keydown', key); window.addEventListener('gol-hands', dress); return () => { window.removeEventListener('keydown', key); window.removeEventListener('gol-hands', dress); };
  }, []);
  useEffect(() => { const u = room.current?.using; if (!u || edit !== 'room' || as.behind) return undefined; u.show(); return () => u.unshow(); }, [edit, as.behind, ready]); // (your hands, while you choose how they look)

  const quiet = useMemo(() => stations.filter((s) => !s.quiet), [stations]);
  const paintKey = useMemo(() => JSON.stringify({ ...design, decor: 0, others: 0, shelf_rows: 0, skin: 0 }), [design]); // moving a chair doesn't repaint the room
  useEffect(() => { room.current?.setDesign(designRef.current); }, [paintKey, ready]);
  const skin = design.skin?.[place.look], skinKey = JSON.stringify(skin || {}), coatKey = JSON.stringify(coat?.skin || {}), coats = useRef(null); coats.current = coat?.skin;
  useEffect(() => { room.current?.surfaces.set(designRef.current, coats.current); }, [skinKey, coatKey, ready]);
  const saveSkin = (all) => { // the outside of the building is kept in its plan, the rest with the room
    const is = (out) => Object.fromEntries(Object.entries(all).filter(([k, v]) => isOutside(k) === out && (!out || Object.keys(v).length))), next = is(false), out = is(true), had = coat?.skin || NO_PAINT, moved = !!coat && !sameSkin(out, had);
    if (moved && coat.save(out) === false) return false; if (sameSkin(next, skin || NO_PAINT)) return true; if (saveInside(next) !== false) return true; if (moved) coat.save(had); return false;
  };
  const saveInside = (next) => { // what was painted on pieces no longer here is let go
    const D = room.current?.decor, all = { ...design.skin }, mine = Object.fromEntries(Object.entries(next).filter(([k, v]) => { const id = k.split('/')[0]; return Object.keys(v).length && (!id || id === '*' || id.startsWith('own:') || D?.has(id)); })); if (Object.keys(mine).length) all[place.look] = mine; else delete all[place.look];
    const patch = { skin: Object.keys(all).length ? all : undefined }; if (JSON.stringify(mine).length > skinKey.length && JSON.stringify({ ...design, ...patch }).length > FULL) return false; return onDesign(patch) !== false;
  };
  useEffect(() => {
    const d = room.current?.decor; if (!d) return undefined; let live = true;
    d.set(decor, designRef.current); room.current.surfaces.fresh();
    if (kept && !fitted && kept.size !== place.size && decor.length) { setFitted(d.settle(decor, designRef.current, kept.base)); return undefined; }
    const fonts = decor.map((x) => x.ft).filter(Boolean); if (fonts.length) Promise.all(fonts.map(ensureFont)).then(() => { if (live) room.current?.decor.set(decor, designRef.current); });
    return () => { live = false; };
  }, [decor, paintKey, ready]);
  const saveDecor = (items, paint) => { // paint: the paint of the room after it, where that changes too
    const base = room.current?.decor.base() || {}, all = { ...design.skin }; if (paint && Object.keys(paint).length) all[place.look] = paint; else if (paint) delete all[place.look];
    const patch = { ...(items !== decor || !paint ? { decor: { ...design.decor, [place.look]: { size: place.size, items, ...(Object.keys(base).length ? { base } : {}) } } } : {}), ...(paint ? { skin: Object.keys(all).length ? all : undefined } : {}) };
    if ((items.length > decor.length || (paint && JSON.stringify(paint).length > skinKey.length)) && JSON.stringify({ ...design, ...patch }).length > FULL) return false; if (onDesign(patch) === false) return false;
    if (paint) { const L = paintLog || logs.paint; L.past.length = L.future.length = 0; } // (steps in the Paint tab hold all of the paint: they would take this back out)
    if (patch.decor) setFitted(null); return true;
  };
  const railed = (id) => { const it = decor.find((x) => x.i === id); return it?.k === 'plan' && hasRail(it.q, it.ra) ? it : null; };
  const rails = { of: railed, set: (id, rl) => !!railed(id) && saveDecor(decor.map((x) => { if (x.i !== id) return x; const { rl: _, ...rest } = x; return rl ? { ...rest, rl } : rest; })) };
  useEffect(() => { // draw the writing again once its fonts have arrived
    let live = true;
    Promise.all([ensureFont(design.font_title), ensureFont(design.font_text)]).then(() => { if (live && room.current) { room.current.setDesign(designRef.current); room.current.decor.set(decorRef.current, designRef.current); } });
    return () => { live = false; };
  }, [design.font_title, design.font_text, ready]);
  // books put in a bookcase of your own leave the documents bookcase
  const elsewhere = useMemo(() => new Set(decor.filter((x) => x.k === 'case').flatMap((x) => (x.bk || []).flat())), [decor]);
  const onShelf = useMemo(() => (elsewhere.size ? stations.map((s) => (s.docs && s.role === 'documents' ? { ...s, docs: s.docs.filter((d) => !elsewhere.has(d.id)) } : s)) : stations), [stations, elsewhere]);
  useEffect(() => { room.current?.ship.setContent(Object.fromEntries(onShelf.map((s) => [s.id, s]))); room.current?.decor.tell(onShelf, docs); if (docs.length) room.current?.shadows(); }, [onShelf, ready]);
  // books kept on a shelf of the documents bookcase chosen for them
  const docShelf = ready ? room.current?.ship.furniture?.all.get('documents')?.shelf : null, pins = design.shelf_rows?.[place.look], pinKey = JSON.stringify(pins || {});
  useEffect(() => { docShelf?.pin(JSON.parse(pinKey)); }, [pinKey, docShelf]);
  const pinShelf = (id, row) => { const next = { ...(pins || {}) }; if (row === undefined) delete next[id]; else next[id] = row; onDesign({ shelf_rows: { ...(design.shelf_rows || {}), [place.look]: next } }); };
  const foldKey = folded.join();
  useEffect(() => { room.current?.ship.setFolded?.(foldKey ? foldKey.split(',') : []); }, [foldKey, ready]);

  // ── going places ──
  const leave = (at, go) => { try { sessionStorage.setItem(spot.key, JSON.stringify({ u: spot.id, at })); } catch { /* storage unavailable */ } setLeaving(true); setTimeout(go, pc.current?.used() ? 900 : still() ? 0 : 260); };
  const fold = (ids, away) => onDesign({ folded: away ? [...new Set([...folded, ...ids])] : folded.filter((f) => !ids.includes(f)) });
  // from: { at } one of the places it can be used from, or { piece } furniture that has been made to open it
  const open = async (s, doc, from = {}) => {
    const page = doc ? (s.docUrl?.(doc) || `${s.to}/${doc}`) : null;
    if (busy.current || seat || openRef.current) return;
    const st = room.current?.ship.stations.get(s.id), piece = from.piece || ((!st || st.gone) && !s.near && room.current?.decor.opener(s.role)) || null, id = piece ? 'piece' : s.id;
    if (s.near) { setMenu(false); setHint(false); onAct(s, api); return; } // a switch: works from where you stand
    const form = insideOn(design) && s.to && (doc ? canOpen(docs.find((d) => d.id === doc)) : true) && inRoom(s) && formOf(s.role, doc); if (form) loadInside();
    if (!piece && (!st || st.gone)) { setMenu(false); if (form) { toEdit(null); setHint(false); room.current?.using.stop(); room.current?.rest(true); setOpened({ s, doc, id: null, away: false }); return; } if (s.to) leave(null, () => navigate(page || s.to)); else onAct(s, api); return; } // nothing in the room for it: open the page
    busy.current = true; setMenu(false); toEdit(null); setHint(false); room.current?.using.stop();
    try {
      if (piece) room.current.decor.use(piece); else { if (folded.includes(s.id)) fold([s.id], false); takePlace(st, from.at || placesOf(st).find((p) => !p.gone)); }
      if (form) setOpened({ s, doc, id, away: true }); // (it is fetched on the way there)
      const there = await room.current?.goTo(id, 1000);
      if (!there) { if (form) setOpened(null); return; } // they moved off on their own
      if (form) { room.current.rest(true); setOpened({ s, doc, id, away: false }); return; }
      if (!s.to) { onAct(s, api); return; }
      const r = room.current;
      if (await r.sit(id)) { setRect(r.seatRect()); setInside(page); setSeat(s.id); } else leave(s.id, () => navigate(page || s.to)); // no screen of its own: open the page
    } finally { busy.current = false; }
  };
  const stand = useCallback((closed) => { if (!closed && pc.current?.close() === false) return; setSeat(null); const up = room.current?.standUp(); onUsed?.(); if (openRef.current) { setChanged((n) => n + 1); up?.then(() => { room.current?.rest(true); setOpened((o) => o && { ...o, away: false }); }); } }, [onUsed]); // (back to the book its page was opened from)
  // put away what is open · from it to one of the app's own pages, on the room's screen
  const putBack = () => { setOpened(null); room.current?.rest(false); canvasRef.current?.focus?.(); };
  const toPage = async (to) => { const o = openRef.current, r = room.current; if (!o || busy.current) return; busy.current = true; r.rest(false); setOpened({ ...o, away: true }); try { if (o.id && await r.sit(o.id)) { setRect(r.seatRect()); setInside(to); setSeat(o.s.id); } else leave(o.s.id, () => navigate(to)); } finally { busy.current = false; } };
  const api = { room: () => room.current, leave, open, closePanels: () => { setMenu(false); toEdit(null); }, settings: () => toEdit('room') };
  useImperativeHandle(ref, () => api);
  // what a piece of furniture opens: → { s, doc } or, when it still needs a document, { choose, lost }
  const kitchen = useKitchen({ room: ready ? room.current : null, world: owner?.world, place: spot.id, items: decor, nameOf }), food = (id) => { const it = room.current?.decor.item(id); return it ? kitchen.use(it) : null; };
  const opens = (id) => { const l = room.current?.decor.linkOf(id); if (!l) { const x = food(id); return x && !x.growing ? { special: { ...x, run: () => { if (/^(cook|pantry)$/.test(x.opens || '') && folk?.open) folk.toggle(); x.run(); } } } : null; } if (l.special) { const it = room.current?.decor.item(id), x = it && special?.(it); return x ? { special: x } : null; } if (l.person) return { special: { title: l.person.title || 'Character', stat: l.person.category === 'species' ? 'Creature · click to open its species card' : 'Character · click to open their lore card', run: (f) => f.leave(null, () => navigate(`/world/${l.person.world_id}/lore/${l.person.id}`)) } }; if (l.table) return { table: l.table }; if (l.map) return { map: l.map }; if (l.role) return { s: stations.find((x) => x.role === l.role) }; return l.doc && !l.lost ? { s: library, doc: docs.find((d) => d.id === l.doc) } : { choose: true, lost: l.lost }; };
  // walk up to it first
  const approach = async (id, x) => { if (busy.current) return; busy.current = true; room.current.using.stop(); try { room.current.decor.use(id); if (await room.current.goTo('piece', 700)) x.run(api); } finally { busy.current = false; } };
  // a map lying on a map table, to look at closely and travel by; an empty table: choose one
  const lookAt = (id, sheet) => { const it = room.current?.decor.item(id); if (!it || !sheet) { decorate(id); return; } setViewing({ id: sheet.m, floor: sheet.fl || '', spot: sheet.spot || null, look: tableOpt(it, 'pp'), font: it.ft || design.font_title }); };
  // lamps, candles and fires: one of them, or all of the room's
  const flick = (id) => { const list = room.current?.decor.flick(id); if (list) saveDecor(list); };
  act.flick = flick; act.seated = !!seat || !!opened;
  const allLamps = (on) => { const list = decor.map(({ ul: _, ...x }) => x).filter((x) => !(isOwn(x) && Object.keys(x).length < 3)); if (decor.some((x) => x.ul !== undefined) && !saveDecor(list)) return; onDesign({ lamps_off: on ? undefined : true }); };
  const decorate = (id) => toEdit('decorate', id), brush = (id) => toEdit('paint', id);
  act.current = (t) => { if (t.afar) { setHint(false); toEdit(null); afar?.(t.afar)?.run(api); } else if (t.person) { setHint(false); toEdit(null); folk?.pick(t.person); } else if (t.piece && !t.doc) { const o = opens(t.piece); setHint(false); if (o?.choose) decorate(t.piece); else if (o?.table) lookAt(t.piece, t.sheet || (o.table[0] && { m: o.table[0].m, fl: o.table[0].fl })); else if (o?.special) approach(t.piece, o.special); else if (o?.map) { const it = room.current?.decor.item(t.piece); setViewing({ id: o.map, src: it?.k === 'picture' ? it.src : '' }); } else if (o?.s) open(o.s, o.doc?.id, t); else if (!o) { const D = room.current.decor; if (D.purpose(t.piece)) room.current.using.pick(t.piece, { at: t.at, name: nameOf(D.item(t.piece)) }); else flick(t.piece); } } else if (t.toggle) { setHint(false); fold([t.toggle], !folded.includes(t.toggle)); } else if (t.world) onWorld?.(t.world); else { const s = stations.find((x) => x.id === t.station); if (s) open(s, t.doc, t); } };

  useEffect(() => { // keep the picture on its screen when the window changes size
    if (!seat) return undefined;
    let raf; const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setRect(room.current?.seatRect() || null)); }); });
    ro.observe(canvasRef.current); return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [seat]);
  useEffect(() => { // a "back to" link used on the computer
    const heard = (e) => { if (e.origin !== window.location.origin || e.data?.gol !== 'back-to' || !seat) return; if (canBack(e.data)) stand(true); else onBackTo?.(e.data, api); };
    window.addEventListener('message', heard); return () => window.removeEventListener('message', heard);
  });

  const held = hover?.piece && !hover.doc && opens(hover.piece), book = hover?.doc ? docs.find((d) => d.id === hover.doc) : held?.doc;
  const pointed = hover?.station && shelfLine(stations.find((s) => s.id === hover.station), room.current?.ship.shelved?.());
  const onTable = (s, all) => { if (!s) return { title: 'Map table', stat: all.length ? 'Click a map to look closer, or to travel' : 'No map on it yet · click to choose one' }; const p = s.spot?.place, r = s.spot?.room; return r || p ? { title: r?.name || p.name || 'A place', stat: `${p?.map ? `${KIND_INFO[p.kind]?.label} · ` : ''}${s.name} · click to travel there` } : { title: s.name, stat: `${s.label} · click to look closer or travel` }; };
  const lamp = hover?.piece && !hover.doc && !held ? room.current?.decor.lamp(hover.piece) : null, purpose = hover?.piece && !hover.doc && !held ? room.current?.decor.purpose(hover.piece) : null;
  const named = hover && (hover.afar ? afar?.(hover.afar) : hover.person ? folk?.said(hover.person) : purpose && !(purpose.do === 'light' && lamp?.click) ? { title: nameOf(room.current.decor.item(hover.piece)), stat: food(hover.piece)?.stat || `Click to ${sayUse(purpose)}` } : lamp?.click ? { title: nameOf(room.current.decor.item(hover.piece)), stat: !isOut(decor.find((x) => x.i === hover.piece), design) ? 'On · click to turn it off' : 'Off · click to turn it on' } : held?.choose ? { title: nameOf(room.current?.decor.item(hover.piece) || {}), stat: `${held.lost ? 'Its document no longer exists' : 'No document chosen yet'} · click to choose one` } : held?.table ? onTable(hover.sheet, held.table) : held?.special ? held.special : held?.map ? { title: nameOf(room.current?.decor.item(hover.piece) || {}), stat: 'A map · click to look at it' } : held?.s && !held.doc ? held.s : book ? { title: book.title || 'Untitled', stat: `${docLine(book)} · click to open` } : hover.world ? { title: hover.world.name || 'Unnamed', stat: 'Click for details' }
    : hover.toggle ? { title: stations.find((s) => s.id === hover.toggle)?.title, stat: folded.includes(hover.toggle) ? 'Screen closed · click to open it' : 'Screen open · click to close it and see outside' }
      : pointed);
  const whose = useMemo(() => ({ world: owner?.world, universe: owner?.universe }), [owner?.world, owner?.universe]);
  const others = (place.looks || []).filter(([l]) => l !== place.look && design.decor?.[l]?.items?.length).map(([l, label]) => ({ label: label.split(':')[0], items: design.decor[l].items.filter((x) => !isOwn(x)), skin: design.skin?.[l] })).filter((o) => o.items.length);
  const folding = screens.filter((s) => s.id !== undefined && !s.near), clear = folding.length > 0 && folding.every((s) => folded.includes(s.id));
  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <canvas ref={canvasRef} aria-label={label} role="img" className="block h-full w-full touch-none" style={{ cursor: 'grab' }} />
      {cover && <img src={cover} alt="" className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300" style={{ opacity: ready ? 0 : 1 }} />}

      {use?.lens && <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 50%, transparent 0, transparent min(42vh,42vw), rgba(0,0,0,.55) calc(min(42vh,42vw) + 6px), #000 calc(min(42vh,42vw) + 26px))' }} />}
      {use?.visor && <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={use.visor === 'holo' ? { background: 'linear-gradient(rgba(60,220,255,.10), rgba(60,220,255,.16)), repeating-linear-gradient(0deg, rgba(120,240,255,.07) 0 1px, transparent 1px 4px)' } : { background: 'radial-gradient(ellipse 62% 66% at 50% 46%, rgba(255,190,90,.07) 0, rgba(255,170,70,.13) 82%, rgba(10,12,18,.96) 100%)' }} />}
      <div ref={dark} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: 0 }} />
      <div className="contents" style={seat || opened ? { visibility: 'hidden' } : undefined} inert={seat || opened ? '' : undefined}>
        <div className="pointer-events-none absolute left-4 top-28 max-w-[55vw] sm:top-16 md:left-5 md:top-4 md:max-w-[36vw]" style={{ textShadow: '0 1px 8px rgba(0,0,0,.8)' }}>
          <h1 className="truncate text-lg font-bold md:text-2xl">{name}</h1>{subtitle && <p className="truncate text-xs opacity-85">{subtitle}</p>}
        </div>
        <div className="absolute right-4 top-4 flex max-w-[calc(100vw-2rem)] flex-wrap justify-end gap-2">
          {home && <button className={btn} style={{ ...panel, border: '1px solid #ffd24a' }} onClick={() => leave(null, () => navigate(home.to))} title={`Back to the map table in ${home.name}`}><ArrowLeft className="h-3.5 w-3.5" /> Back to the map table</button>}
          {clock?.(btn, panel)}
          {onNight && !timed && <button role="switch" aria-checked={night} aria-label="Night outside" title={night ? 'Night outside · switch to day' : 'Day outside · switch to night'} className={btn} style={panel} onClick={onNight}>{night ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />} {night ? 'Night' : 'Day'}</button>}
          <button role="switch" aria-checked={heard} aria-label="Sound" title={heard ? 'Sound is on · switch it off' : 'Sound is off · hear the room, the weather and your footsteps'} className={btn} style={panel} onClick={() => setSoundSetting({ on: !heard })}>{heard ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />} <span className="max-md:hidden">Sound</span></button>
          <div className="relative">
            <button className={btn} style={panel} aria-expanded={menu} onClick={() => { if (!menu) toEdit(null); setMenu(!menu); }}><Compass className="h-3.5 w-3.5" /> Go to <ChevronDown className="h-3 w-3" /></button>
            {menu && (
              <div className="absolute right-0 top-11 z-10 max-h-[70vh] w-60 overflow-y-auto rounded-lg p-1.5 shadow-2xl" style={panel}>
                <button className="w-full rounded px-2.5 py-1.5 text-left text-xs hover:bg-white/10" onClick={() => { setMenu(false); setHint(false); room.current?.frontWindow(); }}>{menuExtra || 'Front window'}</button>
                {quiet.map((s) => {
                  const away = folded.includes(s.id);
                  return (
                    <React.Fragment key={s.id}><div className="flex items-center rounded hover:bg-white/10">
                      <button onClick={() => open(s)} className="min-w-0 flex-1 truncate px-2.5 py-1.5 text-left text-xs" style={{ opacity: away ? 0.6 : 1 }}>{s.title}</button>
                      {folds && s.to && <button onClick={() => fold([s.id], !away)} className="rounded p-1.5 hover:bg-white/15" title={away ? `Open the ${s.title} screen` : `Close the ${s.title} screen`} aria-label={away ? `Open the ${s.title} screen` : `Close the ${s.title} screen`}>{away ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>}
                      {s.docs?.length > 0 && <button onClick={() => setBooks((v) => !v)} aria-expanded={books} className="rounded p-1.5 hover:bg-white/15" title="Your documents" aria-label="Your documents"><ChevronDown className={`h-3.5 w-3.5 ${books ? 'rotate-180' : ''}`} /></button>}
                    </div>
                    {s.docs?.length > 0 && books && <ShelfBookList docs={s.docs} onOpen={(id) => open(s, id)} onReorder={reorderShelf} shelves={s.role === 'documents' ? docShelf?.shelves() || [] : []} pins={pins || {}} onPin={pinShelf} onInk={inkSpine} elsewhere={elsewhere} />}
                    </React.Fragment>
                  );
                })}
                {links?.length > 0 && <div className="mt-1.5 border-t border-white/15 pt-1.5">{links.map(({ label: l, icon: Icon, title, run }) => <button key={l} title={title} onClick={() => { setMenu(false); run(); }} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-white/10"><Icon className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{l}</span></button>)}</div>}
              </div>
            )}
          </div>
          {folk && <button className={btn} style={folk.open ? { ...panel, border: '1px solid #ffd24a' } : panel} aria-expanded={folk.open} onClick={() => { toEdit(null); setMenu(false); folk.toggle(); }} title="Who is in this building, and how the town is getting on"><Users className="h-3.5 w-3.5" /> {folk.count ? `${folk.count} here` : 'Nobody in'}</button>}
          {folds && <button className={btn} style={panel} aria-pressed={clear} onClick={() => { setHint(false); fold(folding.map((s) => s.id), !clear); }} title={clear ? 'Open every screen again' : 'Close every screen and see out of the windows'}>{clear ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} {clear ? 'Open screens' : 'Clear windows'}</button>}
          <SaveButton className={btn} style={panel} />
          <button className={btn} style={edit ? { ...panel, border: '1px solid #ffd24a' } : panel} aria-expanded={!!edit} onClick={() => toEdit(edit ? null : lastTab())} title={`Furniture, characters, paint${tool ? ', doors and windows' : ''}${plot ? ', more rooms' : ''}, and the room itself`}><SquarePen className="h-3.5 w-3.5" /> Edit room</button>
          <button className={btn} style={panel} onClick={() => { if (!back) onDesign({ view: 'classic' }); setLeaving(true); setTimeout(async () => { if ((await onClassic()) === false) setLeaving(false); }, 200); }} title={back?.title || classicTitle}><LayoutGrid className="h-3.5 w-3.5" /> {back?.label || 'Classic view'}</button>
        </div>
        <EditTabs.Provider value={{ list: tabs, at: edit, moved, go: (id) => { moved.current = true; toEdit(id); } }}>
        {edit === 'room' && <WalkAsHere.Provider value={{ as, home: whose }}>{colours(() => toEdit(null), { ...panel, background: 'rgba(8,14,24,0.93)' }, () => brush(), allLamps)}</WalkAsHere.Provider>}
        {tooling && ready && room.current && tool?.render(() => toEdit(null), { ...panel, background: 'rgba(8,14,24,0.93)' }, room.current)}
        {edit === 'plot' && ready && plot?.render?.(() => toEdit(null), { ...panel, background: 'rgba(8,14,24,0.93)' }, api)}
        {painting && ready && room.current && <PaintPanel walls={walls} rails={rails} log={paintLog || logs.paint} surfaces={room.current.surfaces} skin={coat ? { ...skin, ...coat.skin } : skin || NO_PAINT} first={first} onSave={saveSkin} onOver={setSurface} onClose={() => toEdit(null)} style={{ ...panel, background: 'rgba(8,14,24,0.93)' }} />}
        {decorating && ready && room.current && <DecorPanel key={casting ? 'people' : 'decor'} cast={casting} pets={pets} decor={room.current.decor} items={decor} skin={skin || NO_PAINT} design={design} theme={place.theme} sections={stations} docs={docs} people={people} home={whose} first={first} onPaint={brush} onBanner={onDesign} others={others} onSave={saveDecor} onOver={setPiece} log={logs.decor} onClose={() => toEdit(null)} style={{ ...panel, background: 'rgba(8,14,24,0.93)' }} />}
        </EditTabs.Provider>
        <div className="contents" style={edit ? { visibility: 'hidden' } : undefined} inert={edit ? '' : undefined}>{children}</div>
        {kitchen.open && kitchen.pantry && !edit && <Kitchen tab={kitchen.open} onTab={kitchen.show} pantry={kitchen.pantry} town={folk?.town} me={as.who} world={owner.world} universe={owner.universe} onClose={() => kitchen.show('')} style={{ ...panel, background: 'rgba(8,14,24,0.93)' }} />}
        {use && hands && !edit && <section aria-label="Your hands" className="absolute left-3 top-24 max-h-[calc(100%-8rem)] w-72 overflow-y-auto rounded-xl p-3 text-left text-xs shadow-2xl max-sm:top-24 max-sm:max-h-[34%]" style={{ ...panel, background: 'rgba(8,14,24,0.93)' }}><MyHands /></section>}
        <div aria-live="polite" className={`pointer-events-none absolute bottom-20 w-max -translate-x-1/2 text-center md:bottom-6 ${edit ? 'left-[calc(50%-10.5rem)] max-w-[calc(100vw-24rem)] max-sm:hidden' : 'left-1/2 max-w-[90vw]'}`}>
          {tooling ? <p className="rounded-2xl px-4 py-2 text-xs backdrop-blur-md max-sm:hidden" style={panel}>{tool?.hint}</p> : edit === 'plot' ? null : painting ? <p className="rounded-2xl px-4 py-2 text-xs backdrop-blur-md max-sm:hidden" style={panel}>{surface ? `${surface.label} · click to paint it` : 'Click any surface to paint it · drag to look around'}</p> : decorating ? <p className="rounded-2xl px-4 py-2 text-xs backdrop-blur-md max-sm:hidden" style={panel}>{piece ? `${nameOf(piece)} · ${isOwn(piece) && piece.i !== room.current?.decor.chosen() ? 'click to choose it, then drag it' : 'drag to move it, scroll while dragging to turn it'}` : 'Click a piece to choose it, then drag it, or scroll on it to turn it · drag anywhere else to look around'}</p> 
            : <div className="flex flex-col items-center gap-2">
              {named && <div className="rounded-lg px-4 py-2 backdrop-blur-md" style={panel}><p className="text-sm font-bold">{named.title}</p><p className="text-xs opacity-75">{named.stat}</p></div>}
              {use && <UseBar view={use} using={room.current?.using} hands={hands} onHands={setHands} style={panel} />}
              {!named && !use && hint && ready && <p className="rounded-full px-4 py-2 text-xs backdrop-blur-md" style={panel}>{touch ? 'Drag to look · tap the floor to walk · tap something to use it' : 'Drag to look around · scroll or W A S D to walk, hold Shift to go faster · click something to use it, or face it and press E'}{as.who && !as.lost && !touch ? ` · V ${as.behind ? 'sees through their eyes' : 'steps back behind them'}` : ''}</p>}
            </div>}
        </div>
      </div>

      {heavy && ready && !seat && !opened && !leaving && (
        <div role="status" className="absolute bottom-24 left-1/2 z-20 flex w-max max-w-[90vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs md:bottom-20" style={{ ...panel, background: 'rgba(8,14,24,0.93)' }}>
          <span>This room is slow on this device at {DETAIL[getDetail()][0]} detail.</span>
          <button className="rounded-md border border-white/30 px-2 py-1 hover:bg-white/10" onClick={() => setDetail(heavy)}>Use {DETAIL[heavy][0]}</button>
          <button className="rounded-md border border-white/30 px-2 py-1 hover:bg-white/10" onClick={() => { setHeavy(null); setDetail(getDetail(), true); }}>Keep it as it is</button>
        </div>
      )}

      {opened && <Suspense fallback={null}><Inside key={`${opened.s.id}:${opened.doc || ''}`} station={opened.s} doc={opened.doc} design={design} hidden={opened.away} covered={!!viewing} fresh={changed} onPage={toPage} onMap={(m) => setViewing({ id: m.id })} onClose={putBack} /></Suspense>}
      {viewing && <RoomMapViewer key={viewing.id} {...viewing} mapId={viewing.id} here={spot.id} design={design} onTravel={(to) => { setViewing(null); setOff(spot.id, name); leave(null, () => navigate(to)); }} onClose={() => setViewing(null)} onOpen={(to) => { setViewing(null); if (openRef.current) toPage(to); else leave(null, () => navigate(to)); }} />}
      <RoomComputer ref={pc} apps={screens} at={seat} page={inside} rect={rect} design={design} look={look} onStandUp={stand} onFold={folds ? (at) => { fold([at], true); if (openRef.current) { openRef.current = null; setOpened(null); } stand(true); } : null} onFull={(p) => leave(seat, () => navigate(p))} />
      <div className="pointer-events-none absolute inset-0 z-50 bg-black transition-opacity duration-300" style={{ opacity: leaving || (!ready && !cover) ? 1 : 0 }} />
      {(leaving || !ready) && <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center"><LoadingTale className={cover && !leaving ? 'rounded-2xl bg-black/60 py-6 backdrop-blur-sm' : ''} /></div>}
    </div>
  );
});