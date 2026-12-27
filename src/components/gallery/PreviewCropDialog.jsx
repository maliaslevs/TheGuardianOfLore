import React, { useEffect, useRef, useState } from 'react';
import { Move } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cropStyle } from '@/lib/cardPicture';

const muted = { color: 'hsl(var(--muted-foreground))' };
const FRAME = 260; // the square frame, in pixels

// Choosing a card's preview: which of its pictures, and which part of it
// shows (drag to move it in the frame, the slider to zoom in).
// onSave(url, { url, x, y, zoom }).
export default function PreviewCropDialog({ open, pictures, cover, crop, onSave, onCancel }) {
  const [url, setUrl] = useState(cover);
  const [c, setC] = useState({ x: 50, y: 50, zoom: 1 });
  const drag = useRef(null);

  useEffect(() => {
    if (!open) return;
    const start = cover || pictures[0]?.url || '';
    setUrl(start);
    setC(crop && crop.url === start ? { x: crop.x, y: crop.y, zoom: crop.zoom } : { x: 50, y: 50, zoom: 1 });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (u) => { setUrl(u); setC(crop && crop.url === u ? { x: crop.x, y: crop.y, zoom: crop.zoom } : { x: 50, y: 50, zoom: 1 }); };
  const style = cropStyle({ ...c, url });
  // Dragging the picture moves the part in view the opposite way.
  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { sx: e.clientX, sy: e.clientY, x: c.x, y: c.y }; };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const k = 100 / (FRAME * c.zoom) * 1.6;
    setC((p) => ({ ...p, x: Math.min(100, Math.max(0, d.x - (e.clientX - d.sx) * k)), y: Math.min(100, Math.max(0, d.y - (e.clientY - d.sy) * k)) }));
  };
  const up = () => { drag.current = null; };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose the preview</DialogTitle>
          <DialogDescription>Pick the picture shown for this card on boards, in the Lore Library and elsewhere, then drag it to choose the part that shows.</DialogDescription>
        </DialogHeader>
        {pictures.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {pictures.map((p) => (
              <button key={p.url} type="button" onClick={() => pick(p.url)} className="h-14 w-14 shrink-0 overflow-hidden rounded-md border-2"
                style={{ borderColor: p.url === url ? 'hsl(var(--primary))' : 'hsl(var(--border))' }} title={p.caption || 'Use this picture'}>
                <img src={p.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-start gap-4">
          <div>
            <div className="relative cursor-grab touch-none overflow-hidden rounded-lg border active:cursor-grabbing" style={{ width: FRAME, height: FRAME, borderColor: 'hsl(var(--border))' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              {url && <img src={url} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-cover" style={style} />}
              <span className="pointer-events-none absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white"><Move className="h-3 w-3" /> drag</span>
            </div>
            <label className="mt-2 flex items-center gap-2 text-xs" style={muted}>
              Zoom
              <input type="range" min="1" max="4" step="0.05" value={c.zoom} onChange={(e) => setC((p) => ({ ...p, zoom: Number(e.target.value) }))} className="flex-1" />
              <span className="w-9 text-right tabular-nums">{c.zoom.toFixed(1)}×</span>
            </label>
          </div>
          <div className="space-y-1">
            <p className="text-[11px]" style={muted}>On boards (square)</p>
            <div className="h-20 w-20 overflow-hidden rounded-md border" style={{ borderColor: 'hsl(var(--border))' }}>
              {url && <img src={url} alt="" className="h-full w-full object-cover" style={style} />}
            </div>
            <p className="pt-1 text-[11px]" style={muted}>In the Lore Library</p>
            <div className="h-14 w-32 overflow-hidden rounded-md border" style={{ borderColor: 'hsl(var(--border))' }}>
              {url && <img src={url} alt="" className="h-full w-full object-cover" style={style} />}
            </div>
          </div>
        </div>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <button type="button" onClick={() => setC({ x: 50, y: 50, zoom: 1 })} className="text-xs underline" style={muted}>Reset framing</button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
            <Button type="button" onClick={() => onSave(url, { url, x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10, zoom: Math.round(c.zoom * 100) / 100 })} disabled={!url}>Use this preview</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
