import React, { useState } from 'react';
import { Download, Link2, Unlink, RotateCcw, Copy } from 'lucide-react';
import { DEFAULT_APPEARANCE, PALETTES } from '@/lib/character/catalog';
import { PART_GROUPS, PART_LABEL, BONE, isPaired, sideOf, baseOf } from '@/lib/character/rig/skeleton';
import { partDims, setPartValue, resetPart, copySide, editTargets } from '@/lib/character/rig/bodyShape';
import { kitsIn, listKits } from '@/lib/character/rig/partKits';
import { curveOf } from '@/lib/character/body';
import { LIMITS } from '@/lib/character/species';
import { downloadReferenceBody } from '@/lib/character/rig/exportRig';
import { BODY_TYPES, FIGURES } from '@/lib/character/readyMade';
import PictureTiles from '../controls/PictureTiles';
import { FieldLabel } from '../controls/OptionChips';
import ColorField from '../controls/ColorField';
import RangeField from '../controls/RangeField';
import Sliders from '../controls/Sliders';

// a slider's ends, and never short of where it is
const ends = ([lo, hi], v) => ({ min: Math.min(lo, v), max: Math.max(hi, v) });
const pct = (v) => `${Math.round(v * 100)}%`;
// models to choose from: those not archived, and any this body is already made of
const offered = (assets, shape) => { const has = new Set(kitsIn({ shape })); return assets.filter((x) => !x.archived || has.has(`asset:${x.id}`)); };
const WHOLE = [['fat', 'Softness', 0, 1], ['muscle', 'Muscle', 0, 1], ['build', 'Build', 0.7, 1.6], ['curve', 'Curves', 0, 1]];
const PLACES = [['head', 'Head', 0.7, 1.5], ['neck', 'Neck', 0.7, 1.5], ['shoulders', 'Shoulders', 0.75, 1.35], ['bust', 'Chest', 0.5, 1.7], ['waist', 'Waist', 0.7, 1.4], ['hips', 'Hips', 0.75, 1.35], ['glutes', 'Seat', 0.6, 1.7], ['torso', 'Torso length', 0.8, 1.25], ['arms', 'Arm length', 0.7, 1.3], ['arm', 'Arms', 0.7, 1.5], ['hands', 'Hands', 0.75, 1.4], ['legs', 'Leg length', 0.7, 1.3], ['thighs', 'Thighs', 0.7, 1.5], ['calves', 'Calves', 0.7, 1.5], ['feet', 'Feet', 0.75, 1.4]];
const SIZE = [['len', 'Length'], ['width', 'Width'], ['depth', 'Depth']];
const LIMB_LABEL = { arm: 'Whole arm', leg: 'Whole leg' };
const chip = (on) => `rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`;

function PartEditor({ a, set, part, setPart, assets, range }) {
  const bone = BONE[part];
  const shape = a.shape;
  const p = shape.parts[part] || {};
  const dims = partDims(bone, a.body, shape);
  const setShape = (next) => set({ shape: next });
  const setVal = (k, v) => setShape(setPartValue(shape, part, k, v));
  const both = editTargets(part, shape).length > 1;
  const side = sideOf(part);
  const kits = listKits(offered(assets, shape));
  const limb = bone.limb;

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">
          {PART_LABEL[baseOf(part)]}{side ? (both ? ' (both sides)' : side === 'L' ? ' (left)' : ' (right)') : ''}
        </p>
        <div className="flex gap-1">
          {side && !shape.link && (
            <button type="button" title="Copy this part to the other side" onClick={() => setShape(copySide(shape, side, baseOf(part)))}
              className="rounded p-1 text-muted-foreground hover:bg-muted"><Copy className="h-3.5 w-3.5" /></button>
          )}
          <button type="button" title="Reset this part" onClick={() => setShape(resetPart(shape, part))}
            className="rounded p-1 text-muted-foreground hover:bg-muted"><RotateCcw className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {side && !shape.link && (
        <div className="flex gap-1.5">
          {['R', 'L'].map((s) => (
            <button key={s} type="button" className={chip(side === s)} onClick={() => setPart(`${baseOf(part)}_${s}`)}>{s === 'L' ? 'Left' : 'Right'}</button>
          ))}
        </div>
      )}

      {limb && (
        <div className="space-y-3">
          <FieldLabel>{LIMB_LABEL[limb]}{shape.link ? '' : ' (both sides)'}</FieldLabel>
          <RangeField label="Length" value={a.body[limb === 'arm' ? 'arms' : 'legs']} {...ends(range(limb === 'arm' ? 'arms' : 'legs'), a.body[limb === 'arm' ? 'arms' : 'legs'])} format={pct}
            onChange={(v) => set({ body: { ...a.body, [limb === 'arm' ? 'arms' : 'legs']: v } })} />
          <RangeField label="Thickness" value={shape.limbs[limb].thick} min={0.6} max={1.6} format={pct}
            onChange={(v) => setShape({ ...shape, limbs: { ...shape.limbs, [limb]: { ...shape.limbs[limb], thick: v } } })} />
        </div>
      )}
      {part === 'head' && (
        <RangeField label="Head size" value={a.body.head} {...ends(range('head'), a.body.head)} format={pct} onChange={(v) => set({ body: { ...a.body, head: v } })} />
      )}

      <div className="space-y-3">
        {limb && <FieldLabel>This part</FieldLabel>}
        {SIZE.map(([k, label]) => (
          <RangeField key={k} label={label} value={p[k] ?? 1} {...ends(range('parts'), p[k] ?? 1)} format={pct} onChange={(v) => setVal(k, v)} />
        ))}
        {['muscle', 'fat'].map((k) => (
          <div key={k}>
            <RangeField label={k === 'muscle' ? 'Muscle' : 'Fat'} value={dims[k]} min={0} max={1} format={(v) => (p[k] === undefined ? `${pct(v)} · whole body` : pct(v))} onChange={(v) => setVal(k, v)} />
            {p[k] !== undefined && (
              <button type="button" onClick={() => setVal(k, undefined)} className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline">Follow the whole body</button>
            )}
          </div>
        ))}
      </div>

      <div>
        <ColorField label="Colour" value={p.color || '#888888'} swatches={[...PALETTES.skin.slice(0, 6), ...PALETTES.cloth.slice(0, 6)]} onChange={(v) => setVal('color', v)} />
        <p className="mt-1 text-[11px] text-muted-foreground">
          {p.color ? <button type="button" className="underline-offset-2 hover:underline" onClick={() => setVal('color', undefined)}>Use the skin or outfit colour again</button> : 'Uses the skin or outfit colour until you pick one.'}
        </p>
      </div>

      <div>
        <FieldLabel>3D model</FieldLabel>
        <select value={p.model || ''} onChange={(e) => setVal('model', e.target.value || undefined)}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground">
          <option value="">Same as the whole body ({shape.kit === 'builtin' || !shape.kit ? 'built-in' : kits.find((k) => k.id === shape.kit)?.label || 'part file'})</option>
          <option value="builtin">Built-in</option>
          {kits.map((k) => <option key={k.id} value={k.id}>{k.label}{k.source === 'upload' ? ' (uploaded)' : ''}</option>)}
        </select>
      </div>
    </div>
  );
}

// usual: the body of their species' model · range(key): how far a size may go
export default function BodyPanel({ a, set, part, setPart, assets = [], usual = DEFAULT_APPEARANCE.body, range, limited = '' }) {
  const [busy, setBusy] = useState(false), rows = (list) => list.map(([k, label, lo, hi]) => { if (!LIMITS[k]) return [k, label, lo, hi]; const e = ends(range(k), a.body[k] ?? 1); return [k, label, e.min, e.max]; });
  const shape = a.shape;
  const setBody = (k, v) => set({ body: { ...a.body, [k]: v } });
  const typed = (t) => ({ fat: t.fat, muscle: t.muscle, build: usual.build * t.build }), like = (b, t) => Object.keys(t).every((k) => Math.abs(b[k] - t[k]) < 0.015), c = curveOf(a), near = FIGURES.reduce((x, y) => (Math.abs(y.curve - c) < Math.abs(x.curve - c) ? y : x));
  const pick = (base) => setPart(isPaired(base) ? `${base}_${sideOf(part || '') || 'L'}` : base);
  const kits = listKits(offered(assets, shape));
  // every size back to what is usual for their species; colours and models of single parts stay
  const resetAll = () => set({ body: { ...usual }, shape: { ...shape, limbs: DEFAULT_APPEARANCE.shape.limbs, parts: Object.fromEntries(Object.entries(shape.parts).map(([id, { color, model, fit }]) => [id, { ...(color ? { color } : {}), ...(model ? { model } : {}), ...(fit ? { fit } : {}) }]).filter(([, p]) => Object.keys(p).length)) } });

  return (
    <div className="space-y-5">
      <PictureTiles label="Body type" cols={3} near="" a={a} options={BODY_TYPES} value={BODY_TYPES.find((t) => like(a.body, typed(t)))?.id} look={(t) => ({ hair: 'short', body: { ...DEFAULT_APPEARANCE.body, fat: t.fat, muscle: t.muscle, build: t.build, curve: near.curve } })} onChange={(_, t) => set({ body: { ...a.body, ...typed(t) } })} />
      <PictureTiles label="Figure" cols={3} near="" a={a} options={FIGURES} value={near.id} look={(t) => ({ hair: 'short', body: { ...DEFAULT_APPEARANCE.body, curve: t.curve } })} onChange={(_, t) => setBody('curve', t.curve)} />
      <div className="space-y-3">
        <FieldLabel>Whole body</FieldLabel>
        <RangeField label="Height" value={a.body.height} {...ends(range('height'), a.body.height)} format={(v) => `${pct(v / usual.height)} · ${(v * 1.75).toFixed(2)} m`} onChange={(v) => setBody('height', v)} />
        <Sliders rows={rows(WHOLE)} values={{ ...a.body, curve: curveOf(a) }} onChange={setBody} />
      </div>

      <div className="space-y-3">
        <FieldLabel>Proportions</FieldLabel>
        <Sliders rows={rows(PLACES)} values={a.body} onChange={setBody} />
        <button type="button" onClick={resetAll} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted"><RotateCcw className="h-3 w-3" /> Reset proportions</button>
        <p className="text-[11px] text-muted-foreground">Clothes follow every slider. {limited ? `The sliders end at the sizes set for ${limited}. ` : ''}Resetting goes back to {limited ? 'the species’ own model' : 'the usual sizes'}.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <FieldLabel>One part at a time</FieldLabel>
          <button type="button" onClick={() => set({ shape: { ...shape, link: !shape.link } })}
            title={shape.link ? 'Left and right are edited together' : 'Left and right are edited separately'}
            className={`mb-1.5 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${shape.link ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>
            {shape.link ? <Link2 className="h-3 w-3" /> : <Unlink className="h-3 w-3" />} {shape.link ? 'Both sides together' : 'Sides separately'}
          </button>
        </div>
        <p className="-mt-1 text-[11px] text-muted-foreground">Pick a part here or click it on the figure.</p>
        {PART_GROUPS.map((g) => (
          <div key={g.id}>
            <p className="mb-1 text-[11px] text-muted-foreground">{g.label}</p>
            <div className="flex flex-wrap gap-1.5">
              {g.parts.map((base) => (
                <button key={base} type="button" className={chip(part && baseOf(part) === base)} onClick={() => pick(base)}>{PART_LABEL[base]}</button>
              ))}
            </div>
          </div>
        ))}
        {part && BONE[part] && <PartEditor a={a} set={set} part={part} setPart={setPart} assets={assets} range={range} />}
        {!shape.link && (
          <div className="flex gap-1.5">
            <button type="button" className={chip(false)} onClick={() => set({ shape: copySide(shape, 'L') })}>Copy left onto right</button>
            <button type="button" className={chip(false)} onClick={() => set({ shape: copySide(shape, 'R') })}>Copy right onto left</button>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <FieldLabel>Body part models</FieldLabel>
        <select value={shape.kit || 'builtin'} onChange={(e) => set({ shape: { ...shape, kit: e.target.value } })}
          className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground">
          <option value="builtin">Built-in body</option>
          {kits.map((k) => <option key={k.id} value={k.id}>{k.label}{k.source === 'upload' ? ' (uploaded)' : ''}</option>)}
        </select>
        <p className="text-[11px] text-muted-foreground">
          The whole body's 3D parts. Parts a file doesn't include stay built-in, and any part can use a different model.
          A whole model is taken apart at its joints. Mix the parts of several in the Parts tab. For parts that fit exactly, model them on the reference body and name each after it (upperArm_L, foot_R…).
        </p>
        <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await downloadReferenceBody(); } finally { setBusy(false); } }}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted">
          <Download className="h-3.5 w-3.5" /> Download the reference body (.glb)
        </button>
      </div>
    </div>
  );
}
