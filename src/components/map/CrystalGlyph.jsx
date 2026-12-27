import React from 'react';

// A teleportation crystal as an icon (it takes the colour of the text around it).
export function CrystalIcon({ className, style }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className={className} style={style} aria-hidden="true"><path d="M12 2 6.5 8v8L12 22l5.5-6V8z" /><path d="M6.5 8 12 11l5.5-3M12 11v11" /></svg>;
}

// …and as a glowing marker on the flat and 3D maps.
export default function CrystalGlyph({ size = 30, color = '#8b5cf6' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ overflow: 'visible', filter: `drop-shadow(0 0 5px ${color}) drop-shadow(0 1px 1px rgba(0,0,0,.55))` }} aria-hidden="true">
      <path d="M16 1 8 10v11l8 10 8-10V10z" fill={color} />
      <path d="M16 1 8 10l8 4z" fill="#fff" opacity="0.62" /><path d="M16 1l8 9-8 4z" fill="#fff" opacity="0.3" />
      <path d="M8 10l8 4v17L8 21z" fill="#fff" opacity="0.22" /><path d="M24 10l-8 4v17l8-10z" fill="#000" opacity="0.2" />
      <path d="M16 1 8 10v11l8 10 8-10V10z" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" opacity="0.9" />
    </svg>
  );
}
