import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

// A card's pictures on its page: the cover large, the rest as thumbnails;
// click any to open a full-screen viewer (arrow keys to move, Esc to close).
export default function GalleryView({ pictures, cover, title }) {
  const [open, setOpen] = useState(null); // index in the lightbox
  const startAt = Math.max(0, pictures.findIndex((p) => p.url === cover));
  const main = pictures[startAt];

  useEffect(() => {
    if (open == null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null);
      else if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % pictures.length);
      else if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + pictures.length) % pictures.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, pictures.length]);

  if (!main) return null;
  const shown = open != null ? pictures[open] : null;
  return (
    <div>
      <button type="button" onClick={() => setOpen(startAt)} className="block w-full overflow-hidden rounded-xl" title="View full size">
        <img src={main.url} alt={main.caption || title} className="h-64 w-full object-cover" />
      </button>
      {main.caption && <p className="mt-1 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{main.caption}</p>}
      {pictures.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {pictures.map((p, i) => (
            <button key={p.url} type="button" onClick={() => setOpen(i)} title={p.caption || 'View'}
              className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2"
              style={{ borderColor: i === startAt ? 'hsl(var(--primary))' : 'transparent' }}>
              <img src={p.url} alt={p.caption || ''} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {shown && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/90 p-6" onClick={() => setOpen(null)}>
          <button type="button" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" onClick={() => setOpen(null)} title="Close (Esc)">
            <X className="h-5 w-5" />
          </button>
          {pictures.length > 1 && (
            <>
              <button type="button" className="absolute left-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
                onClick={(e) => { e.stopPropagation(); setOpen((i) => (i - 1 + pictures.length) % pictures.length); }} title="Previous">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button type="button" className="absolute right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
                onClick={(e) => { e.stopPropagation(); setOpen((i) => (i + 1) % pictures.length); }} title="Next">
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}
          <img src={shown.url} alt={shown.caption || title} className="max-h-[82vh] max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
          <p className="mt-3 text-sm text-white/80">{shown.caption || title} {pictures.length > 1 && <span className="opacity-60">· {open + 1} / {pictures.length}</span>}</p>
        </div>
      )}
    </div>
  );
}
