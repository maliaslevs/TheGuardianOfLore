import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpToLine, LayoutGrid, Plus, Trash2, X } from 'lucide-react';
import FontSelect from '@/components/map/FontSelect';
import MapLinkList from '@/components/room/MapLinkList';
import { ensureFont } from '@/lib/fonts';
import { PAPERS, chartOf } from '@/lib/room/chart';
import { LIGHTINGS, MOST_MAPS, STANDS, TOPS, arrange, sheetsOf, tableOpt, tableSize } from '@/lib/room/decor/mapTable';

const field = 'w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white', small = 'flex items-center justify-center gap-1 rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10 disabled:opacity-40';
const TURN = Math.PI * 2, r2 = (v) => Math.round(v * 100) / 100;

// Everything about a map table: which maps lie on it and where, its size and
// shape, the paper and lettering, its candles and little lights.
export default function MapTableEditor({ it, edit, tones, colour, slide, design, redraw }) {
  const [charts, setCharts] = useState({}), [at, setAt] = useState(0), [adding, setAdding] = useState(false), [moving, setMoving] = useState(null), [note, setNote] = useState('');
  const svg = useRef(null), grip = useRef(null), latest = useRef(it), alive = useRef(true); latest.current = it;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [W, D] = tableSize(it), round = tableOpt(it, 'sh') === 'round', list = sheetsOf(it), look = tableOpt(it, 'pp'), font = it.ft || design.font_title, keyOf = (q) => `${q.m}|${q.fl || ''}|${look}|${font}`;
  const seen = (q) => charts[keyOf(q)], ratio = (q) => seen(q)?.ar || 1.2, chosen = list[at], wanted = list.map(keyOf).join();
  const measure = async (q) => {
    const c = await chartOf(q.m, { look, floor: q.fl || '', font }).catch(() => null); if (!c) return { gone: true, ar: 1.2, name: 'A map that no longer exists', floors: [] };
    const k = 200 / Math.max(c.canvas.width, c.canvas.height), pic = document.createElement('canvas'); pic.width = Math.max(1, c.canvas.width * k); pic.height = Math.max(1, c.canvas.height * k); pic.getContext('2d').drawImage(c.canvas, 0, 0, pic.width, pic.height);
    return { ar: c.ar, pic: pic.toDataURL(), name: c.map.name || 'Untitled map', label: c.label, floors: c.floors, floor: c.floor?.id || '' };
  };
  useEffect(() => { list.forEach(async (q) => { if (seen(q)) return; const c = await measure(q); if (alive.current) setCharts((all) => ({ ...all, [keyOf(q)]: c })); }); }, [wanted]);

  // maps nobody has moved stay neatly arranged when one is added or taken away, or the table changes
  const neat = (t, l) => { const n = arrange(t, l, ratio); return l.every((q, i) => Math.abs(q.x - n[i].x) < 0.02 && Math.abs(q.y - n[i].y) < 0.02 && !q.r && Math.abs(q.w - n[i].w) < 0.02); };
  const put = (ms) => edit({ ms: ms.length ? ms : undefined });
  const reshape = (patch) => edit({ ...patch, ...(list.length && neat(it, list) ? { ms: arrange({ ...it, ...patch }, list, ratio) } : {}) });
  const change = (i, patch) => put(list.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const add = async (id) => {
    if (list.length >= MOST_MAPS) { setNote(`A table holds ${MOST_MAPS} maps. Take one off first.`); return; }
    setNote('Unrolling the map…'); let q = { m: id }, c = await measure(q); if (c.gone) { setNote('That map could not be opened.'); return; }
    const used = sheetsOf(latest.current).filter((x) => x.m === id).map((x) => x.fl || c.floor), next = used.length && c.floors.find((f) => !used.includes(f.id)); if (next) { q = { m: id, fl: next.id }; c = await measure(q); }
    if (!alive.current) return; const t = latest.current, now = sheetsOf(t); if (now.length >= MOST_MAPS) return; setCharts((all) => ({ ...all, [keyOf(q)]: c }));
    const ar = (x) => (x === q ? c.ar : ratio(x)), [w, d] = tableSize(t); put(!now.length || neat(t, now) ? arrange(t, [...now, q], ar) : [...now, { ...q, x: 0, y: 0, r: 0, w: r2(Math.min(w, d) * 0.5) }]); setAt(now.length); setAdding(false); setNote(`${c.name} is on the table.`);
  };
  const take = (i) => { const rest = list.filter((_, j) => j !== i); put(rest.length && neat(it, list) ? arrange(it, rest, ratio) : rest); setAt(Math.max(0, i - 1)); setNote(`${seen(list[i])?.name || 'The map'} is off the table. The map itself is safe.`); };
  const front = (i) => { put([...list.filter((_, j) => j !== i), list[i]]); setAt(list.length - 1); };

  // the table from above: drag the maps about
  const spot = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); return [p.x, p.y]; };
  const hold = (v, half) => r2(Math.max(-half, Math.min(half, v)));
  const down = (e, i) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = spot(e), q = list[i]; grip.current = { i, dx: q.x - x, dy: q.y - y }; setAt(i); };
  const drag = (e) => { const g = grip.current; if (!g) return; const [x, y] = spot(e); setMoving({ i: g.i, x: hold(x + g.dx, W / 2), y: hold(y + g.dy, D / 2) }); };
  const up = () => { const m = moving; grip.current = null; setMoving(null); if (m) change(m.i, { x: m.x, y: m.y }); };
  const nudge = (e, i) => { const s = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); change(i, { x: hold(list[i].x + s[0], W / 2), y: hold(list[i].y + s[1], D / 2) }); };
  const pick = (label, k, opts, change2 = edit) => <label className="block">{label}<select value={tableOpt(it, k)} onChange={(e) => change2({ [k]: e.target.value })} className={`${field} mt-1`}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const info = chosen && seen(chosen);

  return (
    <div className="space-y-2.5">
      <div className="space-y-1.5 rounded-lg bg-white/5 p-2">
        <h4 className="font-bold">Maps on this table</h4>
        {list.length > 0 && (
          <svg ref={svg} viewBox={`${-W / 2 - 0.03} ${-D / 2 - 0.03} ${W + 0.06} ${D + 0.06}`} className="block w-full touch-none select-none" style={{ maxHeight: 220 }} role="group" aria-label="The table from above. Drag a map to move it.">
            {round ? <ellipse rx={W / 2} ry={D / 2} fill={it.c || tones.wood} stroke="rgba(255,255,255,.35)" strokeWidth={0.01} /> : <rect x={-W / 2} y={-D / 2} width={W} height={D} rx={0.03} fill={it.c || tones.wood} stroke="rgba(255,255,255,.35)" strokeWidth={0.01} />}
            {list.map((q, i) => {
              const c = seen(q), ar = c?.ar || 1.2, w = ar >= 1 ? q.w : q.w * ar, h = w / ar, m = moving?.i === i ? moving : q;
              return (
                <g key={i} transform={`translate(${m.x} ${m.y}) rotate(${(-(q.r || 0) * 180) / Math.PI})`} tabIndex={0} role="button" aria-pressed={i === at} aria-label={`${c?.name || 'Map'}. Arrow keys move it.`} onKeyDown={(e) => nudge(e, i)} onFocus={() => setAt(i)} onPointerDown={(e) => down(e, i)} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} style={{ cursor: 'grab', outline: 'none' }}>
                  <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="#dcc794" />
                  {c?.pic && <image href={c.pic} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />}
                  <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke={i === at ? '#ffd24a' : 'rgba(0,0,0,.4)'} strokeWidth={i === at ? 0.022 : 0.008} />
                </g>
              );
            })}
          </svg>
        )}
        {!list.length && <p className="opacity-80">Nothing on it yet. Put a landmass, a kingdom, a town or a floorplan on the table, then click a spot on it to travel there.</p>}
        {chosen && (
          <div className="space-y-1.5">
            <p className="truncate"><b>{info?.name || 'Opening…'}</b>{info?.label && <span className="opacity-70"> · {info.label}</span>}</p>
            {info?.floors?.length > 1 && <label className="block">Floor shown<select value={chosen.fl || info.floor} onChange={(e) => change(at, { fl: e.target.value })} className={`${field} mt-1`}>{info.floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
            {slide('Map size', chosen.w, 0.2, Math.max(W, D), 0.02, (v) => change(at, { w: r2(v) }), `${chosen.w.toFixed(2)} m`)}
            {slide('Map turn', Math.round((((-(chosen.r || 0) % TURN) + TURN) % TURN) * 180 / Math.PI) % 360, 0, 359, 1, (v) => change(at, { r: v ? -Math.round((v * Math.PI * 1000) / 180) / 1000 : 0 }), `${Math.round((((-(chosen.r || 0) % TURN) + TURN) % TURN) * 180 / Math.PI) % 360}°`)}
            <div className="grid grid-cols-2 gap-1.5"><button type="button" className={small} disabled={at === list.length - 1} onClick={() => front(at)}><ArrowUpToLine className="h-3.5 w-3.5" /> Lay on top</button><button type="button" className={small} onClick={() => take(at)}><Trash2 className="h-3.5 w-3.5" /> Take off</button></div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={small} aria-expanded={adding} disabled={list.length >= MOST_MAPS} onClick={() => { setAdding((v) => !v); setNote(''); }}>{adding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {adding ? 'Close' : 'Add a map'}</button>
          <button type="button" className={small} disabled={!list.length} onClick={() => put(arrange(it, list, ratio))}><LayoutGrid className="h-3.5 w-3.5" /> Arrange neatly</button>
        </div>
        {adding && <MapLinkList kinds onPick={add} className={field} />}
        <p aria-live="polite" className={note ? 'opacity-85' : 'sr-only'}>{note}</p>
      </div>
      {pick('Paper', 'pp', PAPERS)}
      <label className="block">Lettering<FontSelect value={font} onChange={(v) => { edit({ ft: v }); ensureFont(v).then(redraw); }} className="mt-1" /></label>
      {pick('Shape', 'sh', TOPS, reshape)}
      {slide('Width', W, 0.8, 6, 0.05, (v) => reshape({ w: v }), `${W.toFixed(2)} m`)}
      {slide('Depth', D, 0.6, 4, 0.05, (v) => reshape({ dp: v }), `${D.toFixed(2)} m`)}
      {slide('Height', tableOpt(it, 'ht'), 0.4, 1.3, 0.01, (v) => edit({ ht: v }), `${tableOpt(it, 'ht').toFixed(2)} m`)}
      {pick('Stands on', 'st', STANDS)}
      {colour('c', 'Wood colour', tones.wood)}
      {colour('d', 'Metal colour', tones.gold)}
      {slide('Candles', tableOpt(it, 'cn'), 0, 6, 1, (v) => reshape({ cn: v }), tableOpt(it, 'cn'))}
      {pick('Little lights', 'lt', LIGHTINGS)}
      {tableOpt(it, 'lt') !== 'none' && colour('lc', 'Light colour', tableOpt(it, 'lc'))}
      <label className="flex items-center justify-between gap-2">Brass bowl, dividers and weights<input type="checkbox" checked={!!tableOpt(it, 'or')} onChange={(e) => edit({ or: e.target.checked ? undefined : 0 })} className="h-4 w-4" /></label>
    </div>
  );
}
