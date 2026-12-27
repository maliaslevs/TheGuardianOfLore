import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, FlipHorizontal2, Link2, Pencil, RotateCcw, Save, Search, Trash2, Unlink } from 'lucide-react';
import useKept from '@/hooks/useKept';
import { still } from '@/lib/motion';
import { PART_GROUPS, PART_LABEL, isPaired, baseOf, mirrorId, sideOf } from '@/lib/character/rig/skeleton';
import { FINGERS, HAND_SHAPES, MOVES, changesOf, copyPoseSide, flip, handFor, isChanged, mirrorPose, poseOf, rangeFor, signFor, withPose } from '@/lib/character/rig/pose';
import { POSE, POSES, POSE_GROUPS } from '@/lib/character/rig/poseLibrary';
import PoseIcon from '../PoseIcon';
import OptionChips, { FieldLabel } from '../controls/OptionChips';
import RangeField from '../controls/RangeField';

const DEG = 180 / Math.PI, deg = (v) => `${Math.round(v)}°`, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const chip = (on) => `rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`;
const small = 'inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40';
const Check = ({ on, set, children }) => <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-4 w-4 accent-primary" />{children}</label>;
const own = (p) => ({ pose: 'rest', joints: p.joints || {}, hands: p.hands || {}, aim: p.aim || {}, stand: p.stand || {}, own: p.id, ...(p.free && { free: true }) });
const plain = { rightHand: 'none', leftHand: 'none' };

const KEYS = ['joints', 'hands', 'aim', 'stand'], same = (a, b) => a.pose === b.pose && a.own === b.own && a.rightHand === b.rightHand && a.leftHand === b.leftHand && !!a.free === !!b.free && KEYS.every((k) => a[k] === b[k]);
const Cell = memo(function Cell({ id, label, get, on, pick }) {
  return (
    <button type="button" onClick={pick} aria-pressed={on} title={label}
      className={`flex flex-col items-center rounded-md border p-1 ${on ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-card text-foreground/80 hover:bg-muted'}`}>
      <PoseIcon id={id} get={get} className="h-14 w-14" /><span className="w-full truncate text-center text-[10px] leading-tight">{label}</span>
    </button>
  );
}, (x, y) => x.id === y.id && x.label === y.label && x.on === y.on);

// The ready-made poses and the person's own, as small drawings.
const Library = memo(function Library({ a, set }) {
  const [mine, setMine] = useKept('poses', []), [group, setGroup] = useState(''), [find, setFind] = useState(''), [name, setName] = useState(null);
  const q = find.trim().toLowerCase(), list = POSES.filter((p) => (q ? p.label.toLowerCase().includes(q) : !group || p.group === group)), saved = mine.filter((p) => (q ? p.name.toLowerCase().includes(q) : !group || group === 'mine'));
  const grid = useRef(null); useEffect(() => { const l = grid.current, on = l?.querySelector('[aria-pressed=true]'); if (on) l.scrollTop = on.offsetTop - 90; }, [group]); // (the pose it has, in view)
  const taken = () => { // the pose as it is now, by itself
    const p = poseOf({ ...a, ...plain }), ready = POSE[a.pose]?.hands || {}, hands = Object.fromEntries(['R', 'L'].map((s) => [s, a.hands[s] && a.hands[s] !== 'auto' ? a.hands[s] : ready[s]]).filter(([, v]) => v));
    return { joints: changesOf({ pose: 'rest', ...plain }, p).joints, hands, aim: p.aim, stand: p.stand, free: !!a.free };
  };
  const chosen = mine.find((p) => p.id === a.own), edited = chosen && KEYS.some((k) => JSON.stringify(a[k]) !== JSON.stringify(chosen[k] || {}));
  const keep = () => {
    const label = name.v.trim(); if (!label) return;
    if (name.id) setMine((l) => l.map((x) => (x.id === name.id ? { ...x, name: label } : x)));
    else { const it = { id: uid(), name: label, ...taken() }; setMine((l) => [it, ...l]); set(own(it)); setGroup('mine'); setFind(''); }
    setName(null);
  };
  const keepOver = () => { const it = { ...chosen, ...taken(), at: Date.now() }; setMine((l) => l.map((x) => (x.id === it.id ? it : x))); set(own(it)); };
  return (
    <div className="space-y-2">
      <FieldLabel>Ready-made poses</FieldLabel>
      <div className="relative"><Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" /><input value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Search ${POSES.length} poses`} aria-label="Search the poses" className="h-8 w-full rounded-md border border-input bg-background pl-7 pr-2 text-sm text-foreground" /></div>
      {!q && <div className="flex flex-wrap gap-1.5">{[['', 'All'], ...(mine.length ? [['mine', 'My poses']] : []), ...POSE_GROUPS].map(([id, label]) => <button key={id} type="button" className={chip(group === id)} onClick={() => setGroup(id)}>{label}</button>)}</div>}
      <div ref={grid} className="relative grid max-h-72 grid-cols-4 gap-1.5 overflow-y-auto pr-1">
        {saved.map((p) => <Cell key={p.id} id={`${p.id}:${p.at || 0}`} label={p.name} get={() => poseOf({ ...own(p), ...plain })} on={a.own === p.id} pick={() => set(own(p))} />)}
        {(q || group !== 'mine') && list.map((p) => <Cell key={p.id} id={p.id} label={p.label} get={() => poseOf({ pose: p.id, ...plain })} on={!a.own && a.pose === p.id} pick={() => set({ ...withPose(p.id), own: undefined })} />)}
      </div>
      {q && !list.length && !saved.length && <p className="text-xs text-muted-foreground">No pose is called that.</p>}
      {name ? (
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); keep(); }}>
          <input autoFocus value={name.v} onChange={(e) => setName({ ...name, v: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setName(null); }} placeholder="Name this pose" aria-label="The pose's name" maxLength={60} className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm text-foreground" />
          <button type="submit" disabled={!name.v.trim()} className={small}>Save</button><button type="button" onClick={() => setName(null)} className={small}>Cancel</button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={small} onClick={() => setName({ v: '' })} title="Keep this pose in My poses, for any of your characters"><Save className="h-3.5 w-3.5" />Save this pose</button>
          {edited && <button type="button" className={small} onClick={keepOver} title={`Keep these changes in “${chosen.name}”`}><Save className="h-3.5 w-3.5" />Save over it</button>}
          {chosen && <><button type="button" className={small} onClick={() => setName({ id: chosen.id, v: chosen.name })}><Pencil className="h-3.5 w-3.5" />Rename</button><button type="button" className={small} onClick={() => setMine((l) => l.filter((p) => p.id !== chosen.id))} title="Take it out of My poses. Characters standing like this keep their pose."><Trash2 className="h-3.5 w-3.5" />Delete</button></>}
        </div>
      )}
    </div>
  );
}, (x, y) => same(x.a, y.a));

function Joint({ a, set, pose, change, part, setPart }) {
  const [both, setBoth] = useState(false), id = part, side = id && sideOf(id), base = id && baseOf(id), pair = both && side;
  // a part picked on the figure: its sliders come into view
  const box = useRef(null), was = useRef(id); useEffect(() => { if (id && id !== was.current) box.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); was.current = id; }, [id]);
  const put = (joints) => change({ ...pose, joints: { ...pose.joints, ...joints } });
  const turn = (m, v) => { const r = [...(pose.joints[id] || [0, 0, 0])]; r[m.i] = (v / DEG) * signFor(id, m); put({ [id]: r, ...(pair && { [mirrorId(id)]: flip(r) }) }); };
  const reset = () => { const ready = poseOf({ ...a, joints: {} }).joints, one = (x) => ready[x] || [0, 0, 0]; put({ [id]: one(id), ...(pair && { [mirrorId(id)]: one(mirrorId(id)) }) }); };
  const pick = (b) => setPart(isPaired(b) ? `${b}_${side || 'R'}` : b);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><FieldLabel>Move a joint</FieldLabel>
        <button type="button" onClick={() => setBoth(!both)} aria-pressed={both} title={both ? 'Left and right move together' : 'Left and right move separately'} className={`mb-1.5 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${both ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>{both ? <Link2 className="h-3 w-3" /> : <Unlink className="h-3 w-3" />}{both ? 'Both sides together' : 'Sides separately'}</button>
      </div>
      <p className="-mt-1 text-[11px] text-muted-foreground">Pull the dots on the figure, or pick a part here or on the figure and turn it. Pull the hips and the feet stay where they are.</p>
      {PART_GROUPS.map((g) => (
        <div key={g.id} className="flex flex-wrap items-center gap-1.5">{g.parts.map((b) => <button key={b} type="button" aria-pressed={base === b} className={chip(base === b)} onClick={() => pick(b)}>{b === 'pelvis' ? 'Hips (whole body)' : PART_LABEL[b]}</button>)}</div>
      ))}
      {id && (
        <div ref={box} className="scroll-my-3 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">{id === 'pelvis' ? 'Hips (whole body)' : PART_LABEL[base]}{pair ? ' (both sides)' : ''}</p>
            <div className="flex items-center gap-1.5">
              {side && !both && ['R', 'L'].map((s) => <button key={s} type="button" aria-pressed={side === s} className={chip(side === s)} onClick={() => setPart(`${base}_${s}`)}>{s === 'L' ? 'Left' : 'Right'}</button>)}
              <button type="button" onClick={reset} title="Put this joint back as the ready-made pose has it" aria-label="Reset this joint" className="rounded p-1 text-muted-foreground hover:bg-muted"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          {MOVES[base].map((m) => {
            const [lo, hi] = rangeFor(id, m, a.free), v = (pose.joints[id]?.[m.i] || 0) * signFor(id, m) * DEG; if (hi - lo < 0.01) return null;
            return <div key={m.axis}><RangeField label={m.label} value={Math.round(v)} min={Math.round(Math.min(lo * DEG, v))} max={Math.round(Math.max(hi * DEG, v))} step={1} format={deg} onChange={(x) => turn(m, x)} /><div className="mt-0.5 flex justify-between text-[10px] text-muted-foreground"><span>{m.less}</span><span>{m.more}</span></div></div>;
          })}
        </div>
      )}
      <Check on={!!a.free} set={(free) => set({ free })}>Let joints bend further than a body can</Check>
    </div>
  );
}

function Hands({ a, set }) {
  const [side, setSide] = useState('R'), [fine, setFine] = useState(false), v = a.hands[side] ?? 'auto', shape = handFor(a, side), held = side === 'R' ? a.rightHand : a.leftHand, tilt = (poseOf(a).aim[side] || 0) * DEG;
  const put = (x) => set({ hands: { ...a.hands, [side]: x } }), curl = (i, k) => put(shape.map((f, n) => (n === i ? (i === 4 ? [k * 1.1 - 0.3, k * 0.95 - 0.1, k * 0.85 - 0.1, f[3]] : [k * 1.54 - 0.1, k * 1.7, k, f[3]]) : [...f]))), curled = (f, i) => Math.min(1, Math.max(0, i === 4 ? (f[1] + 0.1) / 0.95 : f[1] / 1.7));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><FieldLabel>Hands</FieldLabel><div className="mb-1.5 flex gap-1.5">{['R', 'L'].map((s) => <button key={s} type="button" aria-pressed={side === s} className={chip(side === s)} onClick={() => setSide(s)}>{s === 'L' ? 'Left' : 'Right'}</button>)}</div></div>
      <OptionChips options={HAND_SHAPES.map(([id, label]) => ({ id, label }))} value={Array.isArray(v) ? '' : v} onChange={put} />
      <button type="button" className="text-[11px] text-muted-foreground underline-offset-2 hover:underline" aria-expanded={fine} onClick={() => setFine(!fine)}>{fine ? 'Hide the fingers' : 'Bend each finger'}</button>
      {fine && FINGERS.map((label, i) => <RangeField key={label} label={label} value={curled(shape[i], i)} min={0} max={1} format={(k) => `${Math.round(k * 100)}%`} onChange={(k) => curl(i, k)} />)}
      {fine && <RangeField label="Spread" value={shape[0][3]} min={-0.1} max={0.3} format={(k) => `${Math.round(((k + 0.1) / 0.4) * 100)}%`} onChange={(k) => put(shape.map((f, i) => [f[0], f[1], f[2], i === 4 ? f[3] : [1, 0.2, -0.55, -1.4][i] * k]))} />}
      {held !== 'none' && <RangeField label="Tilt what it holds" value={Math.round(tilt)} min={-100} max={100} step={1} format={deg} onChange={(x) => set({ aim: { ...a.aim, [side]: x / DEG } })} />}
    </div>
  );
}

export default function PosePanel({ a, set, part, setPart, body }) {
  const pose = useMemo(() => poseOf(a), [a.pose, a.joints, a.hands, a.aim, a.stand, a.free, a.rightHand, a.leftHand]), changed = isChanged(a) && !a.own;
  const change = (p) => set({ ...changesOf(a, p) });
  const mirror = () => { const m = mirrorPose(pose), names = POSE[a.pose]?.hands || {}, was = (s) => a.hands[s] ?? names[s]; set({ ...changesOf(a, m), hands: Object.fromEntries([['R', was('L')], ['L', was('R')]].map(([s, v]) => [s, v ?? 'auto'])), aim: m.aim }); };
  const copy = (from) => { const to = from === 'L' ? 'R' : 'L', names = POSE[a.pose]?.hands || {}; set({ ...changesOf(a, copyPoseSide(pose, from)), hands: { ...a.hands, [to]: a.hands[from] ?? names[from] ?? 'auto' } }); };
  const stand = (s) => set({ stand: { ...a.stand, ...s } });
  if (body?.stiff) return (
    <div className="space-y-2 text-sm text-muted-foreground"><p>“{body.stiff.name}” replaces the whole body and can’t be posed: its bones were not recognised, or it isn’t shaped like a person standing up.</p><p>A model that is ready to pose has a skeleton inside (a “rig”), such as one from Mixamo, Blender, Unreal or VRoid. In 3D Models you can match its bones by hand or adjust its joints, or take it off to pose the built-in figure.</p></div>
  );
  return (
    <div className="space-y-6">
      <Library a={a} set={set} />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={small} onClick={mirror} title="Swap left and right"><FlipHorizontal2 className="h-3.5 w-3.5" />Mirror</button>
        <button type="button" className={small} onClick={() => copy('R')} title="Give the left arm and leg the pose of the right"><Copy className="h-3.5 w-3.5" />Right to left</button>
        <button type="button" className={small} onClick={() => copy('L')} title="Give the right arm and leg the pose of the left"><Copy className="h-3.5 w-3.5" />Left to right</button>
        <button type="button" className={small} disabled={!changed} onClick={() => set({ ...withPose(a.pose), own: undefined })} title="Undo every change to the ready-made pose"><RotateCcw className="h-3.5 w-3.5" />Undo my changes</button>
      </div>
      <Joint a={a} set={set} pose={pose} change={change} part={part} setPart={setPart} />
      <Hands a={a} set={set} />
      <div className="space-y-3">
        <FieldLabel>Standing</FieldLabel>
        <Check on={pose.stand.ground} set={(ground) => stand({ ground, ...(ground ? { lift: 0 } : {}) })}>Rest on the ground, whatever part is lowest</Check>
        <RangeField label="Off the ground" value={pose.stand.lift} min={pose.stand.ground ? 0 : -1} max={1.5} format={(v) => `${v.toFixed(2)} m`} onChange={(lift) => stand({ lift })} />
      </div>
    </div>
  );
}
