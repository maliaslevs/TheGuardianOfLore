import { useState, useEffect, useRef } from 'react';

// Pan (drag empty space) and zoom (scroll wheel, centred on cursor) for the board canvas.
export default function useBoardViewport(containerRef, initial) {
  const [view, setView] = useState(initial || { x: 40, y: 40, zoom: 1 });
  const panRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      setView((v) => {
        const zoom = Math.min(2.5, Math.max(0.2, v.zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
        const k = zoom / v.zoom;
        return { zoom, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [containerRef]);

  const startPan = (e) => {
    panRef.current = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const movePan = (e) => {
    const p = panRef.current;
    if (p) setView((v) => ({ ...v, x: p.ox + e.clientX - p.sx, y: p.oy + e.clientY - p.sy }));
  };
  const endPan = () => { panRef.current = null; };

  const toWorld = (clientX, clientY) => {
    const rect = containerRef.current.getBoundingClientRect();
    return { x: (clientX - rect.left - view.x) / view.zoom, y: (clientY - rect.top - view.y) / view.zoom };
  };

  const zoomBy = (f) => setView((v) => ({ ...v, zoom: Math.min(2.5, Math.max(0.2, v.zoom * f)) }));
  const reset = () => setView({ x: 40, y: 40, zoom: 1 });

  return { view, setView, startPan, movePan, endPan, toWorld, zoomBy, reset };
}