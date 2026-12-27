import React, { useState } from 'react';
import { MousePointer2, Pencil, Trash2, House } from 'lucide-react';
import { STREET_KINDS, STREET_WIDTHS, streetLine } from '@/lib/town/streets';
import { LAYOUTS } from '@/lib/town/layStreets';
import { TEXTURES } from '@/lib/town/textures';
import { TOWN_M } from '@/lib/landscape/settlement';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const btn = 'flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]';
const path = (l) => `M${l.map((p) => p.join(',')).join('L')}`;

// The street being drawn, and the corners of the chosen one: drag them, drag a small dot to add one, double-click to take one away.
export function TownStreetLines({ s, W, H, zoom }) {
  const [drag, setDrag] = useState(null), { one, draft, at, way } = s, pts = drag?.pts || one?.p, drawn = draft && (at ? [...draft, at] : draft);
  const start = (e, i, from = pts) => {
    if (e.button) return; e.stopPropagation(); e.preventDefault(); const r = e.currentTarget.ownerSVGElement.getBoundingClientRect(); let now = from, moved = from !== pts; setDrag({ pts: now });
    const go = (ev) => { moved = true; now = now.map((p, k) => (k === i ? [Math.round(Math.max(0, Math.min(W, ((ev.clientX - r.left) / r.width) * W))), Math.round(Math.max(0, Math.min(H, ((ev.clientY - r.top) / r.height) * H)))] : p)); setDrag({ pts: now }); };
    const end = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', end); setDrag(null); if (moved) s.change({ p: now }, true); }; window.addEventListener('pointermove', go); window.addEventListener('pointerup', end);
  };
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {drawn?.length > 1 && <path d={path(streetLine({ p: drawn, c: way.c }))} fill="none" stroke="#fff1c9" strokeOpacity={0.5} strokeWidth={way.w} strokeLinecap="round" strokeLinejoin="round" />}
      {drawn?.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4 / zoom} fill={i < draft.length ? 'hsl(var(--primary))' : '#fff1c9'} stroke="#fff" strokeWidth={1.5 / zoom} />)}
      {!draft && s.mode === 'draw' && at && <circle cx={at[0]} cy={at[1]} r={way.w / 2} fill="#fff1c9" fillOpacity={0.35} stroke="#fff" strokeWidth={1.5 / zoom} />}
      {one && pts && <>
        <path d={path(streetLine({ p: pts, c: one.c }))} fill="none" stroke="#ffd166" strokeOpacity={0.4} strokeWidth={one.w} strokeLinecap="round" strokeLinejoin="round" />
        <path d={path(streetLine({ p: pts, c: one.c }))} fill="none" stroke="#ffd166" strokeWidth={2 / zoom} />
        {pts.map((p, i) => { const n = pts[i + 1], m = n && [Math.round((p[0] + n[0]) / 2), Math.round((p[1] + n[1]) / 2)]; return (
          <g key={i} className="pointer-events-auto" style={{ cursor: 'move' }}>
            {m && !drag && <circle cx={m[0]} cy={m[1]} r={5 / zoom} fill="#fff1c9" opacity={0.85} onPointerDown={(e) => start(e, i + 1, [...pts.slice(0, i + 1), m, ...pts.slice(i + 1)])}><title>Drag to add a corner</title></circle>}
            <circle cx={p[0]} cy={p[1]} r={8 / zoom} fill="hsl(var(--primary))" stroke="#fff" strokeWidth={2 / zoom} onPointerDown={(e) => start(e, i)} onDoubleClick={() => pts.length > 2 && s.change({ p: pts.filter((_, k) => k !== i) }, true)}><title>Drag to move · double-click to take away</title></circle>
          </g>); })}</>}
    </svg>);
}

const Looks = ({ v, onChange, metric }) => {
  const m = v.w * TOWN_M, step = metric ? 2 : 1.2192; // (half a metre, or a foot)
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Kind of street" className="grid grid-cols-2 gap-1">{STREET_KINDS.map((k) => { const on = v.w === k.w && v.t === k.t; return <button key={k.key} aria-pressed={on} onClick={() => onChange({ w: k.w, t: k.t })} className="h-7 rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={on ? { ...main, borderColor: 'transparent' } : line}>{k.label}</button>; })}</div>
      <label className="block"><span className="flex justify-between">Width <span style={muted}>{metric ? `${Math.round(m * 10) / 10} m` : `${Math.round(m / 0.3048)} ft`}</span></span><input type="range" min={STREET_WIDTHS[0]} max={STREET_WIDTHS[1]} step={step} value={v.w} onChange={(e) => onChange({ w: Math.round(Number(e.target.value) * 100) / 100 })} className="mt-1 w-full" /></label>
      <label className="block">Surface<select value={v.t} onChange={(e) => onChange({ t: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>{TEXTURES.map((t) => <option key={t.id} value={t.id}>{t.id === 'water' ? 'Water (a canal)' : t.label}</option>)}</select></label>
      <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={!!v.c} onChange={(e) => onChange({ c: e.target.checked ? 1 : 0 })} /> Rounded bends</label>
    </div>);
};

// a whole set of streets at once
function Lay({ onLay, busy, city, metric, onFill }) {
  const [gap, setGap] = useState(city ? 32 : 40), [last, setLast] = useState(null);
  return (
    <div className="space-y-2 border-t pt-3" style={line}><b>Or lay them all out</b>
      <div role="group" aria-label="Lay out streets" className="grid grid-cols-2 gap-1">{LAYOUTS.map((l) => <button key={l.key} title={l.hint} aria-pressed={last === l.key} onClick={() => { onLay(l.key, gap); setLast(l.key); }} className="h-7 rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={last === l.key ? { ...main, borderColor: 'transparent' } : line}>{l.label}</button>)}</div>
      <label className="block"><span className="flex justify-between">Between streets <span style={muted}>{metric ? `${gap} m` : `${Math.round(gap / 0.3048)} ft`}</span></span><input type="range" min="24" max="90" step="2" value={gap} onChange={(e) => setGap(Number(e.target.value))} className="mt-1 w-full" /></label>
      <p style={muted}>{last ? 'Press it again for another arrangement.' : 'They fill the border, or the whole map where there is none.'}{busy ? ' Buildings stay where they are, so a street may run through one.' : ''}</p>
      {last && onFill && <button onClick={() => onFill(null)} className={btn} style={line}><House className="h-3.5 w-3.5" /> Fill them with houses</button>}
    </div>);
}

export function TownStreetsPanel({ s, metric, onFill, onLay, busy, city }) {
  const { one, list, mode, draft } = s, nameOf = (q) => q.name || `Street ${list.findIndex((p) => p.id === q.id) + 1}`;
  return (
    <div className="space-y-3 p-3 text-xs">
      <div role="tablist" aria-label="Streets" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[['draw', 'Draw', Pencil], ['change', 'Change', MousePointer2]].map(([k, label, Icon]) => <button key={k} role="tab" aria-selected={mode === k} onClick={() => s.setMode(k)} className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md font-medium" style={mode === k ? main : muted}><Icon className="h-3.5 w-3.5" /> {label}</button>)}</div>
      {mode === 'draw' ? <>
        <p style={muted}>{draft ? 'Click where it goes on. Click the last spot again, or press Enter, to finish. Backspace takes a corner back.' : 'Click where the street begins. It joins a street close by; hold Alt to keep it apart.'}</p>
        {draft && <div className="flex gap-1.5"><button onClick={s.finish} disabled={draft.length < 2} className={`${btn} disabled:opacity-40`} style={{ ...main, borderColor: 'transparent' }}>Finish</button><button onClick={() => s.setDraft(null)} className={btn} style={line}>Cancel</button></div>}
        <Looks v={s.way} onChange={s.changeWay} metric={metric} />
        {onLay && !draft && <Lay onLay={onLay} busy={busy} city={city} metric={metric} onFill={onFill} />}
      </> : one ? <>
        <label className="block">Name<input value={one.name || ''} onChange={(e) => s.change({ name: e.target.value.slice(0, 60) })} placeholder={nameOf(one)} className="mt-1 h-8 w-full rounded-md border bg-transparent px-2" style={line} /></label>
        <Looks v={one} onChange={s.change} metric={metric} />
        {onFill && <button onClick={() => { s.flush(); onFill(one.id); }} className={btn} style={line}><House className="h-3.5 w-3.5" /> Line it with houses</button>}
        <button onClick={s.remove} className={btn} style={{ ...line, color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Remove this street</button>
        <p style={muted}>Drag its corners, or a small dot to add one. Double-click a corner to take it away.</p>
      </> : <p style={muted}>{list.length ? 'Click a street on the map, or choose one here.' : 'There are no streets yet. Draw one first.'}</p>}
      {mode === 'change' && list.length > 0 && <ul className="max-h-48 space-y-0.5 overflow-y-auto border-t pt-2" style={line}>{list.map((q) => <li key={q.id}><button onClick={() => s.choose(q.id)} aria-pressed={q.id === s.sel} className="w-full truncate rounded-md px-1.5 py-1 text-left hover:bg-[hsl(var(--muted))]" style={q.id === s.sel ? { background: 'hsl(var(--muted))' } : undefined}>{nameOf(q)}</button></li>)}</ul>}
    </div>);
}
