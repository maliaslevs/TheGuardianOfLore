import React from 'react';
import { PenLine, Highlighter, Minus, MoveUpRight, Square, Circle, Eraser, Undo2, Check } from 'lucide-react';
import { DRAW_COLORS, DRAW_WIDTHS } from '@/lib/boardDrawing';

const TOOLS = [
  ['pen', PenLine, 'Pen'],
  ['highlighter', Highlighter, 'Highlighter'],
  ['line', Minus, 'Line'],
  ['arrow', MoveUpRight, 'Arrow'],
  ['rect', Square, 'Box'],
  ['ellipse', Circle, 'Circle'],
  ['eraser', Eraser, 'Eraser: click or drag over drawings'],
];

// The drawing tools shown while drawing on a board.
export default function DrawBar({ tool, color, width, onTool, onColor, onWidth, onUndo, canUndo, onDone }) {
  const btn = (on) => `flex h-8 w-8 items-center justify-center rounded-md ${on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`;
  return (
    <div onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      className="absolute left-3 right-3 top-[3.75rem] z-20 flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1.5 shadow-lg"
      style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
      {TOOLS.map(([id, Icon, label]) => (
        <button key={id} title={label} onClick={() => onTool(id)} className={btn(tool === id)}><Icon className="h-4 w-4" /></button>
      ))}
      <span className="mx-1 h-6 w-px bg-border" />
      {DRAW_COLORS.map((c) => (
        <button key={c} title={c === 'auto' ? 'Board text colour' : c} onClick={() => onColor(c)}
          className="h-5 w-5 rounded-full border-2"
          style={{
            background: c === 'auto' ? 'linear-gradient(135deg, hsl(var(--foreground)) 50%, hsl(var(--muted)) 50%)' : c,
            borderColor: color === c ? 'hsl(var(--primary))' : 'hsl(var(--border))',
            boxShadow: color === c ? '0 0 0 2px hsl(var(--primary) / 0.35)' : undefined,
          }} />
      ))}
      <label title="Any colour" className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border border-border"
        style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#ef4444'} onChange={(e) => onColor(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <span className="mx-1 h-6 w-px bg-border" />
      {DRAW_WIDTHS.map(([label, w]) => (
        <button key={label} title={label} onClick={() => onWidth(w)} className={btn(width === w)}>
          <span className={`rounded-full ${width === w ? 'bg-primary-foreground' : 'bg-foreground'}`} style={{ width: 6 + w, height: Math.max(2, w) }} />
        </button>
      ))}
      <span className="mx-1 h-6 w-px bg-border" />
      <button title="Undo the last drawing (Ctrl/⌘ Z)" onClick={onUndo} disabled={!canUndo} className={`${btn(false)} disabled:opacity-30`}><Undo2 className="h-4 w-4" /></button>
      <button title="Finish drawing (Esc)" onClick={onDone} className="ml-1 flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground">
        <Check className="h-4 w-4" /> Done
      </button>
    </div>
  );
}
