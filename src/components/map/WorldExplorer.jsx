import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Footprints, Globe2, Hand, Layers, LocateFixed, Minus, Mountain, Orbit, Pause, Plane, Play, Plus, Search, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import LoadingTale from '@/components/LoadingTale';
import DetailSetting from '@/components/DetailSetting';
import ClockChip from '@/components/clock/ClockChip';
import { Tick } from '@/components/clock/ClockPanel';
import MapDock, { dockStyle } from '@/components/map/MapDock';
import PlacePin, { isCrystal } from '@/components/map/PlacePin';
import useMapYear from '@/components/map/useMapYear';
import { parseBorderStyle } from '@/components/map/TerritoryLayer';
import useKept from '@/hooks/useKept';
import useWorldClock from '@/hooks/useWorldClock';
import { useDetail } from '@/lib/detailSetting';
import { ensureFont } from '@/lib/fonts';
import { isHousePin } from '@/lib/housePins';
import { landformById } from '@/lib/landforms';
import { lanesCut } from '@/lib/openSea';
import { routeLines } from '@/lib/landscape/mapLines';
import { placeKind } from '@/lib/landscape/places3d';
import { scaleBar, toUnit } from '@/lib/mapScale';
import { still } from '@/lib/motion';
import { sunAt } from '@/lib/seasons';
import { skyAt } from '@/lib/sky';
import { centroid, parsePoints } from '@/lib/territoryTexture';
import { useMarkSpot } from '@/lib/tutorialSpot';
import { createPlanet } from '@/lib/world3d/planet';
import { dirOf } from '@/lib/world3d/place';

// The whole planet in 3D, to look at and fly about: every landmass where the globe has it, with the sea between them,
// from space down to the ground (see lib/world3d/planet). It is only for looking: "Open its map" is the way to where things are changed.
const TOOLS = [
  { id: 'pan', label: 'Move', icon: Hand, hint: 'Drag to turn the planet · scroll to go down · right-drag to look around · double-click to go there' },
  { id: 'orbit', label: 'Look', icon: Orbit, hint: 'Drag to turn and tilt the view · scroll to go down · right-drag moves' },
  { id: 'travel', label: 'Go there', icon: Send, hint: 'Click anywhere, on land or at sea, to go down there' },
  { id: 'fly', label: 'Fly', icon: Plane, hint: 'Hold and drag to steer, or use W A S D · the higher, the faster · Shift is faster still · space stops · Esc ends the flight' },
];
const LAYERS = [['places', 'Places and pins'], ['lands', 'Names of landmasses'], ['names', 'Kingdom names'], ['seas', 'Labels from the globe'], ['notes', 'Labels from the maps'], ['roads', 'Roads'], ['walls', 'Walls and fences'], ['trade', 'Trade routes'], ['borders', 'Borders'], ['rivers', 'Rivers'], ['trees', 'Trees'], ['landforms', 'Landforms']];
const SHOWN = Object.fromEntries(LAYERS.map(([k]) => [k, true])), RANK = { kingdom: 0, city: 1, town: 2, hamlet: 3, floorplan: 4 }, NONE = [];
const round = 'flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[hsl(var(--muted))]', chip = 'flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium', chosen = { ...dockStyle, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const HALO = '0 0 4px rgba(0,0,0,.85), 0 0 9px rgba(0,0,0,.6)', load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const far = (km, units) => { const v = toUnit(km, units); return v >= 10 ? `${Math.round(v).toLocaleString()} ${units}` : v >= 0.6 ? `${v.toFixed(1)} ${units}` : units === 'km' ? `${Math.max(1, Math.round(km * 1000))} m` : `${Math.max(1, Math.round(km * 3280.84)).toLocaleString()} ft`; };

// maps: the landmasses on the globe in the era shown · allMaps: every map of the planet · paintOf(map), eraKey: its painted layers in that era, and what they hang on
// territories, pins, labels: in that era · existsIn(from, until): whether something is there in it · onOpen({ id, name, x, y, share, az, shot }): its own 3D map, at the spot looked at
export default function WorldExplorer({ world, universe, maps, allMaps, territories = NONE, pins = NONE, labels = NONE, theme, oceanSrc, reliefScale, radiusKm, peakKm, biomeLookup, paintOf, eraKey = '', existsIn, units = 'mi', showRoutes = true, onShowRoutes, onOpen }) {
  useMarkSpot('explore3d'); const el = useRef(null), core = useRef(null), planet = useRef(null), needle = useRef(null), spots = useRef(new Map()), wid = world?.id;
  const [kept, keep] = useKept('explore_layers', SHOWN, 'gol-explore-layers'), shown = useMemo(() => ({ ...SHOWN, ...kept, trade: showRoutes }), [kept, showRoutes]);
  const [height, setHeight] = useKept('explore_height', 1, 'gol-explore-height'), [pace, setPace] = useKept('explore_pace', 1, 'gol-explore-pace'), [yearly, keepYear] = useKept('explore_year', { seasons: true, days: true }, 'gol-explore-year');
  const [tool, setTool] = useState('pan'), [open, setOpen] = useState(''), [find, setFind] = useState(''), [at, setAt] = useState(null), [active, setActive] = useState(null), [done, setDone] = useState([0, 1]), [failed, setFailed] = useState(false), [notes, setNotes] = useState(NONE), [hinted, setHinted] = useKept('explore_hinted', false, 'gol-explore-hinted');
  const time = useWorldClock(world, universe), fineness = useDetail(), viewKey = `gol-explore-view:${wid}`;

  // ── what it is made of ──
  const live = useRef({}); live.current = { maps, allMaps, territories, pins, paintOf, existsIn, biomeLookup, shown, pace, height, onOpen };
  const now = useCallback((x) => { const f = live.current.existsIn; return !f || f(x.founded_era_id, x.until_era_id); }, []);
  // (built again only when something it shows has changed)
  const landSig = maps.map((m) => [m.id, m.updated_date, (m.canvas_data || '').length, m.globe_lat, m.globe_lng, m.globe_scale, m.globe_rotation, m._lift, m.sea_level, m.order_index].join('|')).join('\n');
  const [heightNow, setHeightNow] = useState(height); useEffect(() => { const t = setTimeout(() => setHeightNow(height), 500); return () => clearTimeout(t); }, [height]);
  const madeOf = [wid, landSig, eraKey, theme?.ocean, reliefScale, radiusKm, peakKm, heightNow, fineness, territories.map((t) => [t.id, t.map_id, t.points, t.color].join()).join('|')].join('\n');
  useEffect(() => {
    if (!wid || !el.current) return undefined; let made = null, on = true; setActive(null); setFailed(false); setDone([0, live.current.maps.length]);
    // roads and routes of the whole planet are asked for once
    const ways = Promise.all([base44.entities.Road.filter({ world_id: wid }, 'name', 5000), base44.entities.TradeRoute.filter({ world_id: wid }, 'name', 5000)]).then(([roads, routes]) => { const r = roads.filter(now); return { roads: r, trades: routeLines(routes.filter(now), r) }; });
    const linesOf = async (map) => {
      const [{ roads, trades }, rivers] = await Promise.all([ways, base44.entities.River.filter({ continent_id: map.id })]), { territories: ts, pins: ps } = live.current;
      return { rivers: rivers.filter((r) => !r.hidden && now(r)), roads: lanesCut(roads.filter((r) => r.map_id === map.id), map), trades: trades.filter((t) => t.map_id === map.id), borders: ts.filter((t) => t.map_id === map.id), pins: ps.filter((p) => p.map_id === map.id).map((p) => (landformById(p.landform) && !isCrystal(p) && !isHousePin(p) ? p : { ...p, landform: '' })) };
    };
    try {
      const old = load(viewKey), l = live.current;
      made = createPlanet(el.current, {
        radiusKm, peakKm, reliefScale, height: heightNow, maps: l.maps, allMaps: l.allMaps, ocean: { theme: theme?.ocean, src: oceanSrc }, biomeLookup: l.biomeLookup, paintOf: (m) => l.paintOf?.(m) || null, linesOf, borders: parseBorderStyle(''), worldPins: l.pins, start: old?.F?.length === 3 && old.H?.length === 3 ? old : null,
        told: { active: (map, view) => { if (!on) return; core.current = map ? view : null; setActive(map ? map.id : null); }, view: (v) => { if (!on) return; setAt((w) => (w && JSON.stringify(w) === JSON.stringify(v) ? w : v)); }, loading: (n, all) => { if (on) setDone([n, all]); }, tool: (t) => { if (on) setTool(t); } },
      });
      planet.current = made; made.setPace(l.pace); made.show({ ...l.shown }); if (import.meta.env.DEV) window.__planet = made;
    } catch (err) { console.error('The planet could not be shown', err); setFailed(true); }
    const save = () => { try { if (made) localStorage.setItem(viewKey, JSON.stringify(made.state())); } catch { /* storage unavailable */ } }, t = setInterval(save, 3000);
    return () => { on = false; clearInterval(t); save(); core.current = null; planet.current = null; made?.dispose(); };
  }, [madeOf]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { planet.current?.repaint(oceanSrc); }, [oceanSrc]);
  useEffect(() => { planet.current?.show({ ...shown }); }, [shown, madeOf]);
  useEffect(() => { planet.current?.setPace(pace); }, [pace]);

  // ── the clock: seasons on the land one is over, and the light of the day ──
  const landYear = useMemo(() => ({ seasons: yearly.seasons, days: false, falling: false }), [yearly.seasons]);
  useMapYear({ core, ready: active, clock: time.clock, shown: landYear, brushing: false, still });
  useEffect(() => {
    const { clock } = time; if (!clock || !yearly.days) { planet.current?.light(null); return undefined; } let lit = null;
    const step = () => { const p = planet.current, r = clock.on ? clock.read() : null; if (!p) return; if (!r) { if (lit) p.light(null); lit = null; return; } const sun = clock.daySeconds < 40 ? sunAt(0.5, r.lit) : r.sun, share = sun.along + (sun.day ? 0 : 2); if (lit?.p === p && Math.abs(lit.share - share) < 0.0012) return; lit = { p, share }; p.light(skyAt(sun, r.look, clock.year.lean, yearly.seasons ? r.spell : 0)); };
    step(); const t = setInterval(step, 200), deaf = clock.hear(() => { lit = null; step(); }); return () => { clearInterval(t); deaf(); };
  }, [time.clock, yearly.days, yearly.seasons, madeOf]);

  // ── names ──
  useEffect(() => { let on = true; if (wid) base44.entities.MapLabel.filter({ world_id: wid }).then((all) => { if (on) setNotes(all.filter((l) => l.map_id && l.text)); }).catch((err) => console.error(err)); return () => { on = false; }; }, [wid]);
  const byId = useMemo(() => new Map(allMaps.map((m) => [m.id, m])), [allMaps]), onLand = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);
  const names = useMemo(() => {
    const list = [], tall = (m) => 1.2 * (m.globe_scale || 0.5), on = (m, x, y) => { const W = m.width || 800, H = m.height || 600; return { L: m.id, x: (x / W - 0.5) * 40, z: ((y / H - 0.5) * 40 * H) / W }; };
    if (shown.lands) for (const m of maps) list.push({ id: `l${m.id}`, kind: 'land', text: m.name, P: dirOf(m.globe_lat || 0, m.globe_lng || 0), big: tall(m) * 0.8, L: m.id });
    if (shown.names) for (const t of territories) { const m = onLand.get(t.map_id), pts = m && parsePoints(t.points); if (!pts || pts.length < 3 || !t.name) continue; const [x, y] = centroid(pts), xs = pts.map((p) => p[0]); list.push({ id: `r${t.id}`, kind: 'realm', text: t.name, color: t.color, ...on(m, x, y), big: ((Math.max(...xs) - Math.min(...xs)) / (m.height || 600)) * tall(m) }); }
    if (shown.places) for (const p of pins) { const m = onLand.get(p.map_id); if (!m || isHousePin(p)) continue; const plan = byId.get(p.linked_map_id), kind = placeKind(plan), text = p.label || plan?.name; if (text || kind) list.push({ id: `p${p.id}`, kind: 'pin', pin: p.id, of: p, stands: kind, text, ...on(m, p.x, p.y), rank: RANK[kind] ?? 2 }); }
    if (shown.seas) for (const l of labels) if (l.text) list.push({ id: `s${l.id}`, kind: 'sea', text: l.text, look: l, P: dirOf(90 - l.y * 180, 180 - l.x * 360), big: ((l.size || 28) / 4096) * l.text.length * 0.6 * Math.PI * 2 });
    if (shown.notes) for (const l of notes) { const m = onLand.get(l.map_id); if (m && now(l)) list.push({ id: `n${l.id}`, kind: 'note', text: l.text, look: l, ...on(m, l.x, l.y), big: (((l.size || 16) * l.text.length * 0.6) / (m.height || 600)) * tall(m) }); }
    return list;
  }, [maps, territories, pins, labels, notes, shown, onLand, byId, now, eraKey]); // eslint-disable-line react-hooks/exhaustive-deps
  spots.current = names;
  useEffect(() => { names.forEach((n) => { if (n.look?.font) ensureFont(n.look.font); }); }, [names]);
  // (the planet moves the tags about; it is told what each of them is)
  const tagged = useRef(new Map()), hold = (id) => (n) => { if (n) tagged.current.set(id, n); else tagged.current.delete(id); };
  useEffect(() => { const p = planet.current; if (!p) return; p.spots.clear(); names.forEach((n) => p.spots.set(n.id, n)); p.tags.clear(); tagged.current.forEach((n, id) => { n.box = null; p.tags.set(id, n); }); p.wake(); }, [names, madeOf]);

  // ── doing something with it ──
  const pick = (t) => { setHinted(true); planet.current?.setTool(t); setTool(t); }, go = (f) => { setOpen(''); setFind(''); const p = planet.current; if (p) f(p); };
  const toPlace = (n) => go((p) => { const m = onLand.get(n.L), W = m.width || 800; p.toMap(n.L, (n.x / 40 + 0.5) * W, (n.z / 40) * W + (m.height || 600) / 2, { kingdom: 60, city: 5, town: 3, hamlet: 1.5, floorplan: 0.5 }[n.stands] ? { kingdom: 60, city: 5, town: 3, hamlet: 1.5, floorplan: 0.5 }[n.stands] / radiusKm : null); });
  const overMap = at?.over && onLand.get(at.over.id), openIt = () => { const p = planet.current, v = p?.where().over; if (v) onOpen?.({ id: v.id, name: v.name, x: v.x, y: v.y, share: Math.min(1.4, v.share), az: v.az, flat: false, shot: p.shot() }); };
  const list = useMemo(() => { const q = find.trim().toLowerCase(), ok = (t) => !q || (t || '').toLowerCase().includes(q), places = pins.filter((p) => onLand.has(p.map_id) && !isHousePin(p)).map((p) => { const m = onLand.get(p.map_id), W = m.width || 800, H = m.height || 600, plan = byId.get(p.linked_map_id); return { id: p.id, L: m.id, x: (p.x / W - 0.5) * 40, z: ((p.y / H - 0.5) * 40 * H) / W, text: p.label || plan?.name, stands: placeKind(plan), land: m.name }; }).filter((p) => p.text); const by = (a, b) => (a.text || a.name || '').localeCompare(b.text || b.name || '');
    return { lands: maps.filter((m) => ok(m.name)).sort(by), seas: labels.filter((l) => l.text && ok(l.text)).sort(by), places: places.filter((p) => ok(p.text) || ok(p.land)).sort(by).slice(0, 200) }; }, [find, maps, labels, pins, onLand, byId]);
  const bar = at && scaleBar(at.kmPx, units), { flying } = at || {}, menu = 'absolute left-0 top-11 z-30 max-h-[calc(100dvh-17rem)] overflow-y-auto rounded-xl p-3 text-xs', line = { borderColor: 'hsl(var(--border))' }, soft = { color: 'hsl(var(--muted-foreground))' }, row = 'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-[hsl(var(--muted))]';
  useEffect(() => { if (needle.current && at) needle.current.style.transform = `rotate(${(-at.az * 180) / Math.PI}deg)`; }, [at]);
  useEffect(() => { if (!open) return undefined; const shut = (e) => { if (!e.target.closest?.('[data-explore-menu]')) setOpen(''); }, esc = (e) => { if (e.key === 'Escape') setOpen(''); }; window.addEventListener('pointerdown', shut); window.addEventListener('keydown', esc); return () => { window.removeEventListener('pointerdown', shut); window.removeEventListener('keydown', esc); }; }, [open]);

  if (failed) return <div className="flex h-full items-center justify-center p-6 text-center text-sm"><p>The planet could not be shown in 3D on this device. The globe is still there under View.</p></div>;
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: '#04060d' }}>
      <div ref={el} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {names.map((n) => (n.kind === 'pin'
          ? <PlacePin key={n.id} ref={hold(n.id)} pin={n.of} kind={n.stands} small={n.rank > 2} name={n.text} title={`Go to ${n.text || 'this place'}`} still={flying} onClick={() => toPlace(n)} onWheel={(e) => planet.current?.wheelOn(e.nativeEvent)} />
          : <span key={n.id} ref={hold(n.id)} className="absolute left-0 top-0" style={{ visibility: 'hidden' }}><span className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-semibold" style={{ width: 'max-content', textShadow: n.look?.halo === false ? 'none' : HALO, fontFamily: n.look?.font || 'Georgia, serif', opacity: n.look?.opacity ?? 1, fontStyle: n.look?.italic ? 'italic' : undefined, textTransform: n.look?.text_case === 'upper' ? 'uppercase' : undefined, color: n.kind === 'sea' ? '#d9ecfb' : '#fff', fontSize: n.kind === 'land' ? 17 : n.kind === 'sea' ? 15 : 13, letterSpacing: n.kind === 'land' ? '.08em' : n.kind === 'pin' ? 0 : '.12em', ...(n.kind === 'realm' ? { borderBottom: `2px solid ${n.color || '#fff'}` } : {}) }}>{n.text}</span></span>))}
      </div>
      {!!maps.length && done[0] < 1 && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="rounded-2xl py-6" style={dockStyle}><LoadingTale label="Gathering the planet…" /></div></div>}

      <div className="pointer-events-none absolute left-4 right-16 top-4 flex flex-wrap items-start gap-2 [&>*]:pointer-events-auto">
        <div className="relative" data-explore-menu>
          <button onClick={() => setOpen((o) => (o === 'find' ? '' : 'find'))} aria-expanded={open === 'find'} className={chip} style={dockStyle}><LocateFixed className="h-4 w-4" /> Go to</button>
          {open === 'find' && <div className={`${menu} w-72 max-w-[calc(100vw-2rem)]`} style={dockStyle}>
            <label className="mb-2 flex items-center gap-2 rounded-md border px-2" style={line}><Search className="h-3.5 w-3.5 shrink-0" style={soft} /><input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a land, sea or place" aria-label="Find a land, sea or place" className="h-8 w-full bg-transparent outline-none" /></label>
            {!find && <button className={row} onClick={() => go((p) => p.whole())}><span className="flex items-center gap-2"><Globe2 className="h-3.5 w-3.5" /> The whole planet</span></button>}
            {!!list.lands.length && <p className="px-2 pb-1 pt-2 font-semibold" style={soft}>Landmasses</p>}{list.lands.map((m) => <button key={m.id} className={row} onClick={() => go((p) => p.toLand(m.id))}>{m.name}</button>)}
            {!!list.seas.length && <p className="px-2 pb-1 pt-2 font-semibold" style={soft}>Labels on the globe</p>}{list.seas.map((l) => <button key={l.id} className={row} onClick={() => go((p) => p.toSea(90 - l.y * 180, 180 - l.x * 360, 300 / radiusKm))}>{l.text}</button>)}
            {!!list.places.length && <p className="px-2 pb-1 pt-2 font-semibold" style={soft}>Places</p>}{list.places.map((n) => <button key={n.id} className={row} onClick={() => toPlace(n)}><span className="truncate">{n.text}</span><span className="shrink-0" style={soft}>{n.land}</span></button>)}
            {!!find && !list.lands.length && !list.seas.length && !list.places.length && <p className="px-2 py-1" style={soft}>Nothing by that name here.</p>}
          </div>}
        </div>
        <div className="relative" data-explore-menu>
          <button onClick={() => setOpen((o) => (o === 'layers' ? '' : 'layers'))} aria-expanded={open === 'layers'} className={chip} style={dockStyle}><Layers className="h-4 w-4" /> Layers</button>
          {open === 'layers' && <div className={`${menu} w-56 space-y-1`} style={dockStyle}>
            {LAYERS.map(([k, label]) => <label key={k} className="flex cursor-pointer items-center gap-2 py-0.5"><input type="checkbox" checked={shown[k] !== false} onChange={(e) => (k === 'trade' ? onShowRoutes?.(e.target.checked) : keep((s) => ({ ...s, [k]: e.target.checked })))} /> {label}</label>)}
            <label className="block border-t pt-2" style={line}>Mountain height {height}×<input type="range" min="0.5" max="2.5" step="0.25" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="mt-1 w-full" /></label>
            <div className="border-t pt-2" style={line}><DetailSetting /></div>
          </div>}
        </div>
        {time.clock && <ClockChip world={world} {...time} className={chip} style={dockStyle} panel={{ className: 'absolute left-0 top-11 z-40 max-h-[calc(100dvh-13rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto rounded-xl p-3 text-xs', style: dockStyle }}>
          <Tick on={yearly.seasons} onChange={(seasons) => keepYear((y) => ({ ...y, seasons }))}>Show the seasons on the land</Tick>
          <Tick on={yearly.days} onChange={(days) => keepYear((y) => ({ ...y, days }))}>Day and night near the ground</Tick>
        </ClockChip>}
        {overMap && at.over.land && onOpen && !flying && at.over.share < 1.6 && <button onClick={openIt} className={chip} style={dockStyle} title={`Open the 3D map of ${overMap.name} at this spot, to walk there or change things`}><Footprints className="h-4 w-4" /> Open {overMap.name}</button>}
      </div>
      <button onClick={() => planet.current?.north()} title="Face north" aria-label="Face north" className="absolute right-4 top-4 h-11 w-11 rounded-full" style={dockStyle}>
        <span ref={needle} className="absolute inset-0 flex flex-col items-center justify-center text-[9px] font-bold leading-none"><span>N</span><span className="mt-0.5" style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderBottom: '11px solid #c0503c' }} /><span style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '7px solid currentColor', opacity: 0.4 }} /></span>
      </button>
      <div className="absolute bottom-20 right-4 flex flex-col items-center rounded-xl p-1 sm:bottom-4" style={dockStyle}>
        <button onClick={() => planet.current?.zoom(0.5)} className={round} title={flying ? 'Fly lower' : 'Closer'} aria-label={flying ? 'Fly lower' : 'Closer'}><Plus className="h-4 w-4" /></button>
        <button onClick={() => planet.current?.zoom(2)} className={round} title={flying ? 'Fly higher' : 'Further away'} aria-label={flying ? 'Fly higher' : 'Further away'}><Minus className="h-4 w-4" /></button>
        <button onClick={() => planet.current?.whole()} className={round} title="See the whole planet" aria-label="See the whole planet"><Globe2 className="h-4 w-4" /></button>
      </div>
      <div className="pointer-events-none absolute bottom-20 left-4 max-w-[calc(100%-6rem)] space-y-2 md:bottom-4 md:max-w-[calc(50%-11rem)]">
        {!hinted && <p className="hidden w-fit rounded-lg px-3 py-1.5 text-xs md:block" style={dockStyle}>{TOOLS.find((t) => t.id === tool)?.hint}</p>}
        {done[0] < done[1] && done[0] > 0 && <p role="status" className="w-fit rounded-lg px-3 py-1.5 text-xs" style={dockStyle}>Drawing the landmasses… {done[0]} of {done[1]}</p>}
        {at && <div className="w-max max-w-full rounded-lg px-3 py-1.5 text-xs" style={dockStyle}>
          <div className="flex flex-wrap items-center gap-x-3"><span className="flex items-center gap-1" title="How high up you are"><Mountain className="h-3 w-3" />{far(at.alt, units)}</span>{!!overMap && <span className="truncate font-medium">{at.over.land ? overMap.name : `By ${overMap.name}`}</span>}{!overMap && at.km < radiusKm * 0.6 && <span style={soft}>At sea</span>}<span className="hidden items-center gap-1 sm:flex" style={soft}><Compass className="h-3 w-3" />{Math.abs(at.lat).toFixed(1)}° {at.lat < 0 ? 'S' : 'N'}, {Math.abs(at.lng).toFixed(1)}° {at.lng < 0 ? 'E' : 'W'}</span></div>
          {bar && !flying && <><div className="mt-1">{bar.label}</div><div className="mt-0.5 h-1.5 border-x-2 border-b-2 border-current" style={{ width: bar.px }} /></>}
        </div>}
      </div>
      {flying && <div className="absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-xl px-3 py-2 text-xs" style={dockStyle}>
        <button onClick={() => planet.current?.pause()} className="flex h-8 items-center gap-1.5 rounded-md px-2 font-medium" style={at.stopped ? chosen : { background: 'hsl(var(--muted))' }}>{at.stopped ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}{at.stopped ? 'Fly on' : 'Hover'}</button>
        <label className="flex items-center gap-2">Speed<input type="range" min="-2" max="2" step="0.25" value={Math.log2(pace)} onChange={(e) => setPace(2 ** Number(e.target.value))} className="w-24 sm:w-32" aria-label="Flying speed" /></label>
        <button onClick={() => pick('pan')} className="h-8 rounded-md border px-2 hover:bg-[hsl(var(--muted))]" style={line}>Stop flying</button>
      </div>}
      <MapDock items={TOOLS} value={tool} onChange={pick} />
    </div>
  );
}
