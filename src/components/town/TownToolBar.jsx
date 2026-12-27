import React from 'react';
import { Paintbrush, Shapes, MousePointer2, Palette, Eraser, Type, Undo2, Redo2, House, Spline, Route } from 'lucide-react';

const TOOLS = [
  { id: 'paint', label: 'Paint', icon: Paintbrush },
  { id: 'street', label: 'Streets', icon: Route },
  { id: 'build', label: 'Buildings', icon: House },
  { id: 'stamp', label: 'Elements', icon: Shapes },
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'recolor', label: 'Recolor', icon: Palette },
  { id: 'erase', label: 'Erase', icon: Eraser },
  { id: 'label', label: 'Label', icon: Type },
  { id: 'border', label: 'Border', icon: Spline },
];

export default function TownToolBar({ bordered = false, builds = true, tool, onTool, canUndo, canRedo, onUndo, onRedo }) {
  const btn = 'flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium';
  return (
    <div className="space-y-1 border-b p-2" style={{ borderColor: 'hsl(var(--border))' }}>
      <div className="grid grid-cols-3 gap-1">
        {TOOLS.filter((t) => (t.id !== 'border' || bordered) && (t.id !== 'build' || builds)).map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onTool(id)} className={btn} title={label}
            style={tool === id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <button onClick={onUndo} disabled={!canUndo} title="Undo" className="rounded-md p-1.5 disabled:opacity-30 hover:bg-[hsl(var(--muted))]"><Undo2 className="h-4 w-4" /></button>
        <button onClick={onRedo} disabled={!canRedo} title="Redo" className="rounded-md p-1.5 disabled:opacity-30 hover:bg-[hsl(var(--muted))]"><Redo2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}