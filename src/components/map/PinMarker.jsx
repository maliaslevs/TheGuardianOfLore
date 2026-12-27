import { crystalColour } from '@/components/map/PlacePin';
import CrystalGlyph from '@/components/map/CrystalGlyph';
import React, { useEffect, useRef, useState } from 'react';
import { pinLook } from '@/lib/pinStyles';
import { ensureFont } from '@/lib/fonts';
import LandformGlyph from '@/components/map/LandformGlyph';
import { landformById } from '@/lib/landforms';

// A lore pin you can click to open, or drag to a new spot.
export default function PinMarker({ pin, width: W, height: H, zoom, onClick, onMove, themeId = 'atlas' }) {
  const [drag, setDrag] = useState(null);
  const start = useRef(null);
  useEffect(() => { ensureFont(pinLook(pin, themeId).font); }, [pin.font, themeId]); // eslint-disable-line

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    start.current = { x: e.clientX, y: e.clientY, moved: false };
    const move = (ev) => {
      const dx = (ev.clientX - start.current.x) / zoom;
      const dy = (ev.clientY - start.current.y) / zoom;
      if (Math.abs(dx) + Math.abs(dy) > 3) start.current.moved = true;
      if (start.current.moved && onMove) setDrag({ x: Math.min(W, Math.max(0, pin.x + dx)), y: Math.min(H, Math.max(0, pin.y + dy)) });
    };
    const up = (ev) => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      if (start.current.moved && onMove) {
        const x = Math.min(W, Math.max(0, pin.x + (ev.clientX - start.current.x) / zoom));
        const y = Math.min(H, Math.max(0, pin.y + (ev.clientY - start.current.y) / zoom));
        onMove(pin, x, y);
      } else if (!start.current.moved && onClick) onClick(pin);
      setDrag(null);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const pos = drag || pin;
  const look = pinLook(pin, themeId);
  const landform = pin.landform ? landformById(pin.landform) : null;
  if (landform) {
    // A landform: a picture of the feature in the map's style, named underneath once renamed.
    const g = Math.round(30 * look.size);
    const named = pin.label && pin.label !== landform.name;
    return (
      <div className="absolute left-0 top-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
        <div className="relative" style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, transformOrigin: 'center', cursor: drag ? 'grabbing' : 'pointer' }}>
          <div onMouseDown={onMouseDown} title={`${pin.label || landform.name}${onMove ? ' · click to edit, drag to move' : ''}`}
            className="transition-transform hover:scale-110" style={{ width: g, height: g }}>
            <LandformGlyph type={pin.landform} state={pin._state} themeId={themeId} size={g} />
          </div>
          {named && (
            <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-px"
              style={{ top: g + 1, fontFamily: look.font, fontSize: 11 * Math.sqrt(look.size),
                color: themeId === 'ancient' ? '#3a2612' : themeId === 'political' ? '#2d2a26' : '#fff',
                textShadow: themeId === 'ancient' || themeId === 'political' ? '0 0 3px rgba(255,250,235,0.9)' : '0 1px 2px rgba(0,0,0,0.85)' }}>
              {pin.label}
            </span>
          )}
        </div>
      </div>
    );
  }
  if (pin.portal_to) {
    // A portal: a swirling gate, its name beside it.
    const d = Math.round(28 * look.size);
    return (
      <div className="absolute left-0 top-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
        <div className="relative" style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, transformOrigin: 'center', cursor: drag ? 'grabbing' : 'pointer' }}>
          <div onMouseDown={onMouseDown} title={`${pin.label || 'Portal'} · portal to a pocket universe${onMove ? ' · click to edit, drag to move' : ' · click to go through'}`}
            className="transition-transform hover:scale-125" style={{ width: d, height: d }}>
            <svg width={d} height={d} viewBox="0 0 32 32" style={{ overflow: 'visible', filter: 'drop-shadow(0 0 4px rgba(168,85,247,0.9))' }}>
              <defs>
                <radialGradient id={`pg${pin.id}`}><stop offset="0" stopColor="#f0abfc" /><stop offset="0.55" stopColor="#8b5cf6" /><stop offset="1" stopColor="#1e1b4b" /></radialGradient>
              </defs>
              <circle cx="16" cy="16" r="14" fill={`url(#pg${pin.id})`} stroke="#fff" strokeWidth="1.6" />
              <path d="M16 16 m0 -2 a2 2 0 1 1 -2 2 a4 4 0 0 1 4 -4 a6 6 0 0 1 6 6 a8 8 0 0 1 -8 8 a10 10 0 0 1 -9 -6" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
            </svg>
          </div>
          {pin.label && (
            <span className="pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded px-2 py-0.5 shadow-md"
              style={{ left: d + 6, background: 'rgba(30,27,75,0.9)', color: '#f5f3ff', fontFamily: look.font, fontSize: 12 * look.size }}>
              {pin.label}
            </span>
          )}
        </div>
      </div>
    );
  }
  if (pin.symbol === 'crystal') { // a teleportation crystal (used on the 3D map)
    const d = Math.round(28 * look.size), color = crystalColour(pin);
    return (
      <div className="absolute left-0 top-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
        <div className="relative" style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, transformOrigin: 'center', cursor: drag ? 'grabbing' : 'pointer' }}>
          <div onMouseDown={onMouseDown} title={`${pin.label || 'Crystal'} · teleportation crystal${onMove ? ' · click to edit, drag to move' : ''}`} className="transition-transform hover:scale-125" style={{ width: d, height: d }}><CrystalGlyph size={d} color={color} /></div>
          {pin.label && <span className="pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded px-2 py-0.5 shadow-md" style={{ left: d + 4, background: look.labelBg, color: look.labelText, fontFamily: look.font, fontSize: 12 * look.size }}>{pin.label}</span>}
        </div>
      </div>
    );
  }
  const { Symbol } = look;
  const d = Math.round((Symbol ? 24 : 20) * look.size);
  return (
    <div className="absolute left-0 top-0" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
      <div className="relative" style={{ transform: `translate(-50%, -50%) scale(${1 / zoom})`, transformOrigin: 'center', cursor: drag ? 'grabbing' : 'pointer' }}>
        <div onMouseDown={onMouseDown} title={onMove ? 'Click to edit, drag to move' : pin.label || 'Open'}
          className={`flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-125 ${look.ring ? 'border-2 border-white' : ''}`}
          style={{ background: look.color, width: d, height: d }}>
          {Symbol && <Symbol style={{ width: d * 0.55, height: d * 0.55, color: look.labelText }} />}
        </div>
        {pin.label && (
          <span className="pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded px-2 py-0.5 shadow-md"
            style={{ left: d + 6, background: look.labelBg, color: look.labelText, fontFamily: look.font, fontSize: 12 * look.size }}>
            {pin.label}
          </span>
        )}
      </div>
    </div>
  );
}