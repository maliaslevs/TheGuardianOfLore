import { useEffect, useMemo, useRef, useState } from 'react';
import { makeRuler, parseRulers } from '@/lib/rulers';
import { measureLand } from '@/lib/landmass';
import { PEAK_KM, climbOf, climbText } from '@/lib/climb';

const KEY = 'gol-measure-how', remembered = () => { try { return ['line', 'climb', 'area', 'land'].includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'line'; } catch { return 'line'; } };

// The Measure tool, the same on the flat map and the 3D map. Positions are map units.
//   how: 'line' a distance from point to point · 'climb' the same over hill and dale · 'area' round an area · 'land' a whole landmass at once
//   terrain(): { heightmap, cols, rows, seaLevel } as the land is now · landKey: changes whenever the land does (empty: not loaded yet)
//   peakKm: how high the highest mountain can be
export default function useMeasure({ map, on, onRulers, terrain, landKey, kmPerUnit, units, peakKm = PEAK_KM, onClose }) {
  const [how, setHowNow] = useState(remembered), [pts, setPts] = useState([]), [hover, setHover] = useState(null), [land, setLand] = useState(null), now = useRef([]), wait = useRef(0);
  const put = (l) => { now.current = l; setPts(l); }, area = how === 'area', mapId = map?.id, W = map?.width || 800, H = map?.height || 600;
  // the land, looked up again only when it has changed
  const seen = useRef({}), ground = () => { if (!landKey) return null; if (seen.current.key !== landKey) seen.current = { key: landKey, t: terrain?.() }; return seen.current.t?.heightmap ? seen.current.t : null; };
  const climb = (l) => { const t = kmPerUnit > 0 && l.length > 1 && ground(); return t ? climbOf(t, W, H, l, kmPerUnit, peakKm) : null; };
  const clear = () => { cancelAnimationFrame(wait.current); put([]); setHover(null); };
  const keep = () => { const l = now.current; clear(); if (l.length > (area ? 2 : 1) && mapId) onRulers?.(mapId, (all) => [...all, makeRuler(l, { closed: area, climb: how === 'climb' })]); };
  const last = useRef(keep); last.current = keep;
  const setHow = (h) => { if (h === how) return; keep(); setLand(null); setHowNow(h); try { localStorage.setItem(KEY, h); } catch { /* storage unavailable */ } };
  // near: how far apart two clicks must be to count as two
  const click = ([x, y], near) => {
    if (how === 'land') { const t = ground(); setLand(t ? measureLand(t, W, H, x, y) || 'sea' : null); return; }
    const l = now.current, close = (p, d) => p && Math.hypot(p[0] - x, p[1] - y) < d; if (close(l[l.length - 1], near)) return;
    if (area && l.length > 2 && close(l[0], near * 3)) { keep(); return; } put([...l, [x, y]]);
  };
  const point = (p) => { cancelAnimationFrame(wait.current); wait.current = requestAnimationFrame(() => setHover(p)); };
  const step = () => put(now.current.slice(0, -1));
  // Esc drops what is being measured; with nothing left to drop it puts the tool away.
  useEffect(() => {
    if (!on) return undefined; const key = (e) => {
      if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Enter' && !e.target?.closest?.('button') && now.current.length > 1) last.current(); else if (e.key === 'Backspace' && now.current.length) { e.preventDefault(); step(); } else if (e.key === 'Escape') { if (now.current.length || land) { clear(); setLand(null); } else onClose?.(); }
    }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  // One still being drawn is kept when the tool is put away or another map or view opens.
  useEffect(() => () => { last.current(); setLand(null); }, [on, mapId]);
  const live = on && how !== 'land' && pts.length ? [...pts, ...(hover ? [hover] : [])] : [], got = on && land && land !== 'sea' ? land : null;
  const climbing = how === 'climb' && live.length > 1 ? climb(live) : null;
  const drafts = [...(live.length ? [{ id: 'draft', draft: true, pts: live, closed: area, ...(climbing ? { text: climbText(climbing, units) } : {}) }] : []), ...(got ? [{ id: 'outline', draft: true, bare: true, closed: true, pts: got.outline }, { id: 'length', draft: true, pts: got.length }, { id: 'width', draft: true, pts: got.width }] : [])];
  const keepLand = () => { if (!got) return; onRulers?.(mapId, (all) => [...all, makeRuler(got.length), makeRuler(got.width)]); setLand(null); };
  const rulers = useMemo(() => parseRulers(map?.rulers).map((r) => { const c = r.climb && climb(r.pts); return c ? { ...r, text: climbText(c, units) } : r; }), [map?.rulers, landKey, kmPerUnit, units, peakKm]);
  return { on, how, climbing, setHow, pts, live, land, drafts, click, point, keep, step, clear: () => { clear(); setLand(null); }, keepLand, rulers, remove: (id) => onRulers?.(mapId, (l) => l.filter((r) => r.id !== id)), removeAll: () => onRulers?.(mapId, (l) => (l.length ? [] : l)) };
}
