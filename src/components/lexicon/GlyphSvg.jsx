import React from 'react';
import { parseStrokes, strokeToPath } from '@/lib/glyphStrokes';

// Renders a hand-drawn glyph. `strokes` may be the stored JSON or an array.
export default function GlyphSvg({ strokes, size = 40, color = 'currentColor' }) {
  const list = Array.isArray(strokes) ? strokes : parseStrokes(strokes);
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
      {list.map((s, i) => (
        <path key={i} d={strokeToPath(s.p)} fill="none" stroke={color} strokeWidth={s.w}
          strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}