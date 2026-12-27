import React, { useMemo } from 'react';

// Ready-made houses on the flat map: small house shapes that stay the same size on screen. Where
// several would lie on top of each other only one is drawn; up close, more of them appear.
export default function HouseDots({ pins, zoom = 1 }) {
  const shown = useMemo(() => { const taken = new Set(), step = 11 / zoom; return pins.filter((p) => { const k = `${Math.round(p.x / step)},${Math.round(p.y / step)}`; if (taken.has(k)) return false; taken.add(k); return true; }); }, [pins, zoom]);
  return shown.map((p) => (
    <svg key={p.id} className="pointer-events-none absolute left-0 top-0" width="10" height="10" viewBox="0 0 10 10" style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${1 / zoom}) translate(-5px, -5px)`, transformOrigin: '0 0' }} aria-hidden="true">
      <path d="M1 5L5 1.2 9 5V9H1Z" fill="#7a4a33" stroke="#fff6e2" strokeWidth="0.9" strokeLinejoin="round" /></svg>));
}
