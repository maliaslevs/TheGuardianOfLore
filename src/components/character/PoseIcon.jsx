import React, { memo } from 'react';
import { stick } from '@/lib/character/rig/stick';

// A small drawing of a pose. `id` names the drawing, which is made once; `get` gives the pose for it.
export default memo(function PoseIcon({ id, get, className = '' }) {
  const { parts, head } = stick(id, get);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {parts.map((p) => <path key={p.key} d={p.d} strokeWidth={p.w} opacity={p.far ? 0.5 : 1} />)}
      <circle cx={head.x} cy={head.y} r={head.r} fill="currentColor" stroke="none" />
    </svg>
  );
}, (a, b) => a.id === b.id && a.className === b.className);
