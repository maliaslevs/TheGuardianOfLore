import React, { forwardRef } from 'react';
import { pinLook } from '@/lib/pinStyles';
import { KIND_INFO } from '@/lib/mapKinds';
import CrystalGlyph from '@/components/map/CrystalGlyph';

export const CRYSTAL = '#8b5cf6';
export const isCrystal = (pin) => pin?.symbol === 'crystal';
const dim = (c) => [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0) < 230; // too dark to glow
export const crystalColour = (pin) => (/^#[0-9a-f]{6}$/i.test(pin?.color || '') && !dim(pin.color) ? pin.color : CRYSTAL);
const HUES = { kingdom: '#a83240', city: '#8a5a1c', town: '#a06a2c', hamlet: '#6f7f3a', floorplan: '#3d5a80' };

// A place on the 3D map: its name over a pin (or a teleportation crystal) whose tip is on the spot.
// The map moves the outer span about, and tells it by data-close that the place itself is big
// enough to see (the pin goes), and by data-quiet that its name would lie over another.
//   kind: what stands there (see placeKind), if anything · chosen: it is selected · still: it can't be clicked just now
const PlacePin = forwardRef(function PlacePin({ pin, kind, name, chosen, still, small, title, onClick, onPointerDown, onWheel }, ref) {
  const look = pinLook(pin), crystal = isCrystal(pin), Icon = look.Symbol || KIND_INFO[kind]?.icon, hue = /^#/.test(pin.color || '') ? pin.color : HUES[kind] || '#5b4a35', d = Math.round((small ? 20 : 28) * Math.max(0.75, Math.min(1.6, look.size)));
  return (
    <span ref={ref} className="group absolute left-0 top-0 hover:!z-50 focus-within:!z-50" style={{ visibility: 'hidden' }}>
      <button onClick={onClick} onPointerDown={onPointerDown} onWheel={onWheel} title={title} aria-label={title || name} className={`absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center ${still ? 'pointer-events-none' : 'pointer-events-auto'}`}>
        <span data-name className="whitespace-nowrap font-semibold group-data-[quiet=1]:opacity-0 group-hover:!opacity-100 group-focus-within:!opacity-100" style={{ fontSize: small ? 12 : 13, fontFamily: pin.font || 'Georgia, serif', color: '#231d14', textShadow: '0 0 3px #fff8e8, 0 0 3px #fff8e8, 0 0 6px #fff8e8' }}>{name}</span>
        <span className="flex flex-col items-center transition-transform group-hover:scale-110 group-data-[close=1]:hidden" style={{ transformOrigin: '50% 100%' }}>
          {crystal ? <CrystalGlyph size={Math.round(d * 1.15)} color={crystalColour(pin)} /> : (
            <svg width={d} height={d * 1.32} viewBox="0 0 28 37" style={{ overflow: 'visible', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.55))' }} aria-hidden="true">
              <path d="M14 36.5C11 29 1.5 23.5 1.5 14a12.5 12.5 0 0 1 25 0C26.5 23.5 17 29 14 36.5z" fill={hue} stroke={chosen ? '#ffd166' : '#fffaf0'} strokeWidth={chosen ? 3 : 1.8} />
              {Icon ? <foreignObject x="6.5" y="6.5" width="15" height="15"><Icon style={{ width: 15, height: 15, color: '#fffaf0', display: 'block' }} /></foreignObject> : <circle cx="14" cy="14" r="4.5" fill="#fffaf0" />}
            </svg>)}
        </span>
      </button>
    </span>
  );
});
export default PlacePin;
