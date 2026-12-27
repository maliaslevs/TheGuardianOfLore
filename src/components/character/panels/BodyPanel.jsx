import React, { useState } from 'react';
import { Download, Link2, Unlink, RotateCcw, Copy } from 'lucide-react';
import { POSES, PALETTES } from '@/lib/character/catalog';
import { RACE_PRESETS } from '@/lib/character/racePresets';
import { PART_GROUPS, PART_LABEL, BONE, isPaired, sideOf, baseOf } from '@/lib/character/rig/skeleton';
import { partDims, setPartValue, resetPart, copySide, editTargets } from '@/lib/character/rig/bodyShape';
import { listKits } from '@/lib/character/rig/partKits';
import { downloadReferenceBody } from '@/lib/character/rig/exportRig';
import OptionChips, { FieldLabel } from '../controls/OptionChips';
import ColorField from '../controls/ColorField';
import RangeField from '../controls/RangeField';

const pct = (v) => `${Math.round(v * 100)}%`;
const WHOLE = [['height', 'Height', 0.55, 1.4], ['build', 'Build', 0.7, 1.6], ['torso', 'Torso length', 0.8, 1.25], ['muscle', 'Muscle', 0, 1], ['fat', 'Fat', 0, 1]];
const SIZE = [['len', 'Length', 0.6, 1.6], ['width', 'Width', 0.6, 1.7], ['depth', 'Depth', 0.6, 1.7]];
const LIMB_LABEL = { arm: 'Whole arm', leg: 'Whole leg' };
const chip = (on) => `rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`;

function PartEditor({ a, set, part, setPart, assets }) {
  const bone = BONE[part];
  const shape = a.shape;
  const p = shape.parts[part] || {};
  const dims = partDims(bone, a.body, shape);
  const setShape = (next) => set({ shape: next });
  const setVal = (k, v) => setShape(setPartValue(shape, part, k, v));
  const both = editTargets(part, shape).length > 1;
  const side = sideOf(part);
  const kits = listKits(assets);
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
          <RangeField label="Length" value={a.body[limb === 'arm' ? 'arms' : 'legs']} min={0.7} max={1.3} format={pct}
            onChange={(v) => set({ body: { ...a.body, [limb === 'arm' ? 'arms' : 'legs']: v } })} />
          <RangeField label="Thickness" value={shape.limbs[limb].thick} min={0.6} max={1.6} format={pct}
            onChange={(v) => setShape({ ...shape, limbs: { ...shape.limbs, [limb]: { ...shape.limbs[limb], thick: v } } })} />
        </div>
      )}
      {part === 'head' && (
        <RangeField label="Head size" value={a.body.head} min={0.7} max={1.5} format={pct} onChange={(v) => set({ body: { ...a.body, head: v } })} />
      )}

      <div className="space-y-3">
        {limb && <FieldLabel>This part</FieldLabel>}
        {SIZE.map(([k, label, min, max]) => (
          <RangeField key={k} label={label} value={p[k] ?? 1} min={min} max={max} format={pct} onChange={(v) => setVal(k, v)} />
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

export default function BodyPanel({ a, set, part, setPart, assets = [] }) {
  const [busy, setBusy] = useState(false);
  const shape = a.shape;
  const setBody = (k, v) => set({ body: { ...a.body, [k]: v } });
  const pick = (base) => setPart(isPaired(base) ? `${base}_${sideOf(part || '') || 'L'}` : base);
  const kits = listKits(assets);

  return (
    <div className="space-y-5">
      <div>
        <FieldLabel>Ancestry presets</FieldLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {RACE_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => set({ race: p.id, ...p.patch, body: { ...a.body, ...p.patch.body } })}
              className={`rounded-md border px-2 py-2 text-xs font-medium ${a.race === p.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <OptionChips label="Pose" options={POSES} value={a.pose} onChange={(v) => set({ pose: v })} />

      <div className="space-y-3">
        <FieldLabel>Whole body</FieldLabel>
        {WHOLE.map(([k, label, min, max]) => (
          <RangeField key={k} label={label} value={a.body[k]} min={min} max={max} format={pct} onChange={(v) => setBody(k, v)} />
        ))}
        <ColorField label="Skin" value={a.skin} swatches={PALETTES.skin} onChange={(v) => set({ skin: v })} />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <FieldLabel>Body parts</FieldLabel>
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
        {part && BONE[part] && <PartEditor a={a} set={set} part={part} setPart={setPart} assets={assets} />}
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
          Upload part files in the 3D Models tab: name each part after the reference body's parts (upperArm_L, foot_R…).
        </p>
        <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await downloadReferenceBody(); } finally { setBusy(false); } }}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted">
          <Download className="h-3.5 w-3.5" /> Download the reference body (.glb)
        </button>
      </div>
    </div>
  );
}
