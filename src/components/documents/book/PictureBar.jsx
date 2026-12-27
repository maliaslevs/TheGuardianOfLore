import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Quill } from '@/lib/book/quillFormats';
import { outlineOf, picKey } from '@/lib/book/pictures';

const WRAPS = [['', 'In the line'], ['left', 'Left, text around'], ['right', 'Right, text around'], ['center', 'Centred alone']];

// The little bar over a clicked picture in the writer: its size, and how text
// goes around it (along its outline, pixel by pixel, or around its box).
export default function PictureBar({ img, quill, wrapRef, onChanged, onClose, version }) {
  const [pos, setPos] = useState(null);
  const [clear, setClear] = useState(null); // does it have a see-through background?
  const src = img.getAttribute('src') || '';
  const wrap = img.getAttribute('data-wrap') || '';
  const side = wrap === 'left' || wrap === 'right';
  const width = parseInt(img.getAttribute('width') || '', 10);
  const gap = Number(img.getAttribute('data-gap') ?? 8);
  const box = img.getAttribute('data-shape') === 'box';

  useEffect(() => {
    const place = () => {
      if (!wrapRef.current || !img.isConnected) { onClose(); return; }
      const a = img.getBoundingClientRect(), b = wrapRef.current.getBoundingClientRect();
      setPos({ left: a.left - b.left, top: a.top - b.top, w: a.width, h: a.height, room: b.width });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(img);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [img, wrapRef, version, onClose]);
  useEffect(() => {
    let live = true;
    setClear(null);
    outlineOf(src).then((o) => { if (live) setClear(o ? o.clear : 'unread'); });
    return () => { live = false; };
  }, [src]);

  const set = (patch) => {
    const blot = Quill.find(img);
    if (!blot) return;
    quill.formatText(quill.getIndex(blot), 1, patch, 'user');
    onChanged();
  };
  const setWrap = (v) => {
    const sideways = v === 'left' || v === 'right';
    set({
      'data-wrap': v || null,
      'data-pic': sideways ? picKey(src) : null,
      ...(sideways && !width ? { width: '45%' } : {}),
    });
  };
  if (!pos) return null;
  const btn = (on) => ({ background: on ? 'hsl(var(--primary))' : 'transparent', color: on ? 'hsl(var(--primary-foreground))' : 'inherit', borderColor: 'hsl(var(--border))' });
  const barW = Math.min(420, pos.room);
  return (
    <>
      <div className="pointer-events-none absolute z-10 outline outline-2 outline-offset-2" style={{ left: pos.left, top: pos.top, width: pos.w, height: pos.h, outlineColor: 'hsl(var(--primary))' }} />
      <div role="dialog" aria-label="Picture" className="absolute z-20 space-y-2 rounded-lg border p-2.5 text-xs shadow-xl"
        style={{ width: barW, left: Math.max(0, Math.min(pos.left, pos.room - barW)), top: pos.top + pos.h + 8, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center gap-1">
          {WRAPS.map(([v, label]) => <button key={v} type="button" onClick={() => setWrap(v)} aria-pressed={wrap === v} className="flex-1 rounded border px-1.5 py-1 leading-tight" style={btn(wrap === v)}>{label}</button>)}
          <button type="button" onClick={onClose} aria-label="Close picture options" className="ml-1 rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button>
        </div>
        <label className="flex items-center gap-2"><span className="w-24">Width</span>
          <input type="range" min="5" max="100" value={width || 100} onChange={(e) => set({ width: `${e.target.value}%` })} className="flex-1" />
          <span className="w-16 text-right tabular-nums">{width ? `${width}%` : 'own size'}</span>
        </label>
        {side && (
          <>
            <label className="flex items-center gap-2"><span className="w-24">Space around</span>
              <input type="range" min="0" max="36" value={gap} onChange={(e) => set({ 'data-gap': e.target.value })} className="flex-1" />
              <span className="w-16 text-right tabular-nums">{gap} pt</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!box && clear === true} disabled={clear !== true} onChange={(e) => set({ 'data-shape': e.target.checked ? null : 'box' })} />
              Text follows the picture’s outline
            </label>
            {clear === false && <p className="opacity-70">This picture has no see-through background, so text goes around its box. Use a PNG with a transparent background to have text follow its shape.</p>}
            {clear === 'unread' && <p className="opacity-70">This picture’s outline couldn’t be read, so text goes around its box. Uploading it to your Images library usually fixes this.</p>}
          </>
        )}
      </div>
    </>
  );
}
