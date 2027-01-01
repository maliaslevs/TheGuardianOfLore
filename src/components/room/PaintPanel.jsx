import React, { useEffect, useMemo, useRef, useState } from 'react';
import EditHead, { EDIT_DOCK } from '@/components/room/EditHead';
import { Eye, EyeOff, ImagePlus, RotateCcw } from 'lucide-react';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import SavedPaints, { paintFor, paintOf, usePaints } from '@/components/room/SavedPaints';
import FenceSettings from '@/components/room/FenceSettings';
import StairRailFields from '@/components/room/StairRailFields';
import { bareRail } from '@/lib/room/decor/stairPieces';
import PatternSwatch from '@/components/room/PatternSwatch';
import { FINISH } from '@/lib/room/finishes';
import { FINISHES } from '@/lib/room/planLook';
import { STUFFS, stuffOf } from '@/lib/grain/wear';
import { solidAs } from '@/lib/room/surfaces';
import { EVERY, isOutside } from '@/lib/room/outerWalls';

const field = 'w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const small = 'flex items-center justify-center gap-1 rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent';
const ratio = (a) => (a.width && a.height ? Promise.resolve(a.width / a.height) : new Promise((done) => { const i = new Image(); i.onload = () => done(i.naturalWidth / i.naturalHeight || 1); i.onerror = () => done(1); i.src = a.url; }));

// Paint the room: click any wall, the floor, the ceiling or a part of a piece
// of furniture, and choose its colour, pattern and shine. Saves itself.
//   walls: what the walls are made of, where they can be changed one by one: { at(ray), near(x, z, nx, nz), pick(id), picked, materials, usual, of(wall), put(changes) → how they were, or null } · room: what the room's walls are made of · log: { past, future, hand: the saved paint being used, wet: a paint waiting for its wall to be built }, kept while the room is built again
//   rails: the railings of stairs and raised floors: { of(piece) → it, or null, set(piece, style) → false when there is no space }
//   surfaces: see surfaces.js · skin: { key: style } · first: the piece to begin with · onSave(skin) → false when there is no space
export default function PaintPanel({ surfaces, skin, first, onSave, onOver, onClose, style, walls, log, rails, spot = 'room' }) {
  const [at, setAt] = useState(null), [wide, setWide] = useState(false), [list, setList] = useState([]), [picking, setPicking] = useState(false), [say, setSay] = useState(''), [steps, setSteps] = useState([log?.past.length || 0, log?.future.length || 0]), [wall, setWall] = useState(null), [hand, setHand] = useState(log?.hand || null), saved = usePaints();
  const now = useRef(skin), past = useRef(log?.past || []), future = useRef(log?.future || []), wallsRef = useRef(walls), last = useRef({ how: '', at: 0 }), overRef = useRef(onOver), closeRef = useRef(onClose), saveRef = useRef(onSave); now.current = skin; overRef.current = onOver; closeRef.current = onClose; saveRef.current = onSave; wallsRef.current = walls;
  const count = () => setSteps([past.current.length, future.current.length]);
  const travel = (from, to, word) => { if (!from.current.length) return; const e = from.current.pop(); if (e.rail) { const was = rails?.of(e.rail[0]); if (!was || rails.set(...e.rail) === false) { from.current.push(e); return; } to.current.push({ rail: [e.rail[0], was.rl] }); } else if (e.walls) { const skinWas = now.current, was = wallsRef.current?.put(e.walls); if (!was) { from.current.push(e); return; } to.current.push({ walls: was, ...(e.skin ? { skin: skinWas } : {}) }); if (e.skin) saveRef.current(e.skin); } else { to.current.push({ skin: now.current }); saveRef.current(e.skin); } last.current = { how: '', at: 0 }; count(); setSay(word); };
  const undo = () => travel(past, future, 'Undone'), redo = () => travel(future, past, 'Done again'), keys = useRef(null);
  useEffect(() => {
    surfaces.start({ choose: (s, w, byHand) => { setAt(s); setWall(w || null); wallsRef.current?.pick(w?.id || null); setWide(false); setSay(''); if (byHand) keys.current.brush(s, w || null); }, wall: (ray) => wallsRef.current?.at(ray), outer: (run) => wallsRef.current?.outer?.(run), shut: (why) => setSay(why === 'room' ? 'That is part of another room. Walk into it to paint it.' : why === 'roof' ? 'The brush does walls, not roofs.' : 'Screens and signs have colours of their own: choose them in the Room tab.'), near: (...q) => wallsRef.current?.near(...q), over: (s) => overRef.current(s) }); const all = surfaces.list(); setList(all); const f = first && all.find((x) => x.pid === first); if (f) surfaces.choose(f.key); else if (wallsRef.current?.picked) { const w = wallsRef.current.picked, k = surfaces.keyOf(w.id, w.outside && !w.fence), wet = log?.wet; surfaces.choose(k, w); if (wet) { log.wet = null; if (k) keys.current.dry(k, wet); } } // (the wall that was just built again)
    const key = (e) => { if (e.defaultPrevented || e.target?.closest?.('[role="dialog"], textarea, input:not([type="range"]):not([type="color"])')) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); keys.current[e.shiftKey ? 'redo' : 'undo'](); } else if (e.key === 'Escape') { if (keys.current.hand) keys.current.hold(null); else closeRef.current(); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); overRef.current(null); surfaces.stop(); };
  }, [surfaces, first]);

  const key = at && (wide ? at.wide : at.key), s = (key && skin[key]) || {}, shown = at ? { ...(at.out && !wide ? Object.assign({}, ...surfaces.older(at.key).map((k) => skin[k])) : null), ...(at.tag === '^' ? null : skin[at.wide]), ...(wide ? null : { ...skin[`${at.pid}/${at.name}`], ...skin[at.key] }) } : {}, usual = useMemo(() => (at ? surfaces.usual(at.key) : null), [at, surfaces]);
  const put = (next, how) => { const t = performance.now(), same = how === last.current.how && t - last.current.at < 1500; last.current = { how, at: t }; const was = now.current; if (saveRef.current(next) === false) { setSay(`This ${spot} has no space for more changes. Put something back first.`); return; } if (!same) { past.current.push({ skin: was }); if (past.current.length > 60) past.current.shift(); } future.current.length = 0; count(); setSay(''); };
  const edit = (patch) => { const next = { ...s, ...patch }; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; const all = { ...now.current }; for (const k of surfaces.together(key)) if (Object.keys(next).length) all[k] = next; else delete all[k]; put(all, `${Object.keys(patch).join()}:${key}`); };
  const build = (f) => { const was = walls.put(wall.ids.map((id) => [id, f]), wall); if (!was) return; past.current.push({ walls: was }); if (past.current.length > 60) past.current.shift(); future.current.length = 0; count(); };
  const refence = (patch) => { const was = walls.put(wall.ids.map((id) => [id, { ...walls.styleOf(id), ...patch }])); if (!was) return; past.current.push({ walls: was }); if (past.current.length > 60) past.current.shift(); future.current.length = 0; count(); };
  const railing = at?.pid ? rails?.of(at.pid) : null, rerail = (rl) => { const was = railing.rl; if (rails.set(at.pid, rl) === false) { full(); return; } remember({ rail: [at.pid, was] }); };
  // ── saved paints ── the one in hand goes on whatever is clicked
  const below = (k) => { const [, pid, name, tag] = /^([^/]*)\/([^@^]*)(.*)$/.exec(k), all = now.current; if (isOutside(k)) return Object.assign({}, ...surfaces.older(k).map((q) => all[q]), k === EVERY ? null : all[EVERY]); return k.startsWith('*') ? {} : { ...(tag === '^' ? null : all[`*/${name}`]), ...(tag ? all[`${pid}/${name}`] : null) }; };
  const coat = (k, paint) => { const under = below(k), next = { ...paint }; for (const [q, v] of [['f', 'plain'], ['z', 1], ['g', 0], ['o', 1], ['k', 'auto'], ['w', 1], ['u', 1], ['t', 1]]) if (under[q] !== undefined && next[q] === undefined) next[q] = v; return { ...now.current, ...Object.fromEntries(surfaces.together(k).map((q) => [q, next])) }; }; // (nothing painted on all of them shows through)
  const full = () => setSay(`This ${spot} has no space for more changes. Put something back first.`);
  const remember = (e) => { past.current.push(e); if (past.current.length > 60) past.current.shift(); future.current.length = 0; last.current = { how: '', at: 0 }; count(); };
  const lay = (p, k, w) => { // p: a saved paint · k: the surface · w: the wall it is, if any
    const made = p.made && w && !w.fence && walls.choices(w).some(([, l]) => l.some(([q]) => q === p.made)) && p.made !== (walls.of(w) || (w.outside ? '' : walls.room)) ? p.made : null;
    if (made) { const skinWas = now.current; if (log) log.wet = p.paint; const was = walls.put(w.ids.map((id) => [id, made]), w); if (was) remember({ walls: was, skin: skinWas }); else if (log) log.wet = null; return; } // (the room is built again; its paint goes on then)
    if (!k) return; const same = w && !w.fence && p.made === (walls.of(w) || (w.outside ? '' : walls.room)), next = coat(k, same ? p.paint : paintFor(p)); // (a wall already made of it shows it by itself)
    if (JSON.stringify(next[k]) === JSON.stringify(now.current[k])) return; const was = now.current; if (saveRef.current(next) === false) { full(); return; } remember({ skin: was }); setSay(`Painted with ${p.name}.`);
  };
  const hold = (p) => { setHand(p?.id || null); if (log) log.hand = p?.id || null; if (p && at) lay(p, key, wide ? null : wall); else if (p && wall) lay(p, null, wall); };
  const held = saved.find((p) => p.id === hand) || null;
  keys.current = { undo, redo, hand: held, hold, brush: (s2, w) => { if (held) lay(held, s2?.key, w); }, dry: (k, paint) => { if (saveRef.current(coat(k, paint)) === false) full(); } };
  const room0 = wall && !wall.fence ? walls.of(wall) || (wall.outside ? '' : walls.room) : '', sample = at ? { paint: paintOf({ ...(shown.f === 'pic' ? null : { c: usual?.c }), ...shown }), ...(room0 && room0 !== '?' ? { made: room0 } : {}) } : null, stuff = walls && wall ? walls.choices(wall).flatMap(([, l]) => l) : FINISHES;
  const painted = Object.keys(skin).filter((k) => !isOutside(k)).length, backs = at ? [...surfaces.together(key), ...(at.out && !wide ? surfaces.older(at.key).filter((k) => k.includes('@')) : [])] : [], room = list.filter((x) => !x.pid && !x.out), outside = list.filter((x) => x.out).sort((a, b) => a.what.localeCompare(b.what, undefined, { numeric: true })), pieces = [...list.filter((x) => x.pid).reduce((m, x) => m.set(x.pid, [...(m.get(x.pid) || []), x]), new Map()).values()].sort((a, b) => a[0].piece.localeCompare(b[0].piece));
  const slide = (label, k, from, min, max, step, text) => <label className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{text(shown[k] ?? from)}</span></span><input type="range" min={min} max={max} step={step} value={shown[k] ?? from} onChange={(e) => edit({ [k]: Number(e.target.value) })} className="mt-0.5 w-full" /></label>, pc = (v) => `${Math.round(v * 100)}%`;
  const marks = usual && usual.k !== null && (usual.marks || (shown.k !== undefined && shown.k !== 'auto' ? shown.k : shown.f && stuffOf(shown.f)));
  const hidden = shown.o === 0, scope = at && (at.out ? ['Only this wall', 'All outside walls'] : at.tag && at.tag !== '^' ? ['Only this wall', 'Every wall'] : at.tag === '^' ? null : at.pid ? ['Only this piece', `All ${at.what.toLowerCase()}`] : ['Only the room itself', 'Furniture too']), alike = at?.out ? outside.length > 1 : at && !/^[-~]/.test(at.name) && list.filter((x) => x.name === at.name).length > 1;

  return (
    <section aria-label={`Paint this ${spot}`} className={EDIT_DOCK} style={style}>
      <EditHead steps={steps} undo={undo} redo={redo} onClose={onClose} />
      <p aria-live="polite" className={say ? 'px-3 pb-2 opacity-90' : 'sr-only'}>{say}</p>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        <label className="block">Surface
          <select value={at?.key || ''} onChange={(e) => surfaces.choose(e.target.value || null, undefined, true)} className={`${field} mt-1`}><option value="">{`Click one in the ${spot}, or choose here`}</option>
            <optgroup label={spot === 'room' ? 'The room' : 'What you put down'}>{room.map((x) => <option key={x.key} value={x.key}>{x.what}{skin[x.key] ? ' •' : ''}</option>)}</optgroup>
            {outside.length > 0 && <optgroup label="Outside the building">{outside.map((x) => <option key={x.key} value={x.key}>{x.what}{skin[x.key] ? ' •' : ''}</option>)}</optgroup>}
            {pieces.map((l) => <optgroup key={l[0].pid} label={l[0].piece}>{l.map((x) => <option key={x.key} value={x.key}>{x.what}{skin[x.key] ? ' •' : ''}</option>)}</optgroup>)}
          </select></label>
        <SavedPaints now={sample} hand={held?.id} onHand={hold} usualName={[stuff.find(([k]) => k === sample?.made)?.[1], FINISH.find(([k]) => k === shown.f)?.[1]].filter(Boolean).pop() || 'My paint'} materials={stuff} />
        {wall && <div className="space-y-1.5 rounded-lg bg-white/5 p-2">
          <h3 className="text-sm font-bold">{wall.name}</h3>
          {wall.fence ? <FenceSettings only value={wall.fence.style} at={wall.fence.at} onChange={refence} /> : <label className="block">Made of
            <select value={walls.of(wall)} onChange={(e) => build(e.target.value)} className={`${field} mt-1`}>
              {walls.of(wall) === '?' && <option value="?" disabled>More than one thing</option>}
              <option value="">{wall.outside ? 'As the building' : `As the room (${walls.usual.toLowerCase()})`}</option>
              {walls.choices(wall).map(([title, l]) => { const all = l.map(([k, name]) => <option key={k} value={k}>{name}</option>); return title ? <optgroup key={title} label={title}>{all}</optgroup> : all; })}
            </select></label>}
          {!wall.fence && <p className="opacity-70">{wall.outside ? 'Only the outside of this wall changes. Its inside is chosen from the room behind it.' : 'Only this wall changes. Rooms on both sides of it see the change.'}</p>}
        </div>}
        {railing && <StairRailFields dark bare={bareRail(railing.q)} down={['down', 'both'].includes(railing.to)} stage={!!railing.ra} value={railing.rl} onChange={rerail} className="rounded-lg bg-white/5 p-2" />}
        {at ? <>
          <h3 className="text-sm font-bold">{at.label}</h3>
          {at.out && <p className="opacity-70">Its paint shows from every room, yard and balcony, and its colour on the 3D map.</p>}
          {scope && alike && <div role="group" aria-label="What to paint" className="grid grid-cols-2 gap-1 rounded-lg bg-white/5 p-1">{scope.map((l, i) => <button key={l} aria-pressed={wide === !!i} onClick={() => setWide(!!i)} className={`rounded-md py-1.5 ${wide === !!i ? 'bg-white/20 font-bold' : 'hover:bg-white/10'}`}>{l}</button>)}</div>}
          <label className="flex items-center justify-between gap-2">Colour<span className="flex items-center gap-1.5">{s.c && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => edit({ c: undefined })}>{at.out ? 'Match building' : spot === 'room' ? 'Match room' : 'Usual colour'}</button>}<input type="color" value={shown.c || usual?.c || '#cccccc'} onChange={(e) => edit({ c: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></span></label>
          <div><h4 className="mb-1 font-bold opacity-80">Pattern</h4>
            <div className="grid grid-cols-3 gap-1.5">
              <button aria-pressed={!shown.f} onClick={() => edit({ f: undefined, src: undefined, ar: undefined, z: undefined })} className={`rounded-md border p-1 leading-tight ${!shown.f ? 'border-white' : 'border-white/15 hover:border-white/50'}`}><span className="mb-1 flex h-9 items-center justify-center rounded bg-white/10"><RotateCcw className="h-4 w-4" /></span>As it was</button>
              <button aria-pressed={shown.f === 'pic'} onClick={() => setPicking(true)} className={`rounded-md border p-1 leading-tight ${shown.f === 'pic' ? 'border-white' : 'border-white/15 hover:border-white/50'}`}><span className="mb-1 flex h-9 items-center justify-center overflow-hidden rounded bg-white/10">{shown.f === 'pic' && shown.src ? <img src={shown.src} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-4 w-4" />}</span>Your picture</button>
              {FINISH.map(([k, l]) => <button key={k} aria-pressed={shown.f === k} onClick={() => edit({ f: k, src: undefined, ar: undefined })} className={`rounded-md border p-1 leading-tight ${shown.f === k ? 'border-white' : 'border-white/15 hover:border-white/50'}`}><PatternSwatch k={k} className="mb-1 h-9 w-full rounded object-cover" />{l}</button>)}
            </div></div>
          {shown.f && shown.f !== 'plain' && slide('Pattern size', 'z', 1, 0.2, 4, 0.05, pc)}
          {usual?.r !== null && slide('Shine', 'r', usual?.r ?? 0.3, 0, 1, 0.02, pc)}
          {usual?.m !== null && slide('Metal', 'm', usual?.m ?? 0, 0, 1, 0.02, pc)}
          {usual && usual.k !== null && <label className="block">Up close it feels like
            <select value={shown.k && STUFFS.some(([k]) => k === shown.k) ? shown.k : shown.k === '' ? '' : 'auto'} onChange={(e) => edit({ k: e.target.value === 'auto' && !(skin[at.wide]?.k !== undefined && !wide) ? undefined : e.target.value })} className={`${field} mt-1`}><option value="auto">As it comes ({(STUFFS.find(([k]) => k === (shown.f ? stuffOf(shown.f) : usual.k)) || STUFFS[0])[1].toLowerCase()})</option>{STUFFS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
          {usual && usual.k !== null && (shown.k !== undefined && shown.k !== 'auto' ? shown.k : shown.f ? stuffOf(shown.f) : usual.k) && slide('Grain and wear', 'w', 1, 0, 2, 0.05, pc)}
          {marks && slide('Dust', 'u', 1, 0, 2, 0.05, pc)}
          {marks && (shown.r ?? usual.r) > 0.35 && slide('Fingerprints', 't', 1, 0, 2, 0.05, pc)}
          {slide('Glow', 'g', 0, 0, 1, 0.02, pc)}
          {!hidden && slide('See-through', 'o', solidAs(usual?.o ?? 1, shown), 0.05, 1, 0.01, (v) => pc(1 - v))}
          <div className="grid grid-cols-2 gap-1.5">
            <button className={small} onClick={() => edit({ o: hidden ? undefined : 0 })}>{hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} {hidden ? 'Show it' : 'Hide it'}</button>
            <button className={small} disabled={!backs.some((k) => skin[k])} onClick={() => { const all = { ...now.current }; for (const k of backs) delete all[k]; put(all, 'back'); setSay('Back as it was.'); }}><RotateCcw className="h-3.5 w-3.5" /> Put back</button>
          </div>
        </> : !wall && <p className="opacity-80">{walls ? 'Click a wall to paint it, or to choose what that wall is made of: stone, brick, greenhouse glass and more. ' : ''}Walls can be painted one at a time. Every part of the furniture has its own colour, pattern and shine.</p>}
        {painted > 0 && <button className={`${small} w-full`} onClick={() => { put(Object.fromEntries(Object.entries(now.current).filter(([k]) => isOutside(k))), 'all'); setSay(`Everything in this ${spot} is back as it was. Undo brings your changes back.`); }}><RotateCcw className="h-3.5 w-3.5" /> Put everything in here back ({painted} changed)</button>}
      </div>
      <ImagePickerDialog open={picking} onClose={() => setPicking(false)} onPick={async (l) => { setPicking(false); const a = [].concat(l || [])[0]; if (a?.url) edit({ f: 'pic', src: a.url, ar: Math.round((await ratio(a)) * 1000) / 1000 }); }} />
    </section>
  );
}
