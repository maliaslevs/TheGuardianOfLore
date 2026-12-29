import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, ExternalLink, Footprints, Image as ImageIcon, Loader2, Map as MapIcon, X, ZoomIn, ZoomOut } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { KIND_INFO, mapKind } from '@/lib/mapKinds';
import { chartOf, spotAt, wayTo } from '@/lib/room/chart';
import { panel } from '@/components/room/RoomFrame';
import { insideOn, materialOf } from '@/lib/room/inside/skins';
import { sound } from '@/lib/room/use/sounds';
import '@/components/room/inside/unroll.css';

const START = { z: 1, x: 0, y: 0 }, tab = 'rounded px-2 py-1.5 text-xs hover:bg-white/15', main = 'flex items-center gap-1.5 rounded-lg bg-amber-300 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-amber-200 disabled:opacity-50', side = 'flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-2 text-xs hover:bg-white/10';
const canvasSize = 1536, MOST = 4096; // dots across the whole sheet · across the part looked at, at most

// A map shown inside the room, to zoom and drag around, and to travel by:
// choose a spot and walk there, or a room of a floorplan and step into it.
// It is drawn in lines, so that it stays sharp however close you look.
//   src: a saved picture of it (from the piece), to look at instead
//   look, font, floor, spot: as it lies on the table · here: the room you are in
//   onOpen(address): the Map Studio · onTravel(address): somewhere on a map
export default function RoomMapViewer({ mapId, src, look: paperLook = '', font, floor = '', spot = null, here = '', design, onOpen, onTravel, onClose }) {
  const rolls = !!design && insideOn(design), light = rolls && materialOf(design) === 'light', look = paperLook || (light ? 'light' : 'line'), [ar, setAr] = useState(0); // it unrolls (or, made of light, comes up) as it is opened · the shape of its picture
  const [trail, setTrail] = useState([{ id: mapId, floor }]), { id, floor: level } = trail[trail.length - 1], first = trail.length === 1;
  const [map, setMap] = useState(null), [chart, setChart] = useState(null), [photo, setPhoto] = useState(false), [view, setView] = useState(START);
  const [chosen, setChosen] = useState(spot), [way, setWay] = useState(null), [over, setOver] = useState(null);
  const drag = useRef(null), sheet = useRef(null), paper = useRef(null), box = useRef(null), [room, setRoom] = useState([0, 0]);
  useEffect(() => { let on = true; setMap(null); base44.entities.WorldMap.get(id).then((m) => on && setMap(m || false)).catch(() => on && setMap(false)); return () => { on = false; }; }, [id]);
  useEffect(() => { const key = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setRoom([e.contentRect.width, e.contentRect.height])); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const pic = first ? src : '', drawn = !(photo && pic);
  useEffect(() => { if (!drawn) return undefined; let on = true; setChart(null); chartOf(id, { look, font, floor: level, size: canvasSize, lines: true }).then((c) => on && setChart(c || false)).catch((err) => { console.error(err); if (on) setChart(false); }); return () => { on = false; }; }, [drawn, id, level, look, font]);
  const seen = drawn ? !!chart : !!pic && !!ar; useEffect(() => { if (seen && rolls) sound(light ? 'boop' : 'unroll'); }, [seen, id, rolls, light]);
  useEffect(() => { const c = paper.current; if (!c || !chart) return; c.width = chart.canvas.width; c.height = chart.canvas.height; c.getContext('2d').drawImage(chart.canvas, 0, 0); }, [chart, drawn]);
  const wide = drawn ? chart?.ar : ar, edge = rolls && !light ? [84, 60] : [24, 24], fit = wide && room[0] ? Math.min((room[0] - edge[0]) / wide, room[1] - edge[1]) : 0;
  // the part looked at, drawn again at the size it is seen
  const close = useRef(null), wide0 = drawn && chart ? chart.ar : 0;
  useEffect(() => {
    const c = close.current; if (!c || !chart?.paint || !wide0 || !room[0]) return undefined;
    const t = setTimeout(() => {
      const w = fit * wide0, h = fit, z = view.z, more = 0.08, cut = (v, a) => Math.max(0, Math.min(a, v)), l = cut((-room[0] * (0.5 + more) - view.x) / z + w / 2, w), r = cut((room[0] * (0.5 + more) - view.x) / z + w / 2, w), a = cut((-room[1] * (0.5 + more) - view.y) / z + h / 2, h), b = cut((room[1] * (0.5 + more) - view.y) / z + h / 2, h);
      if (r - l < 1 || b - a < 1) return; const dots = Math.min((window.devicePixelRatio || 1) * z, MOST / (r - l), MOST / (b - a)), k = chart.canvas.width / w; c.width = Math.round((r - l) * dots); c.height = Math.round((b - a) * dots);
      Object.assign(c.style, { left: `${l}px`, top: `${a}px`, width: `${r - l}px`, height: `${b - a}px` }); chart.paint(c, { scale: dots / k, left: l * k, top: a * k, zoom: z });
    }, 90);
    return () => clearTimeout(t);
  }, [chart, wide0, view, room]);
  useEffect(() => { setWay(null); if (!chart || !chosen) return undefined; let on = true; wayTo(chart, chosen).then((w) => on && setWay(w)).catch((err) => { console.error(err); if (on) setWay({ sorry: 'The way there could not be found. Please try again.' }); }); return () => { on = false; }; }, [chart, chosen]);

  const zoom = (k) => setView((v) => ({ ...v, z: Math.min(8, Math.max(0.5, v.z * k)) }));
  const show = (list) => { setTrail(list); setChosen(null); setOver(null); setView(START); }, step = (next, f = '') => { show([...trail, { id: next, floor: f }]); };
  const toFloor = (f) => { setTrail((t) => [...t.slice(0, -1), { ...t[t.length - 1], floor: f }]); setChosen(null); setOver(null); };
  const pointed = (e) => { const r = sheet.current?.getBoundingClientRect(); return r && chart ? spotAt(chart, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 0.022 / Math.max(1, view.z * 0.7)) : null; };
  const nameOf = (s) => (s?.room ? s.room.name : s?.place ? s.place.name || 'A place' : s ? (s.dry ? 'This spot' : 'Open water') : '');
  const places = useMemo(() => (chart ? (chart.kind === 'floorplan' ? chart.rooms.map((r) => ({ key: r.id, name: r.name, spot: { room: r } })) : chart.places.filter((p) => p.name).map((p) => ({ key: p.id, name: p.name, spot: { place: p } }))).sort((a, b) => a.name.localeCompare(b.name)) : []), [chart]);
  const size = { width: Math.max(0, fit * (wide || 1)), height: Math.max(0, fit) },
    roll = (inner) => <><div className="mu-paper absolute inset-0">{inner}</div>{rolls && !light && <><span className="mu-roller mu-l" aria-hidden="true" /><span className="mu-roller mu-r" aria-hidden="true" /></>}</>, rolled = rolls ? `mu mu-open ${light ? 'mu-light' : ''} ${drawn && look === 'blue' ? 'mu-blue' : ''}` : '', K = 1000, at = (x, y) => { const [u, v] = chart.on(x, y); return [u * K, (v * K) / chart.ar]; };
  const place = chosen?.place, building = place?.kind === 'floorplan' ? place.map : '', staying = !!chosen?.room && chosen.room.id === here, mark = chosen && !chosen.room && chart && at(...(place ? [place.x, place.y] : [chosen.x, chosen.y]));
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-label={map ? `Map of ${map.name || 'an unnamed place'}` : 'Map'} className="flex h-[85vh] w-[min(1100px,95vw)] flex-col overflow-hidden rounded-xl backdrop-blur-md" style={panel} onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-2 border-b border-white/15 px-3 py-2">
          {first ? <MapIcon className="h-4 w-4 opacity-80" /> : <button className="rounded p-1.5 hover:bg-white/15" onClick={() => show(trail.slice(0, -1))} title="Back to the map before" aria-label="Back to the map before"><ArrowLeft className="h-4 w-4" /></button>}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{map ? map.name || 'Untitled map' : map === false ? 'This map no longer exists' : 'Opening the map…'}</p>{map && <p className="text-xs opacity-70">{KIND_INFO[mapKind(map)]?.label}</p>}</div>
          {drawn && chart?.floors?.length > 1 && <select aria-label="Floor" value={chart.floor.id} onChange={(e) => toFloor(e.target.value)} className="h-8 max-w-40 rounded-md border border-white/20 bg-slate-900 px-1.5 text-xs">{chart.floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}
          {drawn && places.length > 0 && <select aria-label={chart.kind === 'floorplan' ? 'Choose a room' : 'Choose a place'} value={chosen?.room?.id || place?.id || ''} onChange={(e) => setChosen(places.find((p) => p.key === e.target.value)?.spot || null)} className="h-8 max-w-44 rounded-md border border-white/20 bg-slate-900 px-1.5 text-xs"><option value="">{chart.kind === 'floorplan' ? 'Choose a room…' : 'Choose a place…'}</option>{places.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select>}
          {map && pic && <button className={`flex items-center gap-1 ${tab}`} onClick={() => { setPhoto((v) => !v); setChosen(null); setView(START); }}>{drawn ? <><ImageIcon className="h-3.5 w-3.5" /> See the picture</> : <><MapIcon className="h-3.5 w-3.5" /> See the map</>}</button>}
          <button className="rounded p-1.5 hover:bg-white/15" onClick={() => zoom(1 / 1.25)} title="Zoom out" aria-label="Zoom out"><ZoomOut className="h-4 w-4" /></button>
          <button className="rounded p-1.5 hover:bg-white/15" onClick={() => zoom(1.25)} title="Zoom in" aria-label="Zoom in"><ZoomIn className="h-4 w-4" /></button>
          {map && <button className={`flex items-center gap-1 ${tab}`} onClick={() => onOpen(`/world/${map.world_id}/map?map=${map.id}`)}><ExternalLink className="h-3.5 w-3.5" /> Open in Map Studio</button>}
          <button className="rounded p-1.5 hover:bg-white/15" onClick={onClose} title="Close" aria-label="Close the map"><X className="h-4 w-4" /></button>
        </div>
        <div ref={box} className="relative flex-1 touch-none overflow-hidden bg-black/40" style={{ cursor: over ? 'pointer' : 'grab' }}
          onWheel={(e) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - view.x, y: e.clientY - view.y, from: [e.clientX, e.clientY], far: false }; }}
          onPointerMove={(e) => { const d = drag.current; if (!d) { if (drawn) setOver(pointed(e)); return; } if (!d.far && Math.hypot(e.clientX - d.from[0], e.clientY - d.from[1]) < 5) return; d.far = true; setView((v) => ({ ...v, x: e.clientX - d.x, y: e.clientY - d.y })); }}
          onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.far && drawn) setChosen(pointed(e)); }} onPointerCancel={() => { drag.current = null; }} onPointerLeave={() => setOver(null)}>
          {drawn && chart ? (
            <div key={`${id}:${level}:drawn`} ref={sheet} className={`absolute left-1/2 top-1/2 ${rolled}`} style={{ ...size, transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px)) scale(${view.z})` }}>
              {roll(<><canvas ref={paper} className="absolute inset-0 h-full w-full select-none" /><canvas ref={close} className="absolute select-none" aria-hidden="true" />
              <svg viewBox={`0 0 ${K} ${K / chart.ar}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                {chart.rooms.map((r) => { const on = chosen?.room?.id === r.id, near = over?.room?.id === r.id; return (on || near || r.id === here) && <path key={r.id} fillRule="evenodd" d={[r.poly, ...r.holes.map((h) => h.poly)].map((p) => `M${p.map((q) => at(...q).map((v) => v.toFixed(1)).join(' ')).join('L')}Z`).join('')} fill={on ? 'rgba(255,190,60,.38)' : near ? 'rgba(255,190,60,.2)' : 'rgba(80,150,220,.2)'} stroke={on ? '#b4690e' : near ? '#c98a2b' : '#3d7fb8'} strokeWidth={3} />; })}
                {over?.place && over.place !== place && (([x, y]) => <circle cx={x} cy={y} r={15 / view.z ** 0.5} fill="rgba(255,190,60,.3)" stroke="#c98a2b" strokeWidth={2.5} />)(at(over.place.x, over.place.y))}
                {mark && <g transform={`translate(${mark[0]} ${mark[1]}) scale(${1 / view.z ** 0.5})`}><circle r={17} fill="rgba(255,190,60,.35)" stroke="#b4690e" strokeWidth={3} /><circle r={4.5} fill="#8c1c13" /></g>}
              </svg></>)}
            </div>
          ) : !drawn && pic ? <div key={`${id}:picture`} className={`absolute left-1/2 top-1/2 ${ar ? rolled : 'invisible'}`} style={{ ...size, transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px)) scale(${view.z})` }}>{roll(<img src={pic} alt={map?.name || 'Map'} draggable={false} onLoad={(e) => setAr(e.target.naturalWidth / e.target.naturalHeight || 1)} className="absolute inset-0 h-full w-full select-none" />)}</div>
            : <div className="flex h-full items-center justify-center gap-2 text-sm opacity-75">{map === false ? 'This map no longer exists.' : chart === false ? 'This map could not be drawn. Please try again.' : <><Loader2 className="h-4 w-4 animate-spin" /> Unrolling the map…</>}</div>}
          {drawn && over && !drag.current?.far && nameOf(over) && !(over.x !== undefined && over.dry) && <p className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-full px-3 py-1 text-xs" style={panel}>{nameOf(over)}</p>}
        </div>
        {drawn && chart && (
          <div aria-live="polite" className="flex min-h-14 flex-wrap items-center gap-2 border-t border-white/15 px-3 py-2 text-xs">
            {!chosen ? <p className="opacity-80">{chart.kind === 'floorplan' ? 'Click a room to step into it.' : 'Click a place, or any spot on land, to travel there.'} Scroll to zoom, drag to move the map.</p> : (
              <>
                <p className="min-w-0 flex-1"><b className="block truncate text-sm">{nameOf(chosen)}</b><span className="opacity-75">{staying ? 'You are here.' : way?.sorry || (!way ? 'Finding the way…' : chosen.room ? 'Step straight into this room.' : place?.map ? KIND_INFO[place.kind]?.label : 'You will arrive here on foot, on the 3D map.')}</span></p>
                {place?.map && place.map !== id && <button className={side} onClick={() => step(place.map)}><MapIcon className="h-3.5 w-3.5" /> Open its map</button>}
                {building && <button className={side} onClick={() => onTravel(`/world/${map.world_id}/room/${building}`)}><DoorOpen className="h-3.5 w-3.5" /> Step inside</button>}
                {!staying && way?.to && <button className={main} onClick={() => onTravel(way.to)}>{chosen.room ? <><DoorOpen className="h-3.5 w-3.5" /> Step into {chosen.room.name}</> : <><Footprints className="h-3.5 w-3.5" /> Walk here</>}</button>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
