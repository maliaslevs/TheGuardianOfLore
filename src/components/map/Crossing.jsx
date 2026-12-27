import React, { useEffect, useRef } from 'react';

// Between the globe and a landmass: the view just left stays on screen until the next one is
// drawn, then fades into it. Both are centred on the same spot.
export default function Crossing({ shot, sea = '#050810', gone, words, onEnd }) {
  const box = useRef(null), end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    const el = box.current, { canvas, width, height } = shot, h = el.clientHeight || height;
    Object.assign(canvas.style, { position: 'absolute', left: '50%', top: '50%', height: `${h}px`, width: `${(width * h) / height}px`, maxWidth: 'none', transform: 'translate(-50%, -50%)' });
    if ((width * h) / height < el.clientWidth - 2) canvas.style.maskImage = canvas.style.webkitMaskImage = 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)'; // (this view is wider: melt into the sea at the sides)
    el.prepend(canvas); return () => canvas.remove();
  }, [shot]);
  useEffect(() => { const t = setTimeout(() => end.current(), gone ? 700 : 25000); return () => clearTimeout(t); }, [gone]);
  return (
    <div ref={box} data-crossing className="pointer-events-none absolute inset-0 z-20 overflow-hidden transition-opacity duration-500 motion-reduce:transition-none" style={{ background: sea, opacity: gone ? 0 : 1 }}>
      <div role="status" className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs backdrop-blur-md" style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>{words}</div>
    </div>
  );
}
