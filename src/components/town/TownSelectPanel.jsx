import React from 'react';
import { BoxSelect, Copy, RotateCcw, RotateCw, Trash2, Shuffle } from 'lucide-react';
import { findAsset } from '@/lib/town/assets';

const muted = { color: 'hsl(var(--muted-foreground))' };

const line = { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' };
const small = 'flex items-center justify-center gap-1 rounded-md border py-1.5 text-xs';

// What is selected on a town map: one thing's own settings, or what can be
// done to several at once.
export default function TownSelectPanel({ count, several, onSeveral, onAll, onNone, onTurn, onCopy, onDeleteAll, stamp, ...rest }) {
  return (
    <>
      <div className="space-y-2 p-3 pb-0">
        <button onClick={() => onSeveral(!several)} aria-pressed={several} className={`${small} w-full`} style={several ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : line}><BoxSelect className="h-3.5 w-3.5" /> Select several</button>
        <p className="text-xs" style={muted}>{several ? 'Click buildings to add or take away, or drag a box around them.' : 'Click a building or label to select it. Drag a box, or Shift-click, to select several.'} Then drag any one to move them all; the arrow keys work too.</p>
        <button onClick={onAll} className="text-xs underline" style={muted}>Select everything</button>
      </div>
      {count > 1 && (
        <div className="space-y-2 p-3">
          <p className="text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{count} selected</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => onTurn(-15)} className={small} style={line} title="Turn them together to the left (Q)"><RotateCcw className="h-3 w-3" /> Turn left</button>
            <button onClick={() => onTurn(15)} className={small} style={line} title="Turn them together to the right (E)"><RotateCw className="h-3 w-3" /> Turn right</button>
            <button onClick={onCopy} className={small} style={line} title="Copy them (⌘D)"><Copy className="h-3 w-3" /> Copy</button>
            <button onClick={onNone} className={small} style={line}>Clear</button>
          </div>
          <button onClick={onDeleteAll} className="flex w-full items-center justify-center gap-1 rounded-md py-1.5 text-xs" style={{ background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' }}><Trash2 className="h-3 w-3" /> Delete all {count}</button>
        </div>
      )}
      {stamp && <One stamp={stamp} {...rest} />}
    </>
  );
}

function One({ stamp, onChange, onCommit, onDelete }) {
  const deg = Math.round(((stamp.rot || 0) * 180) / Math.PI);
  const name = stamp.stampId === 'label' ? 'Label' : findAsset(stamp.stampId)?.label;
  return (
    <div className="space-y-3 p-3">
      <p className="text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{name}</p>
      {stamp.stampId === 'label' && (
        <input value={stamp.text || ''} onChange={(e) => onChange({ text: e.target.value })} onBlur={onCommit}
          className="w-full rounded-md border bg-transparent px-2 py-1.5 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }} />
      )}
      <div>
        <label className="text-xs" style={muted}>Rotation: {deg}°</label>
        <input type="range" min="-180" max="180" value={deg} onChange={(e) => onChange({ rot: (Number(e.target.value) * Math.PI) / 180 })}
          onPointerUp={onCommit} className="w-full" />
      </div>
      <div>
        <label className="text-xs" style={muted}>Size: {Math.round(stamp.size)}px</label>
        <input type="range" min="12" max="240" value={stamp.size} onChange={(e) => onChange({ size: Number(e.target.value) })}
          onPointerUp={onCommit} className="w-full" />
      </div>
      <div className="flex gap-2">
        {stamp.stampId !== 'label' && (
          <button onClick={() => { onChange({ seed: Math.random().toString(36).slice(2, 8), variant: Math.floor(Math.random() * 12) }); onCommit(); }}
            className="flex flex-1 items-center justify-center gap-1 rounded-md border py-1.5 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
            <Shuffle className="h-3 w-3" /> Vary
          </button>
        )}
        <button onClick={onDelete} className="flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs"
          style={{ background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' }}>
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>
    </div>
  );
}