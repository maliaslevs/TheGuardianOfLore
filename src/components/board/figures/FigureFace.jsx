import React from 'react';
import { PersonStanding } from 'lucide-react';
import { castLine, ratioOf, readScene } from '@/lib/figures/scene';

// The picture of a 3D scene on its card. While it is being posed the scene itself is shown here (see FigureEditor).
export default function FigureFace({ card, lore, staging, onOpen }) {
  const scene = readScene(card.scene_data), src = card.shown || card.image_url, who = castLine(scene, lore);
  return (
    <div data-figure-box={card.id} {...(staging ? { 'data-no-drag': '' } : {})} onDoubleClick={(e) => { if (!staging && onOpen) { e.stopPropagation(); onOpen(card.id); } }}
      className="relative w-full overflow-hidden rounded-t-lg" style={{ aspectRatio: String(ratioOf(scene)) }} title={staging ? undefined : 'Double-click to turn and pose'}>
      {src && <img src={src} alt={who ? `3D scene of ${who}` : '3D scene'} draggable={false} className={`absolute inset-0 h-full w-full object-cover ${staging ? 'invisible' : ''}`} />}
      {!src && !staging && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted/40 p-4 text-center text-xs text-muted-foreground"><PersonStanding className="h-8 w-8 opacity-50" />{scene.cast.length ? 'Getting ready for the picture…' : 'Nobody is in this scene yet.'}</div>}
      <div data-figure-stage="" className="absolute inset-0 empty:hidden" />
    </div>
  );
}
