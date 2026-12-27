import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpFromLine, CircleDot, Combine, Eye, Grid2x2, Home, Maximize2, MousePointerClick, Move, Redo2, Rotate3d, Scissors, Slice, Spline, SquareStack, Trash2, Undo2, Waves, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GLASS_SETS, OUTERS, OUTER_MADE, OUTER_SLIDERS, outerFull } from '@/lib/landscape/outerShape';

const line = { borderColor: 'hsl(var(--border))' }, muted = { color: 'hsl(var(--muted-foreground))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' };
const small = 'flex min-h-8 items-center justify-center gap-1.5 rounded-md border px-2 py-1 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40';
const HANDS = [['pull', 'Pull', MousePointerClick, 'Drag a plane in or out. Edges and corners go wherever you drag them.'], ['move', 'Move', Move, 'Choose something, then drag its arrows.'], ['turn', 'Tilt', Rotate3d, 'Choose something, then drag its rings to tilt it.'], ['scale', 'Resize', Maximize2, 'Choose something, then drag its handles to make it larger or smaller.'], ['cut', 'Cut', Slice, 'Drag a line across the building: every plane it crosses is cut in two.']];
const BRUSHES = [['swell', 'Swell', CircleDot, 'Hold and stroke the building to draw it outwards.'], ['press', 'Press in', ArrowUpFromLine, 'Hold and stroke to push it inwards.'], ['smooth', 'Smooth', Waves, 'Stroke over sharp or tangled places to even them out.'], ['flat', 'Flatten', SquareStack, 'Stroke to level a stretch into one flat face.']];
const LOOKS = ['b', 'fw', 'm', 'x', 'a', 'l'];

// A window for shaping the outside of a building by hand: see outerSculpt.js.
//   map: { canvas_data, building_type } · value: the shape it has (undefined: as drawn) · onDone(the new one) · onCancel
export default function OuterSculptor({ map, value, onDone, onCancel }) {
  const host = useRef(null), it = useRef(null), [s, setS] = useState(null), [asking, setAsking] = useState(false), [note, setNote] = useState(''), [failed, setFailed] = useState(false), first = useRef({ map, value: value && value.k !== 'plain' ? value : { k: 'planes' } }), leave = useRef(onCancel); leave.current = onCancel;
  const cancel = () => { if (it.current?.changed()) setAsking(true); else leave.current(); }, stop = useRef(cancel); stop.current = cancel;
  useEffect(() => {
    let live = true; import('@/lib/landscape/outerSculpt').then(({ createSculptor }) => { if (live) it.current = createSculptor(host.current, { ...first.current, onState: setS }); }).catch((err) => { console.error(err); if (live) setFailed(true); });
    // the keys are for this window alone while it is open
    const keys = (e) => { const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '') && e.target.type !== 'range'; e.stopImmediatePropagation(); const cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), S = it.current; if (!S || (typing && k !== 'escape')) return; if (cmd && k === 'z') { e.preventDefault(); if (e.shiftKey) S.redo(); else S.undo(); } else if (cmd && k === 'y') { e.preventDefault(); S.redo(); } else if (cmd && k === 'a') { e.preventDefault(); S.all(); } else if (k === 'delete' || k === 'backspace') { e.preventDefault(); S.act('remove'); } else if (k === 'escape') { if (S.peek().picked.length) S.none(); else stop.current(); } };
    window.addEventListener('keydown', keys, true); return () => { live = false; window.removeEventListener('keydown', keys, true); it.current?.end(); it.current = null; };
  }, []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(''), 4000); return () => clearTimeout(t); }, [note]);
  const S = it.current, o = s && outerFull(s.style), hand = s && [...HANDS, ...BRUSHES].find(([k]) => k === s.tool), brush = s && BRUSHES.some(([k]) => k === s.tool), one = s?.picked === 1, planes = s?.grab === 'planes' && s.picked > 0;
  const act = (name, ...more) => { if (!S.act(name, ...more)) setNote(name === 'join' ? 'Those planes can’t be joined: choose ones that lie side by side.' : s.planes > 300 ? 'That would make too many planes.' : 'That would leave a hole, so it was left as it is.'); };
  const tool = ([k, label, Icon, hint]) => <button key={k} type="button" title={hint} aria-pressed={s.tool === k} onClick={() => S.set({ tool: k })} className={small} style={s.tool === k ? on : line}><Icon className={`h-3.5 w-3.5 ${k === 'press' ? 'rotate-180' : ''}`} /> {label}</button>;
  const slider = (label, v, lo, hi, step, say, set, done) => <label className="block"><span className="flex justify-between">{label} <span style={muted}>{say(v)}</span></span><input type="range" min={lo} max={hi} step={step} value={v} onChange={(e) => set(Number(e.target.value))} onPointerUp={done} className="w-full" /></label>;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Sculpt the outside" className="fixed inset-0 z-[110] flex flex-col text-xs md:flex-row" style={{ background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}
      onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <div className="relative min-h-0 min-w-0 flex-1">
        <div ref={host} className="absolute inset-0" />
        {failed && <p className="absolute inset-x-0 top-1/3 text-center text-sm">The 3D view could not be opened. Close this and try again.</p>}
        {s && <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <p className="max-w-sm rounded-lg px-3 py-2" style={{ background: 'hsl(var(--card) / 0.92)' }}><b className="block text-sm">{hand[1]}</b>{hand[3]} <span style={muted}>Drag the empty ground to look round, scroll to zoom.</span></p>
          <div className="pointer-events-auto flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--card) / 0.92)' }}>
            <button type="button" aria-label="Undo" title="Undo" disabled={!s.undo} onClick={() => S.undo()} className={small} style={line}><Undo2 className="h-4 w-4" /></button>
            <button type="button" aria-label="Redo" title="Redo" disabled={!s.redo} onClick={() => S.redo()} className={small} style={line}><Redo2 className="h-4 w-4" /></button>
            <button type="button" aria-label="See all of it" title="See all of it" onClick={() => S.home()} className={small} style={line}><Home className="h-4 w-4" /></button>
            <button type="button" aria-label="Show the rooms inside" title="Show the rooms inside" aria-pressed={s.rooms} onClick={() => S.set({ rooms: !s.rooms })} className={small} style={s.rooms ? on : line}><Eye className="h-4 w-4" /></button>
          </div>
        </div>}
        {note && <p role="status" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg px-3 py-2" style={{ background: 'hsl(var(--card))' }}>{note}</p>}
      </div>
      <aside className="flex max-h-[46vh] w-full shrink-0 flex-col border-t md:max-h-none md:w-72 md:border-l md:border-t-0" style={{ ...line, background: 'hsl(var(--card))' }}>
        <div className="flex items-center justify-between border-b px-3 py-2" style={line}><h2 className="text-sm font-semibold">Sculpt the outside</h2><button type="button" aria-label="Close" onClick={cancel}><X className="h-4 w-4" /></button></div>
        {s ? <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          <div role="group" aria-label="By hand"><span className="font-medium">By hand</span><div className="mt-1 grid grid-cols-3 gap-1">{HANDS.map(tool)}</div></div>
          <div role="group" aria-label="Brushes"><span className="font-medium">Brushes</span><div className="mt-1 grid grid-cols-2 gap-1">{BRUSHES.map(tool)}</div></div>
          {brush && <div className="space-y-2">{slider('Size of the brush', s.size, 1, 30, 0.5, (v) => `${v} m`, (v) => S.set({ size: v }))}{slider('Strength', s.power, 0.05, 1, 0.05, (v) => `${Math.round(v * 100)}%`, (v) => S.set({ power: v }))}</div>}
          {!brush && s.tool !== 'cut' && <>
            <div role="group" aria-label="Take hold of"><span className="font-medium">Take hold of</span><div className="mt-1 grid grid-cols-3 gap-1">{[['planes', 'Planes'], ['edges', 'Edges'], ['corners', 'Corners']].map(([k, l]) => <button key={k} type="button" aria-pressed={s.grab === k} onClick={() => S.set({ grab: k })} className={small} style={s.grab === k ? on : line}>{l}</button>)}</div></div>
            {slider('What is round it follows', s.soft, 0, 25, 0.5, (v) => (v ? `within ${v} m` : 'no'), (v) => S.set({ soft: v }))}
            <div className="flex items-center justify-between"><span style={muted}>{s.picked ? `${s.picked} chosen` : 'Nothing chosen. Shift-click for several.'}</span><button type="button" className="underline" onClick={() => (s.picked ? S.none() : S.all())}>{s.picked ? 'Let go' : 'Choose all'}</button></div>
            {s.picked > 0 && <div className="grid grid-cols-2 gap-1">
              {planes && <>
                <button type="button" title="Lift it out on sides of its own: a bay, a tower or a wing" onClick={() => act('raise')} className={small} style={line}><ArrowUpFromLine className="h-3.5 w-3.5" /> Raise out</button>
                <button type="button" title="A new corner in the middle, to pull into a point" onClick={() => act('point')} className={small} style={line}><Spline className="h-3.5 w-3.5" /> Add a point</button>
                <button type="button" title="Two planes out of one" onClick={() => act('halve')} className={small} style={line}><Scissors className="h-3.5 w-3.5" /> Cut in two</button>
                <button type="button" title="One plane out of several side by side" disabled={one} onClick={() => act('join')} className={small} style={line}><Combine className="h-3.5 w-3.5" /> Join</button>
                <button type="button" title="Bring every corner of it level" onClick={() => act('flatten')} className={small} style={line}><Grid2x2 className="h-3.5 w-3.5" /> Make flat</button></>}
              {s.grab === 'edges' && <button type="button" title="A new corner halfway along it" onClick={() => act('middle')} className={small} style={line}><Spline className="h-3.5 w-3.5" /> Add a corner</button>}
              <button type="button" title="Take it out, and close the gap" onClick={() => act('remove')} className={small} style={line}><Trash2 className="h-3.5 w-3.5" /> Take out</button>
            </div>}
          </>}
          {planes && <div className="space-y-2 rounded-lg border p-2" style={line}>
            <span className="font-medium">{one ? 'This plane' : 'These planes'}</span>
            <div role="group" aria-label="Colour" className="flex flex-wrap items-center gap-1.5">{o.g.map((c, i) => <button key={i} type="button" aria-label={`Colour ${i + 1}`} aria-pressed={s.plane?.c === i} onClick={() => act('paint', { c: i })} className="h-7 w-7 rounded border-2" style={{ background: c, borderColor: s.plane?.c === i ? 'hsl(var(--primary))' : 'hsl(var(--border))' }} />)}
              <Picked label="A colour of its own" value={typeof s.plane?.c === 'string' ? s.plane.c : o.g[(s.plane?.c || 0) % o.g.length]} onPick={(c) => act('paint', { c })} /></div>
            <label className="block">Made of<select value={s.plane?.m || ''} onChange={(e) => act('paint', { m: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}><option value="">The same as the rest</option>{o.p === 'glass' ? <option value="s">Solid wall</option> : <option value="g">A window: lit glass</option>}{(o.p === 'glass' ? s.plane?.m === 'g' : s.plane?.m === 's') && <option value={s.plane.m}>{s.plane.m === 'g' ? 'Lit glass' : 'Painted'}</option>}</select></label>
            <Slide key={`b${s.undo}|${s.plane?.b}`} label="How far it bulges" value={s.plane?.b ?? 10} lo={0} hi={30} step={1} say={(v) => `${v * 10}%`} onSet={(b) => act('paint', { b })} />
          </div>}
          <details className="rounded-lg border p-2" style={line}><summary className="cursor-pointer font-medium">Whole building</summary><div className="mt-2 grid grid-cols-2 gap-1">{[['Taller', 'y', 1.1], ['Lower', 'y', 1 / 1.1], ['Wider', 'x', 1.06], ['Slimmer', 'x', 1 / 1.06]].map(([l, a, k]) => <button key={l} type="button" onClick={() => act('stretch', a, k)} className={small} style={line}>{l}</button>)}</div></details>
          <details className="rounded-lg border p-2" style={line}><summary className="cursor-pointer font-medium">Glass, frames and colours</summary><div className="mt-2 space-y-2">
            <label className="block">Made of<select value={o.p} onChange={(e) => S.look({ p: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>{OUTER_MADE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            {OUTER_SLIDERS.filter(([k]) => LOOKS.includes(k)).map(([k, label, lo, hi, step, say]) => <Slide key={`${k}${s.undo}|${o[k]}`} label={label} value={o[k]} lo={lo} hi={hi} step={step} say={say} onSet={(v) => S.look({ [k]: v })} />)}
            <div className="flex flex-wrap items-center gap-1.5">{o.g.map((c, i) => <Picked key={i} label={`Colour ${i + 1}`} value={c} onPick={(v) => S.look({ g: o.g.map((q, k) => (k === i ? v : q)) })} />)}</div>
            <div className="flex flex-wrap gap-1">{GLASS_SETS.map(([l, g]) => <button key={l} type="button" onClick={() => S.look({ g })} className="flex items-center gap-1 rounded-full border px-2 py-0.5" style={line}><span aria-hidden="true" className="h-3 w-6 rounded-sm" style={{ background: `linear-gradient(90deg, ${g.join(', ')})` }} />{l}</button>)}</div>
            <span className="flex items-center justify-between">Frames <Picked label="Frames" value={o.f} onPick={(f) => S.look({ f })} /></span>
          </div></details>
          <label className="block">Start again from<select value="" onChange={(e) => { if (e.target.value) S.restart(e.target.value); }} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}><option value="">Choose a shape…</option>{OUTERS.map((q) => <option key={q.key} value={q.key}>{q.label}</option>)}</select></label>
          <p style={muted}>{s.planes} planes. The rooms and doors inside stay as you drew them. The figure is 1.7 m tall.</p>
        </div> : <p className="flex-1 p-3" style={muted}>{failed ? '' : 'Setting it up…'}</p>}
        <div className="flex items-center justify-end gap-2 border-t p-3" style={line}>
          {asking ? <><span className="mr-auto">Throw away your changes?</span><Button type="button" variant="outline" size="sm" onClick={() => setAsking(false)}>Keep going</Button><Button type="button" variant="destructive" size="sm" onClick={onCancel}>Throw away</Button></>
            : <><Button type="button" variant="outline" size="sm" onClick={cancel}>Cancel</Button><Button type="button" size="sm" disabled={!s} onClick={() => onDone(S.value())}>Use this shape</Button></>}
        </div>
      </aside>
    </div>,
    document.body,
  );
}

// a slider and a colour that are one change each, when let go of
function Slide({ label, value, lo, hi, step, say, onSet }) {
  const [v, setV] = useState(value), send = useRef(0); useEffect(() => () => clearTimeout(send.current), []);
  return <label className="block"><span className="flex justify-between">{label} <span style={muted}>{say(v)}</span></span><input type="range" min={lo} max={hi} step={step} value={v} onChange={(e) => { const n = Number(e.target.value); setV(n); clearTimeout(send.current); send.current = setTimeout(() => onSet(n), 250); }} className="w-full" /></label>;
}
function Picked({ label, value, onPick }) {
  const [v, setV] = useState(null), send = useRef(0); useEffect(() => () => clearTimeout(send.current), []);
  return <input type="color" aria-label={label} title={label} value={v || value} onChange={(e) => { const c = e.target.value; setV(c); clearTimeout(send.current); send.current = setTimeout(() => { onPick(c); setV(null); }, 250); }} className="h-7 w-9 cursor-pointer rounded border bg-transparent" style={line} />;
}
