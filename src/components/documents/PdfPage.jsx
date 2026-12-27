import React, { useEffect, useRef, useState } from 'react';
import { newId } from '@/lib/pdfDocs';

const clamp = (v) => Math.min(1, Math.max(0, v));
const TEXT_FONT = 'Helvetica, Arial, sans-serif'; // matches the font used when downloading

// One page of a PDF: the page itself (drawn when it scrolls near the view)
// with its highlights, drawings and text notes on top, and the drawing tools.
export default function PdfPage({ pdf, index, size, width, notes, tool, color, penWidth, textSize, selectedId, editingId, api }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [visible, setVisible] = useState(index < 2);
  const [draft, setDraft] = useState(null);
  const erasing = useRef(false);
  const W = width, H = Math.round((width * size.h) / size.w);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { rootMargin: '800px 0px' });
    io.observe(wrapRef.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !pdf) return undefined;
    let task = null;
    const t = setTimeout(async () => {
      try {
        const page = await pdf.getPage(index + 1);
        const base = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (W * dpr) / base.width });
        const c = canvasRef.current;
        if (!c) return;
        c.width = Math.round(viewport.width);
        c.height = Math.round(viewport.height);
        task = page.render({ canvasContext: c.getContext('2d'), viewport });
        await task.promise;
      } catch { /* cancelled or unreadable page */ }
    }, 80);
    return () => { clearTimeout(t); task?.cancel(); };
  }, [pdf, index, W, visible]);

  const local = (e) => {
    const r = wrapRef.current.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const eraseAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-ann-id]');
    if (el && wrapRef.current.contains(el)) api.remove(el.dataset.annId);
  };

  const down = (e) => {
    if (e.button !== 0 || e.target.closest('textarea')) return;
    const p = local(e);
    if (tool === 'highlight') { e.currentTarget.setPointerCapture(e.pointerId); setDraft({ type: 'highlight', sx: p[0], sy: p[1], x: p[0], y: p[1], w: 0, h: 0 }); }
    else if (tool === 'pen') { e.currentTarget.setPointerCapture(e.pointerId); setDraft({ type: 'ink', points: [p] }); }
    else if (tool === 'text') {
      e.preventDefault();
      const n = { id: newId(), page: index, type: 'text', x: p[0], y: Math.max(0, p[1] - textSize * (W / H) * 0.6), text: '', color, size: textSize };
      api.add(n);
      api.edit(n.id);
    } else if (tool === 'erase') { erasing.current = true; eraseAt(e); }
    else if (tool === 'select') { api.select(null); api.edit(null); }
  };
  const move = (e) => {
    if (tool === 'erase' && erasing.current) { eraseAt(e); return; }
    if (!draft) return;
    const p = local(e);
    if (draft.type === 'highlight') {
      setDraft((d) => ({ ...d, x: Math.min(d.sx, p[0]), y: Math.min(d.sy, p[1]), w: Math.abs(p[0] - d.sx), h: Math.abs(p[1] - d.sy) }));
    } else {
      setDraft((d) => {
        const last = d.points[d.points.length - 1];
        return Math.hypot(last[0] - p[0], last[1] - p[1]) < 0.0015 ? d : { ...d, points: [...d.points, p] };
      });
    }
  };
  const up = () => {
    erasing.current = false;
    if (!draft) return;
    const r4 = (v) => Math.round(v * 10000) / 10000;
    if (draft.type === 'highlight' && draft.w > 0.005 && draft.h > 0.003) {
      api.add({ id: newId(), page: index, type: 'highlight', x: r4(draft.x), y: r4(draft.y), w: r4(draft.w), h: r4(draft.h), color });
    }
    if (draft.type === 'ink' && draft.points.length > 1) {
      api.add({ id: newId(), page: index, type: 'ink', points: draft.points.map(([x, y]) => [r4(x), r4(y)]), color, width: penWidth });
    }
    setDraft(null);
  };

  // Pressing a note: select (and drag) it, or erase it.
  const pressNote = (n) => (e) => {
    if (e.target.closest('textarea')) { e.stopPropagation(); return; }
    if (tool === 'erase') { e.stopPropagation(); api.remove(n.id); return; }
    if (tool === 'text' && n.type === 'text') { e.stopPropagation(); e.preventDefault(); api.snapshot(); api.edit(n.id); return; }
    if (tool !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    api.select(n.id);
    const r = wrapRef.current.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    let moved = false;
    const mv = (ev) => {
      const dx = (ev.clientX - sx) / r.width, dy = (ev.clientY - sy) / r.height;
      if (!moved) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return; moved = true; api.snapshot(); }
      if (n.type === 'ink') api.patch(n.id, { points: n.points.map(([x, y]) => [clamp(x + dx), clamp(y + dy)]) });
      else api.patch(n.id, { x: clamp(n.x + dx), y: clamp(n.y + dy) });
    };
    const done = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', done); };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', done);
  };

  const live = tool === 'select' || tool === 'erase';
  const cursor = { highlight: 'crosshair', pen: 'crosshair', text: 'text', erase: 'cell', select: 'default' }[tool];
  const ring = (n) => (n.id === selectedId ? { outline: '2px dashed #7c3aed', outlineOffset: 2 } : {});

  return (
    <div ref={wrapRef} data-page={index} className="relative mx-auto bg-white shadow-lg" style={{ width: W, height: H }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 select-none" style={{ cursor, touchAction: 'none', WebkitUserSelect: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg width={W} height={H} className="absolute inset-0 overflow-visible" style={{ pointerEvents: 'none' }}>
          {notes.filter((n) => n.type === 'highlight').map((n) => (
            <rect key={n.id} data-ann-id={n.id} x={n.x * W} y={n.y * H} width={n.w * W} height={n.h * H} fill={n.color} fillOpacity={0.35}
              style={{ mixBlendMode: 'multiply', pointerEvents: live ? 'all' : 'none', cursor: tool === 'select' ? 'move' : undefined, ...ring(n) }}
              stroke={n.id === selectedId ? '#7c3aed' : 'none'} strokeDasharray="4 3" onPointerDown={pressNote(n)} />
          ))}
          {notes.filter((n) => n.type === 'ink').map((n) => {
            const pts = n.points.map(([x, y]) => `${x * W},${y * H}`).join(' ');
            return (
              <g key={n.id} data-ann-id={n.id} onPointerDown={pressNote(n)} style={{ pointerEvents: live ? 'all' : 'none', cursor: tool === 'select' ? 'move' : undefined }}>
                <polyline points={pts} fill="none" stroke="transparent" strokeWidth={Math.max(12, n.width * W * 3)} strokeLinecap="round" strokeLinejoin="round" />
                <polyline points={pts} fill="none" stroke={n.color} strokeWidth={Math.max(1, n.width * W)} strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray={n.id === selectedId ? '6 4' : undefined} />
              </g>
            );
          })}
          {draft?.type === 'highlight' && <rect x={draft.x * W} y={draft.y * H} width={draft.w * W} height={draft.h * H} fill={color} fillOpacity={0.35} style={{ mixBlendMode: 'multiply' }} />}
          {draft?.type === 'ink' && (
            <polyline points={draft.points.map(([x, y]) => `${x * W},${y * H}`).join(' ')} fill="none" stroke={color}
              strokeWidth={Math.max(1, penWidth * W)} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
        {notes.filter((n) => n.type === 'text').map((n) => {
          const fontSize = Math.max(6, n.size * W);
          const lines = (n.text || '').split('\n');
          const editing = n.id === editingId;
          return (
            <div key={n.id} data-ann-id={n.id} onPointerDown={pressNote(n)}
              onDoubleClick={(e) => { if (tool !== 'select' && tool !== 'text') return; e.stopPropagation(); api.snapshot(); api.edit(n.id); }}
              className="absolute"
              style={{ left: n.x * W, top: n.y * H, fontSize, lineHeight: 1.25, fontFamily: TEXT_FONT, color: n.color, whiteSpace: 'pre',
                pointerEvents: live || editing || tool === 'text' ? 'auto' : 'none', cursor: tool === 'select' ? 'move' : undefined, ...ring(n) }}>
              {editing ? (
                <textarea autoFocus value={n.text} placeholder="Type…" rows={Math.max(1, lines.length)}
                  onChange={(e) => api.patch(n.id, { text: e.target.value })}
                  onBlur={() => { api.edit(null); if (!n.text.trim()) api.remove(n.id, { silent: true }); }}
                  onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); e.stopPropagation(); }}
                  className="block resize-none overflow-hidden border border-dashed border-violet-500 bg-white/70 p-0 outline-none"
                  style={{ width: `${Math.max(6, ...lines.map((l) => l.length)) * 0.62 + 1}em`, font: 'inherit', color: n.color }} />
              ) : (n.text || ' ')}
            </div>
          );
        })}
      </div>
    </div>
  );
}
