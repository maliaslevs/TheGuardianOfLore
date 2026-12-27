import React from 'react';
import { Trash2 } from 'lucide-react';
import { SLOTS } from '@/lib/character/catalog';
import RangeField from '../controls/RangeField';
import BoneMatch from './BoneMatch';

// Placement controls for one uploaded model attached to the character.
export default function CustomMeshRow({ item, asset, found, onChange, onRemove, onJoints }) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-background p-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate text-sm font-medium text-foreground">{asset?.name || 'Missing model'}</span>
        <button type="button" onClick={onRemove} title="Remove from character" className="text-muted-foreground hover:text-destructive">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <select value={item.slot} onChange={(e) => onChange({ slot: e.target.value })}
        className="h-8 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground">
        {SLOTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <RangeField label="Size" value={item.scale} min={0.1} max={3} format={(v) => `${v.toFixed(2)}×`} onChange={(v) => onChange({ scale: v })} />
      <RangeField label="Turn" value={item.rotY} min={-180} max={180} step={5} format={(v) => `${v}°`} onChange={(v) => onChange({ rotY: v })} />
      <RangeField label="Tilt" value={item.rotX} min={-180} max={180} step={15} format={(v) => `${v}°`} onChange={(v) => onChange({ rotX: v })} />
      <RangeField label="Raise / lower" value={item.offsetY} min={-1} max={1} format={(v) => v.toFixed(2)} onChange={(v) => onChange({ offsetY: v })} />
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="color" value={item.color || '#b8aa98'} onChange={(e) => onChange({ color: e.target.value })}
          className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent" />
        {item.color ? (
          <button type="button" onClick={() => onChange({ color: null })} className="underline">Use original colors</button>
        ) : <span>Tint (optional)</span>}
      </div>
      {item.slot === 'body' && found && <BoneMatch found={found} value={item.bones || {}} onChange={(bones) => onChange({ bones })} asset={asset} onJoints={onJoints} />}
    </div>
  );
}