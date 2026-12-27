import React, { useRef, useState } from 'react';
import { Undo2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlyphSvg from './GlyphSvg';

// Freehand drawing pad on a 100×100 grid with guide lines.
export default function GlyphDrawPad({ strokes, onChange }) {
  const svgRef = useRef(null);
  const [width, setWidth] = useState(6);
  const [live, setLive] = useState(null);
  const liveRef = useRef(null);

  const pos = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, Math.round(((e.clientY - r.top) / r.height) * 1000) / 10];
  };

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    liveRef.current = { w: width, p: pos(e) };
    setLive({ ...liveRef.current });
  };
  const move = (e) => {
    const s = liveRef.current;
    if (!s) return;
    const [x, y] = pos(e);
    const n = s.p.length;
    if (Math.hypot(x - s.p[n - 2], y - s.p[n - 1]) < 1.5) return;
    s.p = [...s.p, x, y];
    setLive({ ...s });
  };
  const up = () => {
    if (liveRef.current) onChange([...strokes, liveRef.current]);
    liveRef.current = null;
    setLive(null);
  };

  const guide = 'hsl(var(--muted-foreground) / 0.25)';
  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[280px] rounded-lg border"
        style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted) / 0.4)', color: 'hsl(var(--foreground))' }}>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100">
          <line x1="0" y1="50" x2="100" y2="50" stroke={guide} strokeDasharray="2 2" strokeWidth="0.5" />
          <line x1="50" y1="0" x2="50" y2="100" stroke={guide} strokeDasharray="2 2" strokeWidth="0.5" />
          <line x1="0" y1="80" x2="100" y2="80" stroke={guide} strokeWidth="0.5" />
          <line x1="0" y1="20" x2="100" y2="20" stroke={guide} strokeWidth="0.5" />
        </svg>
        <div className="absolute inset-0"><GlyphSvg strokes={live ? [...strokes, live] : strokes} size="100%" /></div>
        <svg ref={svgRef} className="absolute inset-0 h-full w-full cursor-crosshair" style={{ touchAction: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Pen</span>
        <input type="range" min="2" max="14" value={width} onChange={(e) => setWidth(Number(e.target.value))} className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => onChange(strokes.slice(0, -1))} disabled={!strokes.length} title="Undo stroke"><Undo2 className="h-3.5 w-3.5" /></Button>
        <Button variant="outline" size="sm" onClick={() => onChange([])} disabled={!strokes.length} title="Clear"><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
    </div>
  );
}