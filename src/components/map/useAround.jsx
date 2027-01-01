import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Waves } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { riverLines } from '@/lib/landscape/land';
import { placeKind, standsOn } from '@/lib/landscape/places3d';
import { readPoints } from '@/lib/landscape/tableMap';
import { ROAD_STYLES, roadLine } from '@/lib/roadPath';
import { createAround } from '@/lib/world3d/around';
import { TABLE } from '@/lib/world3d/place';

// What lies past the edge of the 3D map: the open sea with the other landmasses of the planet in it, their towns, and the sea lanes drawn on their maps.
//   core: the scene of the map · ocean: { src, theme, lands } · shown: whether it is wanted
const placed = (m) => [m.id, m.globe_lat, m.globe_lng, m.globe_rotation, m.globe_scale, m.width, m.height, m._lift || 0];
export default function useAround({ core, ready, map, maps, ocean, floats, shown, paintOf, eraKey, riverEras, biomeLookup, height, worldPins, onNeedPins, retag }) {
  const root = !floats && ocean?.lands.find((m) => m.id === map.id) || null, on = !!root && shown, [built, setBuilt] = useState(false), now = useRef({}), [lands, setLands] = useState([]), [here, setHere] = useState(null), [theirs, setTheirs] = useState([]);
  now.current = { root, ocean, paintOf, riverEras, biomeLookup, retag }; useEffect(() => { if (ready) setBuilt(true); }, [ready]);
  const sig = on && built ? JSON.stringify([placed(root), ocean.lands.filter((m) => m.id !== map.id).map((m) => [...placed(m), m.name, m.updated_date, m.heightmap_url, m.sea_level, (m.canvas_data || '').length]), ocean.theme, eraKey, height]) : '', src = ocean?.src || null;
  useEffect(() => {
    const s = core.current; if (!sig || !s?.editor) return undefined; const { root: me, ocean: sea, biomeLookup: look } = now.current, land = s.editor.land, { cols, rows } = land, told = () => { s.dirty = 4; };
    const a = createAround({ scene: s.scene, map: me, land, lands: sea.lands, ocean: sea, exaggeration: height, eraKey, biomeLookup: look, paintOf: (m) => now.current.paintOf?.(m), onChange: told,
      own: (x, z) => s.editor.land.up((x / TABLE + 0.5) * (cols - 1), (z / a.out.seat.depth + 0.5) * (rows - 1)) > 0,
      riversOf: async (m) => { const { riverEras: e } = now.current; return riverLines((await base44.entities.River.filter({ continent_id: m.id })).filter((r) => !r.hidden && (!e?.existsIn || e.existsIn(r.founded_era_id, r.until_era_id, e.eraId)))); },
      onLand: (l) => { setLands(l.map((o) => ({ ...o }))); } });
    Object.defineProperty(a, 'wide', { get: () => wideOf(a, s.camera) }); s.around = a; setLands(a.lands.map((o) => ({ ...o }))); told();
    // what one is over, once the view has left the map
    const t = setInterval(() => { const { x, z } = s.controls.target, out = !s.walk && !a.within(x, z), spot = out ? at(a, x, z) : null; setHere((h) => { const key = spot && (spot.on || 'sea'); return (h?.key || null) === key && (!h || h.x === x) ? h : spot && { ...spot, key, x }; }); }, 350);
    return () => { clearInterval(t); if (s.around === a) s.around = null; a.dispose(); setHere(null); setLands([]); s.dirty = 4; };
  }, [sig, src]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { now.current.retag?.(); core.current?.wake?.(); }, [lands, ready, worldPins]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (on) onNeedPins?.(); }, [on, onNeedPins]);

  // the sea lanes drawn on the maps of the others
  const world = map.world_id; useEffect(() => { if (!on || !world) return undefined; let live = true; base44.entities.Road.filter({ world_id: world, style: 'sea' }).then((l) => live && setTheirs(l.filter((r) => r.map_id !== map.id)), (err) => console.error(err)); return () => { live = false; }; }, [on, world, map.id]);
  const toMap = (p) => { const d = core.current?.around?.out.seat.depth || 30; return [(p.x / TABLE + 0.5) * (map.width || 800), (p.z / d + 0.5) * (map.height || 600)]; };
  const lanes = useMemo(() => {
    const a = core.current?.around; if (!a || !lands.length) return []; const e = riverEras, torn = a.out.seat.rho;
    return theirs.filter((r) => !e?.existsIn || e.existsIn(r.founded_era_id, r.until_era_id, e.eraId)).flatMap((r) => {
      const o = a.lands.find((q) => q.id === r.map_id); if (!o) return []; const parts = [[]]; let last = null;
      for (const [x, y] of roadLine(readPoints(r.points), ROAD_STYLES.sea?.straight, 8)) { const p = a.from(o, x, y); if (last && Math.hypot(p.x - last.x, p.z - last.z) > torn) parts.push([]); parts[parts.length - 1].push(toMap(p)); last = p; } // (cut where it goes round the far side)
      return parts.filter((l) => l.length > 1).map((points, i) => ({ id: `far-${r.id}-${i}`, style: 'sea', width: r.width, points }));
    });
  }, [theirs, lands, riverEras?.eraId]); // eslint-disable-line react-hooks/exhaustive-deps

  // their towns and kingdoms, which lanes can lead to
  const towns = useMemo(() => {
    const a = core.current?.around; if (!a || !lands.length) return []; const byId = new Map(maps.map((m) => [m.id, m])), e = riverEras;
    return worldPins.flatMap((p) => { const o = p.map_id !== map.id && a.lands.find((q) => q.id === p.map_id), m = o && (!e?.existsIn || e.existsIn(p.founded_era_id, p.until_era_id, e.eraId)) && standsOn(p, byId), kind = m && placeKind(m); if (!kind || kind === 'floorplan') return []; const q = a.from(o, p.x, p.y); return [{ id: p.id, name: p.label || m.name, land: o.name, x: q.x, z: q.z, y: 0 }]; }).slice(0, 300);
  }, [worldPins, maps, lands, riverEras?.eraId]); // eslint-disable-line react-hooks/exhaustive-deps

  const fly = (x, z, far) => { const s = core.current; s.go(new THREE.Vector3(x, far * 0.92, z + far * 0.46), new THREE.Vector3(x, 0, z)); };
  return {
    on: on && built, here, lanes, spots: towns.map(toMap), at: (x, z) => at(core.current.around, x, z),
    marks: () => !lands.length ? [] : [[`a${map.id}`, new THREE.Vector3(0, 0, 0)], ...lands.map((o) => [`a${o.id}`, new THREE.Vector3(o.x, o.floats ? o.y : o.tall || 0, o.z)]), ...towns.map((t) => [`t${t.id}`, new THREE.Vector3(t.x, 0, t.z)])],
    seeAll: () => { const s = core.current, a = s?.around; if (!a) return; const [x0, x1, z0, z1] = a.span; fly((x0 + x1) / 2, (z0 + z1) / 2, wideOf(a, s.camera)); },
    // names and dots on the map · busy: something is being drawn or put down, which must not be caught by them
    tags: (kept, busy) => { const keep = (id) => (n) => { if (n) kept.current.set(id, n); else kept.current.delete(id); }, held = 'absolute left-0 top-0'; return !on ? null : [
      ...towns.map((t) => <span key={`t${t.id}`} ref={keep(`t${t.id}`)} className={held} style={{ visibility: 'hidden' }}><span title={`${t.name}, on ${t.land}`} className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${busy ? '' : 'pointer-events-auto'}`} style={{ background: 'hsl(var(--primary))', borderColor: '#fff' }} /></span>),
      ...[{ id: map.id, name: map.name, x: 0, z: 0, wide: TABLE }, ...lands].map((o) => <span key={`a${o.id}`} ref={keep(`a${o.id}`)} className={held} style={{ visibility: 'hidden' }}><button type="button" title={`Look at ${o.name}`} onClick={() => fly(o.x, o.z, Math.max(8, o.wide * 1.1))} onWheel={(e) => core.current?.wheelOn(e.nativeEvent)} className={`absolute bottom-1 left-0 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold shadow ${busy ? 'pointer-events-none' : 'pointer-events-auto'}`} style={{ background: 'hsl(var(--popover) / .88)', color: 'hsl(var(--popover-foreground))' }}>{o.name}</button></span>),
    ]; },
  };
}
// how far off all of it can be seen at once
const wideOf = (a, camera) => { const [x0, x1, z0, z1] = a.span; return Math.max(z1 - z0, (x1 - x0) / Math.max(0.6, camera.aspect), 24) * 1.9; };
// which landmass's map lies there and where on it, or where on the globe the open sea is
const at = (a, x, z) => { const q = a.landAt(x, z); return q ? { on: q.o.id, name: q.o.name, x: q.x, y: q.y } : { ...a.latLng(x, z), clear: a.clear(x, z) }; };

// Shown once the view has left the map: what is there, and the way to work on it
export function AbroadBar({ here, style, onOpen, onBack }) {
  return (
    <div role="status" className="absolute left-1/2 top-16 z-10 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs" style={style}>
      {here.on ? <span>This is on the map of <b>{here.name}</b></span> : <span className="flex items-center gap-1.5"><Waves className="h-4 w-4" /> The open sea</span>}
      {onOpen && <button onClick={() => onOpen(here)} className="rounded-md px-2.5 py-1 font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }} title={here.on ? `Open the 3D map of ${here.name} at this spot` : 'Gives this stretch of sea a map of its own, where you can build, walk and swim on the sea bed'}>{here.on ? `Open ${here.name}` : 'Build under the sea here'}</button>}
      <button onClick={onBack} className="rounded-md border px-2 py-1 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>Back to this land</button>
    </div>
  );
}
