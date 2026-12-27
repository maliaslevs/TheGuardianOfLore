import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { drawPlan, floorsTopDown, parsePlan } from '@/lib/floorplan';
import { compass, parseRef, readRoom } from '@/lib/room/place';

// Choose the room a planet's office lives in: a building, a floor, then a
// room on its plan (or from the list beside it).
export default function RoomPicker({ noun, world, maps, onChoose, onBuild, onClose, style }) {
  const buildings = useMemo(() => maps.filter((m) => m.map_kind === 'floorplan'), [maps]);
  const now = parseRef(world.office_room);
  const [bid, setBid] = useState(now?.map_id || buildings[0]?.id || '');
  const plan = useMemo(() => { const b = buildings.find((m) => m.id === bid); return b ? parsePlan(b.canvas_data, b.building_type) : null; }, [buildings, bid]);
  const [fid, setFid] = useState(now?.floor_id || '');
  const floor = plan?.floors.find((f) => f.id === fid) || plan?.floors.find((f) => f.rooms.length) || plan?.floors[0];
  const [hot, setHot] = useState('');
  const [placed, setPlaced] = useState(true);
  const [canvas, setCanvas] = useState(null);
  const faces = floor?._faces?.rooms || [];
  const view = useMemo(() => { // fit the drawing round this floor's rooms
    const pts = faces.flatMap((f) => f.poly); if (!pts.length) return null;
    const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), x0 = Math.min(...x) - 0.8, y0 = Math.min(...y) - 0.8, w = Math.max(...x) + 0.8 - x0, h = Math.max(...y) + 0.8 - y0;
    return { x0, y0, w, h, c: Math.min(380 / w, 280 / h) };
  }, [floor]);
  useEffect(() => {
    if (!canvas || !view) return;
    const k = 2, ctx = canvas.getContext('2d'); canvas.width = view.w * view.c * k; canvas.height = view.h * view.c * k;
    ctx.setTransform(k, 0, 0, k, -view.x0 * view.c * k, -view.y0 * view.c * k); drawPlan(ctx, plan, floor, view.c, { grid: false, selectedRoom: hot || (now?.map_id === bid ? now.room_id : null) });
  }, [canvas, view, hot, plan, floor]);
  useEffect(() => { let live = true; if (bid) base44.entities.MapPin.filter({ linked_map_id: bid }).then((p) => { if (live) setPlaced(p.length > 0); }).catch(() => {}); return () => { live = false; }; }, [bid]);
  const choose = (room) => onChoose({ map_id: bid, floor_id: floor.id, room_id: room.id });

  return (
    <div role="dialog" aria-label={`Choose the ${noun}'s room`} className="absolute left-1/2 top-1/2 z-30 max-h-[88vh] w-[min(46rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl p-5 text-sm shadow-2xl backdrop-blur-md" style={style}>
      <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold">Where is {world.name}’s {noun}?</h2><p className="mt-1 text-xs opacity-80">Pick a room from one of this planet’s floorplans. The {noun} takes that room’s size and floor, and looks out the way its windows face.</p></div>
        <button aria-label="Close" onClick={onClose} className="rounded p-1 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
      {!buildings.length ? (
        <p className="mt-5 rounded-lg border border-white/20 p-4">This planet has no floorplans yet. <button className="font-bold underline" onClick={onBuild}>Make one from this {noun}</button> and build out from there. Or in <Link to={`/world/${world.id}/map`} className="underline">Map Studio</Link>, choose New Map and then a building, draw its rooms, and come back here.</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <label>Building<select value={bid} onChange={(e) => { setBid(e.target.value); setFid(''); }} className="mt-1 block w-48 rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white">{buildings.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            {plan?.floors.length > 1 && <label>Floor<select value={floor?.id} onChange={(e) => setFid(e.target.value)} className="mt-1 block w-48 rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white">{floorsTopDown(plan).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
          </div>
          {!placed && <p className="mt-3 text-xs" style={{ color: '#ffd38a' }}>This building isn’t on a map yet, so the windows will show an imagined view until you place it.</p>}
          <div className="mt-4 flex flex-col gap-4 sm:flex-row">
            {view && <canvas ref={setCanvas} className="shrink-0 cursor-pointer self-start rounded-lg" style={{ width: view.w * view.c, height: view.h * view.c }} aria-hidden="true"
              onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), p = [(e.clientX - r.left) / view.c + view.x0, (e.clientY - r.top) / view.c + view.y0]; setHot(roomAt(faces, p)); }} onMouseLeave={() => setHot('')} onClick={() => { const r = floor.rooms.find((x) => x.id === hot); if (r) choose(r); }} />}
            <ul className="max-h-72 min-w-0 flex-1 space-y-1 overflow-y-auto">
              {floor?.rooms.map((r) => { const info = readRoom(plan, floor, r), mine = now?.map_id === bid && now.room_id === r.id; return (
                <li key={r.id}><button onClick={() => choose(r)} onMouseEnter={() => setHot(r.id)} onMouseLeave={() => setHot('')} onFocus={() => setHot(r.id)} className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left hover:bg-white/10" style={{ borderColor: mine ? '#ffd38a' : 'rgba(255,255,255,.16)' }}>
                  <span className="min-w-0 flex-1"><b className="block truncate">{r.name || 'Unnamed room'}</b><span className="text-xs opacity-75">{info.windows ? `${info.windows} window${info.windows > 1 ? 's' : ''} · looks ${compass(info.heading)}` : `No windows drawn · will look ${compass(info.heading)}`}</span></span>{mine && <Check className="h-4 w-4" aria-label="The control room now" />}
                </button></li>); })}
              {!floor?.rooms.length && <li className="text-xs opacity-75">This floor has no closed rooms yet.</li>}
            </ul>
          </div>
          {now && <button onClick={() => onChoose(null)} className="mt-4 text-xs underline opacity-80">Take the {noun} out of this building</button>}
        </>
      )}
    </div>
  );
}
const roomAt = (faces, [x, y]) => { const inside = (poly) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; }; return faces.filter((f) => inside(f.poly)).sort((p, q) => p.area - q.area)[0]?.roomId || ''; };
