import React from 'react';

const BORDER = { raise: 'rgba(255,200,100,0.8)', ranges: 'rgba(200,140,230,0.85)', mountain: 'rgba(235,150,90,0.85)', paint: 'rgba(200,200,200,0.8)' };
const FILL = { raise: 'rgba(255,200,100,0.08)', mountain: 'rgba(235,150,90,0.10)', paint: 'rgba(200,200,200,0.08)' };

// The Cliff brush has no width: a small mark, the same size on the screen however far you are zoomed in.
export const cliffCursor = (zoom) => 12 / zoom;

// Brush ring. Its position is set directly on the element (via posRef / elRef)
// so moving the mouse doesn't re-render the whole map editor.
export default function BrushCursor({ tool, size, posRef, elRef }) {
  return (
    <div
      ref={(el) => {
        elRef.current = el;
        const p = posRef.current;
        if (el && p) { el.style.left = `${p.x - size / 2}px`; el.style.top = `${p.y - size / 2}px`; }
      }}
      className={`pointer-events-none absolute rounded-full ${tool === 'cliff' ? '' : 'border-2'}`}
      style={{
        width: size, height: size, ...(tool === 'cliff' ? { border: `${size / 6}px solid` } : {}),
        borderColor: BORDER[tool] || 'rgba(100,180,255,0.8)',
        background: FILL[tool] || 'rgba(100,180,255,0.08)',
        boxShadow: '0 0 4px rgba(0,0,0,0.4)',
      }}
    />
  );
}