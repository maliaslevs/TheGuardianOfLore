import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { layoutBook, layoutKey, pageGeometry, textX } from '@/lib/book/layout';
import { designPictures, paintPage, pictureOnPage } from '@/lib/book/paint';
import { bookOf, isRight, spreadsOf } from '@/lib/book/settings';

// What is at a place on a page (for its colour), the smallest thing first.
function elementAt(layout, book, index, x, y) {
  const { geo, pages } = layout, px = x - textX(geo, index), py = y - geo.top;
  const hit = (pages[index]?.items || []).filter((it) => it.role && it.role !== 'paper' && it.w && px >= it.x - 3 && px <= it.x + it.w + 3 && py >= it.y - 3 && py <= it.y + (it.h || it.base * 1.25) + 3).sort((a, b) => a.w - b.w)[0];
  if (hit) return hit.role;
  const edge = Math.min(x, y, geo.W - x, geo.H - y);
  if (book.border && Math.abs(edge - book.border_inset * 96) < 14) return 'border';
  if (py < 0 && (book.head_left || book.head_right)) return 'head';
  if (py > geo.textH && book.num_pos) return 'num';
  return 'paper';
}

// One page, drawn when it comes into view. Decorations on it can be dragged
// and resized.
function Page({ layout, ps, title, index, pics, scale, selected, onSelect, onPicture, onPage, onElement }) {
  const { W, H } = layout.geo;
  const box = useRef(null);
  const canvas = useRef(null);
  const [near, setNear] = useState(false);
  const book = bookOf(ps);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '800px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const k = scale * Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    const ctx = c.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    paintPage(ctx, { layout, ps, title, index, pics });
  }, [near, layout, ps, title, index, pics, scale, W, H]);

  const drag = (e, p, resize) => {
    e.preventDefault(); e.stopPropagation();
    onSelect(p.id);
    const from = { x: e.clientX, y: e.clientY };
    const w = W * scale, h = H * scale;
    const move = (ev) => {
      const dx = (ev.clientX - from.x) / w, dy = (ev.clientY - from.y) / h;
      onPicture(p.id, resize ? { w: Math.max(0.03, Math.min(1.6, p.w + dx)) } : { x: p.x + dx, y: p.y + dy });
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  return (
    <div ref={box} data-page={index} className="relative shrink-0 overflow-hidden bg-white" style={{ width: W * scale, height: H * scale }}
      onPointerDown={() => { onPage(index); onSelect(null); }}
      onDoubleClick={(e) => { const b = box.current.getBoundingClientRect(); onElement(elementAt(layout, book, index, (e.clientX - b.left) / scale, (e.clientY - b.top) / scale)); }}>
      {near && <canvas ref={canvas} role="img" aria-label={`Page ${index + 1}`} className="h-full w-full" />}
      {(book.pictures || []).filter((p) => pictureOnPage(p, index)).map((p) => {
        const pic = pics.get(p.url);
        if (!pic) return null;
        const w = p.w * W * scale, on = selected === p.id;
        return (
          <div key={p.id} onPointerDown={(e) => { onPage(index); drag(e, p, false); }} title="Drag to move"
            className="absolute cursor-move touch-none" style={{ left: p.x * W * scale, top: p.y * H * scale, width: w, height: (w * pic.h) / pic.w, transform: `rotate(${p.rot || 0}deg)`, outline: on ? '2px solid hsl(var(--primary))' : 'none' }}>
            {on && <span onPointerDown={(e) => drag(e, p, true)} title="Drag to resize" className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize touch-none rounded-full border-2 border-white" style={{ background: 'hsl(var(--primary))' }} />}
          </div>
        );
      })}
    </div>
  );
}

// The finished pages of a written document, singly or as an open book.
export default function BookPages({ body, ps, title, zoom, selected, onSelect, onPicture, onPage, onLayout, onElement }) {
  const [layout, setLayout] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [pics, setPics] = useState(() => new Map());
  const book = bookOf(ps);
  const key = layoutKey(ps);
  const latest = useRef(ps);
  latest.current = ps;
  const run = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    const mine = ++run.current;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const l = await layoutBook({ body, ps: latest.current });
        if (run.current !== mine) return;
        setLayout(l); setError(''); onLayout(l);
      } catch (err) { console.error(err); if (run.current === mine) setError(err.message || 'Something went wrong'); }
      if (run.current === mine) setBusy(false);
    }, first.current ? 0 : 300);
    first.current = false;
    return () => { clearTimeout(t); run.current++; };
  }, [body, key, onLayout]);

  const urls = [book.bg_url, ...book.pictures.map((p) => p.url)].join('\n');
  useEffect(() => {
    let live = true;
    designPictures(latest.current).then((m) => { if (live) setPics(m); });
    return () => { live = false; };
  }, [urls]);

  const rows = useMemo(() => {
    const n = layout?.pages.length || 0;
    if (!n) return [];
    return book.spread ? spreadsOf(n) : [...Array(n).keys()].map((i) => [i]);
  }, [layout, book.spread]);

  if (error) return <p className="py-20 text-center text-sm">The pages couldn’t be laid out: {error}</p>;
  if (!layout) return <p className="flex items-center justify-center gap-2 py-20 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Laying out the pages…</p>;
  const geo = pageGeometry(ps);
  const w = layout.geo.W * zoom, h = layout.geo.H * zoom;
  return (
    <div className="mx-auto w-max space-y-8" style={{ opacity: busy && geo.W !== layout.geo.W ? 0.5 : 1 }}>
      {layout.missing > 0 && <p className="text-center text-xs">{layout.missing} picture{layout.missing > 1 ? 's' : ''} couldn’t be loaded and won’t be printed.</p>}
      {rows.map((row, r) => (
        <div key={r}>
          <div className="relative flex w-max shadow-[0_10px_30px_rgb(0_0_0/0.3)]" style={row[0] === null ? { marginLeft: w } : undefined}>
            {row.map((i, slot) => (i === null ? null : (
              <Page key={`${i}-${slot}`} index={i} layout={layout} ps={ps} title={title} pics={pics} scale={zoom} selected={selected} onSelect={onSelect} onPicture={onPicture} onPage={onPage} onElement={onElement} />
            )))}
            {book.spread && row[0] !== null && row[1] !== null && (
              <div className="pointer-events-none absolute top-0" style={{ left: w - 18 * zoom, width: 36 * zoom, height: h, background: 'linear-gradient(90deg, transparent, rgb(0 0 0 / 0.16) 48%, rgb(0 0 0 / 0.22) 50%, rgb(0 0 0 / 0.16) 52%, transparent)' }} />
            )}
          </div>
          <div className="mt-1.5 flex text-center text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {book.spread && row[0] === null && <span style={{ width: w }} />}
            {row.map((i) => (i === null ? null : <span key={i} style={{ width: w }}>Page {i + 1} · {isRight(i) ? 'right' : 'left'}{layout.pages[i].blank ? ' · empty' : ''}</span>))}
          </div>
        </div>
      ))}
    </div>
  );
}
