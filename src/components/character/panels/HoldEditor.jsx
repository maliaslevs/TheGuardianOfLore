import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Hand, Move, RefreshCw, RotateCcw, Rotate3d, Users } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { HELD } from '@/lib/character/catalog';
import { HAND_SHAPES, fingersOf, handFor } from '@/lib/character/rig/pose';
import { flipHold, placeOn, slideTo, spinHold } from '@/lib/character/rig/grasp';
import { IN_HAND, clearHold, holdOwn, holdsAny, oursIn, ownIn, withHold } from '@/lib/character/heldThings';
import OptionChips, { FieldLabel } from '../controls/OptionChips';
import FingerSliders from '../controls/FingerSliders';
import RangeField from '../controls/RangeField';

const DEG = 180 / Math.PI, deg = (v) => `${Math.round(v)}°`, cm = (v) => `${(v * 100).toFixed(1)} cm`, ZERO = [0, 0, 0];
const chip = (on) => `inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`;
const small = 'inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40';
const SHAPES = HAND_SHAPES.map(([id, label]) => ({ id, label: id === 'auto' ? 'Close round it' : label }));

// How what they hold sits in the hand, and how the fingers go round it.
//   grip: { side, mode } while it is being set (the view is then close to that hand, with handles on the thing), or null
export default function HoldEditor({ a, set, assets, reloadAssets, body, grip, setGrip }) {
  const sides = ['R', 'L'].filter((s) => holdsAny(a, s)), side = sides.includes(grip?.side) ? grip.side : sides[0], item = side && ownIn(a, side), id = side && !item && oursIn(a, side), asset = item && assets.find((x) => x.id === item.asset_id);
  const th = body?.rig?.things?.[side], fits = th && (item ? th.item?.id === item.id : th.id === id), size = IN_HAND * (item?.scale || 1), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const hold = useMemo(() => (!fits ? null : item ? holdOwn(item, asset, th.P, size) : a.grips?.[id] || {}), [fits, th, item, asset, size, a.grips, id]);
  if (!sides.length) return null;
  const nameOf = (s) => { const o = ownIn(a, s); return o ? assets.find((x) => x.id === o.asset_id)?.name || 'Their gear' : HELD.find((x) => x.id === oursIn(a, s))?.label || ''; };
  const open = !!grip, put = (h, tag = 'hold') => set((now) => ({ ...now, ...withHold(now, side, h) }), tag), once = () => `hold${Date.now()}`, change = (p) => put({ ...hold, ...p }), part = (k, i, v) => change({ [k]: (hold[k] || ZERO).map((x, n) => (n === i ? v : x)) });
  const hand = hold?.hand || (a.hands[side] && a.hands[side] !== 'auto' ? a.hands[side] : 'auto'), fingers = (hand !== 'auto' && fingersOf(hand)) || body?.rig?.grasp?.[side]?.f || handFor(a, side);
  // the shape belongs to what is held, not to the pose: what the pose says about this hand no longer counts
  const shape = (x) => set((now) => ({ ...now, ...withHold(now, side, { ...hold, hand: x }), hands: { ...now.hands, [side]: 'auto' } }), Array.isArray(x) ? 'fingers' : once());
  const share = async (value) => {
    setBusy(true); setError('');
    try { await base44.entities.CharacterAsset.update(asset.id, { hold: value ? JSON.stringify({ ...value, size: item.scale || 1 }) : '' }); await reloadAssets(); if (value) set((now) => ({ ...now, ...clearHold(now, side) }), 'hold'); }
    catch (err) { console.error('How it is held could not be saved', err); setError('That could not be saved just now. Try again in a moment.'); }
    setBusy(false);
  };
  const changed = item ? !!item.hold || !!item.rotX || !!item.rotY || !!item.rotZ || !!item.offsetX || !!item.offsetZ : !!a.grips?.[id];
  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2"><FieldLabel>How it is held</FieldLabel>{sides.length > 1 && <div className="mb-1.5 flex gap-1.5">{sides.map((s) => <button key={s} type="button" aria-pressed={open && side === s} className={chip(open && side === s)} onClick={() => setGrip({ mode: 'move', ...grip, side: s })}>{s === 'L' ? 'Left' : 'Right'}</button>)}</div>}</div>
      {!open ? (
        <button type="button" onClick={() => setGrip({ side, mode: 'move' })} className={`${small} w-full justify-center bg-card py-2`}><Hand className="h-4 w-4" />Set the hand on {nameOf(side) || 'it'}</button>
      ) : !hold ? <p role="status" className="text-xs text-muted-foreground">Getting it ready…</p> : (
        <>
          <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{nameOf(side)}</span>, in the {side === 'L' ? 'left' : 'right'} hand. Pull the arrows to move it, or the rings to turn it; drag beside it to look round.</p>
          <div className="flex gap-1.5" role="group" aria-label="What the handles do">
            {[['move', 'Move', Move], ['turn', 'Turn', Rotate3d]].map(([k, label, Icon]) => <button key={k} type="button" aria-pressed={grip.mode === k} className={chip(grip.mode === k)} onClick={() => setGrip({ ...grip, side, mode: k })}><Icon className="h-3.5 w-3.5" />{label}</button>)}
          </div>
          <OptionChips label="Fingers" options={SHAPES} value={Array.isArray(hand) ? '' : hand} onChange={shape} />
          <FingerSliders shape={fingers} put={shape} />
          {item && <RangeField label="Held where along it" value={placeOn(th.P, hold)} min={0.02} max={0.98} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => put(slideTo(th.P, hold, v))} />}
          {item && <RangeField label="Size" value={item.scale || 1} min={0.05} max={3} format={(v) => `${v.toFixed(2)}×`} onChange={(v) => set({ customs: a.customs.map((c) => (c.id === item.id ? { ...c, scale: v } : c)) }, 'holdsize')} />}
          {[['Out of the palm', 0], ['Forward / back', 1], ['Towards the fingertips', 2]].map(([label, i]) => <RangeField key={label} label={label} value={hold.p?.[i] || 0} min={-0.3} max={0.3} step={0.002} format={cm} onChange={(v) => part('p', i, v)} />)}
          {[['Tip', 0], ['Spin', 1], ['Lean', 2]].map(([label, i]) => <RangeField key={label} label={label} value={Math.round((hold.r?.[i] || 0) * DEG)} min={-180} max={180} step={1} format={deg} onChange={(v) => part('r', i, v / DEG)} />)}
          <div className="flex flex-wrap gap-1.5">
            {item && <button type="button" className={small} onClick={() => put(flipHold(th.P, hold), once())}><ArrowUpDown className="h-3.5 w-3.5" />Hold the other end</button>}
            {item && <button type="button" className={small} onClick={() => put(spinHold(hold), once())}><RefreshCw className="h-3.5 w-3.5" />Quarter turn</button>}
            <button type="button" className={small} disabled={!changed} onClick={() => set((now) => ({ ...now, ...clearHold(now, side) }), once())} title="As it was before you changed it"><RotateCcw className="h-3.5 w-3.5" />Put back</button>
          </div>
          {item && <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground"><input type="checkbox" checked={!!hold.hang} onChange={(e) => change({ hang: e.target.checked ? 1 : 0 })} className="h-4 w-4 accent-primary" />It hangs from the hand and stays upright (a lantern, a bag)</label>}
          {asset && <div className="space-y-1 border-t border-border pt-2">
            <button type="button" className={small} disabled={busy || !changed} onClick={() => share(hold)}><Users className="h-3.5 w-3.5" />Hold it like this for everyone</button>
            {asset.hold && <button type="button" className={`${small} ml-1.5`} disabled={busy} onClick={() => share(null)}>Forget the shared grip</button>}
            <p className="text-[11px] text-muted-foreground">{asset.hold ? 'Every character who takes it up holds it the way you saved, unless you set theirs by hand.' : 'Keeps this with the item, so every character who takes it up holds it this way.'}</p>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          </div>}
          <button type="button" onClick={() => setGrip(null)} className={`${small} w-full justify-center bg-card py-2`}>Done</button>
        </>
      )}
    </div>
  );
}
