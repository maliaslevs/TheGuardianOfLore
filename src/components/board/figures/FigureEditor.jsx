import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, CopyPlus, Loader2, Maximize, Plus, Redo2, RotateCcw, Undo2, UserMinus, X, ZoomIn } from 'lucide-react';
import OptionChips, { FieldLabel } from '@/components/character/controls/OptionChips';
import RangeField from '@/components/character/controls/RangeField';
import PosePanel from '@/components/character/panels/PosePanel';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { toast } from '@/components/ui/use-toast';
import { only } from '@/hooks/useBoardFigures';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import useUndo from '@/hooks/useUndo';
import { HELD } from '@/lib/character/catalog';
import { EXPRESSIONS } from '@/lib/character/face/spec';
import { changesOf } from '@/lib/character/rig/pose';
import { BACKS, FLOORS, MOST, SHAPES, castLine, change, namesOf, personIn, sameAgain, turnTo, withNew, without, writeScene } from '@/lib/figures/scene';
import { createStage } from '@/lib/figures/stage';
import { SIZES, keepPicture } from '@/lib/figures/stills';
import { lookOf } from '@/lib/figures/troupe';
import { trimPose } from '@/lib/room/decor/person';
import { useSaver } from '@/lib/saveHub';
import FigurePicker from './FigurePicker';

const small = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40', field = 'h-8 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground', chip = (on) => `rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`;
const VIEWS = [['all', 'All of it'], ['one', 'This one'], ['front', 'Front'], ['left', 'Left'], ['right', 'Right'], ['back', 'Back'], ['above', 'Above'], ['below', 'Below'], ['face', 'Face']], TABS = [['pose', 'Pose'], ['place', 'Place'], ['look', 'Look'], ['scene', 'Scene']];
const HINTS = { pose: 'Pull a dot to move that part. Click a part, then drag a coloured ring to turn it. Drag beside the figure to look round, scroll to come closer.', place: 'Drag a figure to move it, the ring at its feet to turn it, and with Shift to lift it.', look: 'Only in this scene: the character’s own card stays as it is.', scene: 'Drag to look round, scroll to come closer, drag with the right button to move the picture.' };
const metres = (v) => `${v.toFixed(2)} m`, typing = (el) => el?.isContentEditable || el?.tagName === 'TEXTAREA' || (el?.tagName === 'INPUT' && !['checkbox', 'color', 'range', 'radio', 'button'].includes(el.type));
const Colour = ({ label, value, onChange }) => <label className="flex items-center justify-between gap-2 text-xs text-foreground">{label}<input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent" /></label>;

// Turning, posing and setting out a 3D scene, on its own card: the scene is shown in the card (`box`), and this is the panel beside it.
//   start: the scene as it is · low: the panel lies along the foot of the board · zoom: how large the board is shown
//   onKeep(text): keep the scene · onShot(scene, canvas): and its picture, when it is closed · onKnow(card): a lore card that was added to it
export default function FigureEditor({ title, start, box, lore, zoom, low, universeId, worldId, onKeep, onShot, onKnow, onClose }) {
  const { value: scene, set, undo, redo, canUndo, canRedo } = useUndo(start), [assets, , ready] = useCharacterAssets();
  const [at, setAt] = useState(start.cast[0]?.i || ''), [part, setPart] = useState(null), [tab, setTab] = useState('pose'), [state, setState] = useState({ waiting: 1, notes: {}, stiff: {}, lost: [] }), [adding, setAdding] = useState(false), [behind, setBehind] = useState(false), [camera, setCamera] = useState(false), [size, setSize] = useState(1600), [clear, setClear] = useState(false), [taking, setTaking] = useState(false);
  const stage = useRef(null), panel = useRef(null), view = useRef(start.view), pulls = useRef(0), now = useRef({}), wait = useRef(0), first = useRef(start), changed = useRef(false);
  const f = scene.cast.find((x) => x.i === at) || scene.cast[0] || null, i = f?.i || '', names = useMemo(() => namesOf(scene, lore), [scene, lore]), known = useMemo(() => ({ cards: lore, assets, ready }), [lore, assets, ready]), look = useMemo(() => (f ? lookOf(f, known) : null), [f, known]), a = look?.a || null, stiff = state.stiff[i] || '';
  now.current = { scene, i, a, part, tab, known, onKeep, onShot, free: a?.free, lost: state.lost.length };

  const edit = (patch, tag) => { const id = now.current.i; set((s) => change(s, id, patch), `${tag}:${id}`); }, whole = (key, patch) => set((s) => ({ ...s, [key]: typeof patch === 'object' ? { ...s[key], ...patch } : patch }), `${key}:${Object.keys(Object(patch)).join()}`);
  const pose = (patch, tag) => { const { a: was } = now.current; if (was) edit({ ps: trimPose({ ...was, ...patch }) }, tag || `ps:${Object.keys(patch).sort().join()}`); };

  // ── keeping it ──
  const full = () => ({ ...now.current.scene, view: view.current, drawn: '' });
  const send = () => { if (!wait.current) return; clearTimeout(wait.current); wait.current = 0; now.current.onKeep(writeScene(full())); };
  const stir = () => { changed.current = true; clearTimeout(wait.current); wait.current = setTimeout(send, 900); };
  useSaver({ busy: () => !!wait.current, flush: send });
  useEffect(() => { if (scene !== first.current) stir(); first.current = null; }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { send(); }, [scene.shape]); // eslint-disable-line react-hooks/exhaustive-deps -- (the card takes its new shape at once)

  // ── the scene itself ──
  useEffect(() => {
    const el = box.querySelector('[data-figure-stage]'), s = createStage({
      el, ask: () => { const { i: id, part: joint, tab: t, free } = now.current; return { mode: t === 'pose' ? 'pose' : t === 'place' ? 'place' : '', at: id, joint, free }; }, onState: setState,
      onPick: (id, joint) => { setAt(id); setPart(joint); }, onView: (v) => { view.current = v; stir(); },
      onPose: (id, p, done) => { const { a: was } = now.current; if (!was) return; set((q) => change(q, id, { ps: trimPose({ ...was, ...changesOf(was, p) }) }), `pull${pulls.current}`); if (done) pulls.current += 1; },
      onPlace: (id, patch, done) => { set((q) => change(q, id, patch), `drag${pulls.current}`); if (done) pulls.current += 1; },
    });
    stage.current = s;
    return () => { // closed, or the page was left: what was changed is kept, with a new picture (the old one stays when nothing was changed and somebody in it is gone)
      send(); if ((changed.current || (!start.drawn && !now.current.lost)) && s.there && now.current.scene.cast.length) { view.current = s.view(); const last = full(); now.current.onKeep(writeScene(last)); try { now.current.onShot(last, s.shoot(1000)); } catch (err) { console.error('No picture of the scene', err); } } s.dispose(); stage.current = null;
    };
  }, [box]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.show(scene, known); }, [scene, known, box]);
  useEffect(() => { stage.current?.zoomed(zoom); }, [zoom, box]);
  useEffect(() => { stage.current?.wake(); }, [tab, i, part]);
  useEffect(() => { const el = panel.current, stop = (e) => e.stopPropagation(); el.addEventListener('wheel', stop); return () => el.removeEventListener('wheel', stop); }, []);
  useEffect(() => {
    // (not while a window is open on top; a board in a room is in one itself)
    const key = (e) => { if (typing(e.target) || [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].some((d) => !d.contains(panel.current))) return; const k = e.key.toLowerCase(); if (k === 'escape') { e.preventDefault(); e.stopPropagation(); // (heard before the room this board may hang in, which would close as well)
      if (part) setPart(null); else onClose(); return; } if (!(e.metaKey || e.ctrlKey) || e.altKey || (k !== 'z' && k !== 'y')) return; e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo(); };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [undo, redo, part, onClose]);

  const add = (item, entry) => { setAdding(false); if (entry) onKnow(entry); const [next, id] = withNew(now.current.scene, item.id, item.label); set(() => next); setAt(id); setPart(null); setTab(item.kind === 'person' || item.kind === 'race' ? 'pose' : 'place'); };
  const twin = () => { const [next, id] = sameAgain(now.current.scene, i); set(() => next); setAt(id); setPart(null); };
  const out = () => { const left = scene.cast.filter((x) => x.i !== i); set((s) => without(s, i)); setAt(left[0]?.i || ''); setPart(null); };
  const face = (to) => { if (to === 'us') { const p = stage.current?.view().p; if (p) edit({ turn: turnTo(f, [p[0], p[2]]) }, 'face'); return; } const o = scene.cast.find((x) => x.i === to); if (o) edit({ turn: turnTo(f, o.at) }, 'face'); };
  const take = async () => {
    setTaking(true); try { const bare = clear || scene.back.kind === 'clear', canvas = stage.current.shoot(size, clear); await keepPicture(canvas, title || castLine(scene, lore), { universe_id: universeId || '', world_id: worldId || '', ...only(scene) }, bare); toast({ title: 'Saved to your Images', description: 'Hang it in a room, or use it on any card.' }); setCamera(false); }
    catch (err) { console.error(err); toast({ title: 'The picture was not saved', description: 'Please check your connection and try again.', variant: 'destructive' }); } setTaking(false);
  };
  const wide = Math.max(8, ...scene.cast.flatMap((x) => x.at.map(Math.abs))), full12 = scene.cast.length >= MOST, person = f && !!look?.a, own = person && !!personIn(f);

  return (
    <aside ref={panel} aria-label="Pose this scene" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      className={`absolute z-30 flex cursor-default flex-col border-border bg-card text-card-foreground shadow-2xl ${low ? 'inset-x-0 bottom-0 h-[48%] border-t' : 'inset-y-0 right-0 w-[340px] border-l'}`} style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
      <div className="space-y-2 border-b border-border p-3">
        <div className="flex items-center gap-1.5">
          <h2 className="min-w-0 flex-1 truncate text-sm font-bold">{title || 'Pose this scene'}</h2>
          <button type="button" onClick={undo} disabled={!canUndo} title="Undo" aria-label="Undo" className={small}><Undo2 className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={redo} disabled={!canRedo} title="Redo" aria-label="Redo" className={small}><Redo2 className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={onClose} title="Finish, and put the picture on the card" className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"><Check className="h-3.5 w-3.5" />Done</button>
        </div>
        <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto" role="group" aria-label="In this scene">
          {scene.cast.map((x) => <button key={x.i} type="button" aria-pressed={x.i === i} onClick={() => { setAt(x.i); setPart(null); }} className={`max-w-full truncate ${chip(x.i === i)} ${state.lost.includes(x.i) ? 'line-through opacity-60' : ''}`}>{names[x.i]}</button>)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={small} disabled={full12} onClick={() => setAdding(true)} title={full12 ? `A scene holds ${MOST} figures at most` : 'Put someone or something else in this scene'}><Plus className="h-3.5 w-3.5" />Add</button>
          <button type="button" className={small} disabled={!f || full12} onClick={twin} title="The same figure once more, to pose another way"><CopyPlus className="h-3.5 w-3.5" />Same again</button>
          <button type="button" className={small} disabled={!f} onClick={out} title="Take the chosen figure out of this scene"><UserMinus className="h-3.5 w-3.5" />Take out</button>
          {state.waiting > 0 && scene.cast.length > 0 && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" role="status"><Loader2 className="h-3.5 w-3.5 animate-spin" />Getting ready…</span>}
        </div>
        {state.notes[i] && <p role="alert" className="text-xs text-destructive">{state.notes[i]}</p>}
        {state.back && <p role="alert" className="text-xs text-destructive">{state.back}</p>}
      </div>
      <div className="flex gap-0.5 border-b border-border px-2 py-1.5" role="tablist">{TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-md px-2 py-1 text-xs font-medium ${tab === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{label}</button>)}</div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        <p className="text-[11px] text-muted-foreground">{!f && tab !== 'scene' ? 'Nobody is in this scene. Add someone or something first.' : HINTS[tab]}</p>
        {tab === 'pose' && f && (person ? <>
          <div className="flex flex-wrap gap-1.5">
            {scene.cast.length > 1 && <button type="button" className={small} onClick={() => stage.current?.look('one')} title="Fill the picture with the chosen figure"><ZoomIn className="h-3.5 w-3.5" />Come closer</button>}
            {scene.cast.length > 1 && <button type="button" className={small} onClick={() => stage.current?.look('all')} title="See the whole scene again"><Maximize className="h-3.5 w-3.5" />See them all</button>}
            {own && !stiff && <button type="button" className={small} disabled={!f.ps} onClick={() => edit({ ps: undefined }, 'card')} title="Stand the way they do on their lore card"><RotateCcw className="h-3.5 w-3.5" />As on their card</button>}
          </div>
          <PosePanel a={a} set={pose} part={part} setPart={setPart} body={stiff ? { stiff: { name: stiff } } : null} />
        </> : !state.lost.includes(i) && <p className="text-sm text-muted-foreground">This has no joints to pose. Under Place you can move it, turn it and change its size.</p>)}
        {tab === 'place' && f && <>
          <RangeField label="Turned" value={Math.round(f.turn)} min={-180} max={180} step={1} format={(v) => `${v}°`} onChange={(turn) => edit({ turn }, 'turn')} />
          <label className="block"><FieldLabel>Turn to face</FieldLabel><select value="" onChange={(e) => face(e.target.value)} className={field}><option value="" disabled>Choose…</option><option value="us">Whoever looks at the picture</option>{scene.cast.filter((x) => x.i !== i).map((x) => <option key={x.i} value={x.i}>{names[x.i]}</option>)}</select></label>
          <RangeField label="Left and right" value={f.at[0]} min={-wide} max={wide} format={metres} onChange={(x) => edit({ at: [x, f.at[1]] }, 'x')} />
          <RangeField label="Back and front" value={f.at[1]} min={-wide} max={wide} format={metres} onChange={(z) => edit({ at: [f.at[0], z] }, 'z')} />
          <RangeField label="Off the ground" value={f.up} min={Math.min(0, f.up)} max={Math.max(3, f.up)} format={metres} onChange={(up) => edit({ up }, 'up')} />
          <RangeField label="Size" value={Math.log2(f.size)} min={-4} max={3} format={(v) => `${Math.round(2 ** v * 100)}%`} onChange={(v) => edit({ size: Math.abs(v) < 0.04 ? 1 : 2 ** v }, 'size')} />
          <button type="button" className={small} onClick={() => edit({ up: 0, turn: 0, size: 1 }, 'plain')}><RotateCcw className="h-3.5 w-3.5" />Usual size and direction</button>
        </>}
        {tab === 'look' && f && (person ? <>
          <OptionChips label="Expression" options={[...(own ? [{ id: '', label: 'As on their card' }] : []), ...EXPRESSIONS]} value={f.mood || (own ? '' : a.face.mood)} onChange={(mood) => edit({ mood: mood || undefined }, 'mood')} />
          {[['R', 'Right hand', 'rightHand'], ['L', 'Left hand', 'leftHand']].map(([k, label, was]) => <OptionChips key={k} label={label} part="held" options={[...(own ? [{ id: '', label: 'As on their card' }] : []), ...HELD]} value={f[k] || (own ? '' : a[was])} onChange={(v) => edit({ [k]: v || undefined }, k)} />)}
        </> : <p className="text-sm text-muted-foreground">Only characters have a face and hands.</p>)}
        {tab === 'scene' && <>
          <div><FieldLabel>Look from</FieldLabel><div className="flex flex-wrap gap-1.5">{VIEWS.map(([k, label]) => <button key={k} type="button" className={chip(false)} onClick={() => stage.current?.look(k)}>{label}</button>)}</div></div>
          <OptionChips label="Shape of the card" options={SHAPES.map(([id, label]) => ({ id, label }))} value={scene.shape} onChange={(v) => whole('shape', v)} />
          <div className="space-y-2"><OptionChips label="Behind them" options={BACKS.map(([id, label]) => ({ id, label }))} value={scene.back.kind} onChange={(kind) => { whole('back', { kind }); if (kind === 'picture' && !scene.back.url) setBehind(true); }} />
            {['plain', 'fade'].includes(scene.back.kind) && <Colour label={scene.back.kind === 'fade' ? 'At the top' : 'Colour'} value={scene.back.a} onChange={(c) => whole('back', { a: c })} />}{scene.back.kind === 'fade' && <Colour label="At the foot" value={scene.back.b} onChange={(c) => whole('back', { b: c })} />}
            {scene.back.kind === 'picture' && <button type="button" className={small} onClick={() => setBehind(true)}>{scene.back.url ? 'Choose another picture' : 'Choose a picture'}</button>}</div>
          <div className="space-y-2"><OptionChips label="They stand on" options={FLOORS.map(([id, label]) => ({ id, label }))} value={scene.floor.kind} onChange={(kind) => whole('floor', { kind })} />{['stand', 'ground'].includes(scene.floor.kind) && <Colour label="Its colour" value={scene.floor.c} onChange={(c) => whole('floor', { c })} />}</div>
          <RangeField label="Light comes from" value={scene.light.from} min={-180} max={180} step={1} format={(v) => (Math.abs(v) < 8 ? 'the front' : Math.abs(v) > 172 ? 'behind' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'right' : 'left'}`)} onChange={(from) => whole('light', { from })} />
          <RangeField label="How strong" value={scene.light.power} min={0.1} max={3} format={(v) => `${Math.round(v * 100)}%`} onChange={(power) => whole('light', { power })} />
        </>}
      </div>
      <div className="border-t border-border p-3 pr-[6.5rem]">
        {/* (the app's own Save button is in this corner) */}
        {camera ? <div className="space-y-2">
          <div className="flex items-center gap-1.5">{SIZES.map(([n, label]) => <button key={n} type="button" aria-pressed={size === n} title={`${n} pixels on its long side`} className={chip(size === n)} onClick={() => setSize(n)}>{label}</button>)}<button type="button" aria-label="Close" onClick={() => setCamera(false)} className="ml-auto rounded p-1 text-muted-foreground hover:bg-muted"><X className="h-3.5 w-3.5" /></button></div>
          {scene.back.kind !== 'clear' && <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} className="h-4 w-4 accent-primary" />Without what is behind them</label>}
          <button type="button" disabled={taking || !!state.waiting} onClick={take} className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">{taking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}Save it to my Images</button>
        </div> : <button type="button" disabled={!scene.cast.length} onClick={() => setCamera(true)} className={`${small} w-full`} title="Keep a picture of this pose in your Images library"><Camera className="h-3.5 w-3.5" />Take a picture for my Images…</button>}
      </div>
      {adding && <FigurePicker universeId={universeId} worldId={worldId} onPick={add} onClose={() => setAdding(false)} />}
      <ImagePickerDialog open={behind} onClose={() => setBehind(false)} onPick={(l) => { if (l[0]) whole('back', { kind: 'picture', url: l[0].url }); }} meta={{ universe_id: universeId || '', world_id: worldId || '' }} />
    </aside>
  );
}
