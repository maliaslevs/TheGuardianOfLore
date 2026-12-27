import React, { useMemo } from 'react';
import { strokeToPath, parseStrokes, tokenizeSounds } from '@/lib/glyphStrokes';

const CELL = 100; // glyph grid size
const GAP = 10;

// Assemble the word's drawn glyphs into a single PNG image.
function buildPng(tokens, direction, color) {
  const glyphs = tokens.filter((t) => t.type !== 'space');
  if (direction === 'rtl' || direction === 'btt') glyphs.reverse();
  const vertical = direction === 'ttb' || direction === 'btt';
  const n = glyphs.length;
  const len = n * CELL + (n - 1) * GAP;
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? CELL : len;
  canvas.height = vertical ? len : CELL;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  glyphs.forEach((t, i) => {
    const off = i * (CELL + GAP);
    ctx.save();
    ctx.translate(vertical ? 0 : off, vertical ? off : 0);
    if (t.type === 'char') {
      for (const s of parseStrokes(t.char.strokes)) {
        ctx.lineWidth = s.w;
        ctx.stroke(new Path2D(strokeToPath(s.p)));
      }
    } else {
      ctx.globalAlpha = 0.35;
      ctx.font = '48px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.text, CELL / 2, CELL / 2);
    }
    ctx.restore();
  });
  return canvas.toDataURL('image/png');
}

// bare: just the glyphs, for a list
export default function NativeGlyph({ text, characters, direction, bare = false }) {
  const drawn = useMemo(() => characters.filter((c) => c.strokes && c.transliteration), [characters]);
  const tokens = useMemo(() => tokenizeSounds(text || '', drawn), [text, drawn]);
  const hasGlyphs = tokens.some((t) => t.type !== 'space');
  const png = useMemo(() => hasGlyphs ? buildPng(tokens, direction, window.getComputedStyle(document.body).color) : null, [tokens, direction, hasGlyphs]);
  const vertical = direction === 'ttb' || direction === 'btt';

  if (bare) return png ? <img src={png} alt={text} className={`block ${vertical ? 'max-h-24 w-5' : 'h-6 max-w-[14rem]'}`} style={{ objectFit: 'contain', objectPosition: 'left' }} /> : null;
  return (
    <div className="mt-1 flex min-h-[48px] items-center justify-center rounded-md border p-2" style={{ borderColor: 'hsl(var(--input))' }}>
      {png ? (
        <img src={png} alt={text} className={vertical ? 'max-h-48 w-8' : 'h-8 max-w-full'} style={{ objectFit: 'contain' }} />
      ) : (
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {drawn.length ? 'Type a word to see its glyphs' : 'Draw glyphs in the Glyphs tab first'}
        </span>
      )}
    </div>
  );
}