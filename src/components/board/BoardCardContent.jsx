import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Star } from 'lucide-react';
import { Image } from '@/components/ui/image';
import { stripHtml } from '@/lib/boardGeometry';
import { formatUniversalStardate } from '@/lib/universalStardate';
import MentionText from '@/components/mentions/MentionText';
import { cardPicture, pictureStyle } from '@/lib/cardPicture';

// Read-only content for cards that reference an existing lore entry or timeline event.
export default function BoardCardContent({ card, lore, event, universe }) {
  if (card.kind === 'lore') {
    if (!lore) return <p className="p-4 text-xs text-muted-foreground">This lore entry was removed.</p>;
    const excerpt = stripHtml(lore.body).slice(0, 180);
    const tag = (
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider opacity-80" style={{ background: 'color-mix(in srgb, currentColor 14%, transparent)' }}>
          {lore.category === 'custom' ? lore.custom_category || 'Lore' : lore.category?.replace('_', ' ')}
        </span>
        <Link to={`/world/${lore.world_id}/lore/${lore.id}`} onPointerDown={(e) => e.stopPropagation()} title="Open lore entry" className="text-muted-foreground hover:text-foreground">
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    );
    // With a picture the card is square: the picture on top, the words below.
    if (cardPicture(lore)) {
      return (
        <div className="flex aspect-square flex-col overflow-hidden" style={{ borderRadius: 'inherit' }}>
          <div className="min-h-0 w-full flex-1 overflow-hidden">
            <img src={cardPicture(lore)} alt={lore.title} draggable={false} style={pictureStyle(lore)} className="h-full w-full object-cover" />
          </div>
          <div className="shrink-0 px-3 pb-3 pt-2">
            {tag}
            <h3 className="board-title truncate font-heading text-sm font-bold text-card-foreground">{lore.title}</h3>
            {excerpt && <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{excerpt}</p>}
          </div>
        </div>
      );
    }
    return (
      <>
        {lore.cover_image && <Image src={lore.cover_image} alt={lore.title} className="h-28 w-full rounded-t-lg object-cover" />}
        <div className="p-4">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider opacity-80" style={{ background: 'color-mix(in srgb, currentColor 14%, transparent)' }}>
              {lore.category === 'custom' ? lore.custom_category || 'Lore' : lore.category?.replace('_', ' ')}
            </span>
            <Link to={`/world/${lore.world_id}/lore/${lore.id}`} onPointerDown={(e) => e.stopPropagation()} title="Open lore entry" className="text-muted-foreground hover:text-foreground">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <h3 className="board-title font-heading text-sm font-bold text-card-foreground">{lore.title}</h3>
          {excerpt && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{excerpt}{lore.body && stripHtml(lore.body).length > 180 ? '…' : ''}</p>}
        </div>
      </>
    );
  }
  if (!event) return <p className="p-4 text-xs text-muted-foreground">This event was removed.</p>;
  return (
    <div className="border-l-4 border-primary p-4">
      <div className="mb-1 flex items-center gap-1 text-[11px] font-bold tabular-nums text-primary">
        <Star className="h-3 w-3" /> {formatUniversalStardate(event.universal_stardate ?? 0, universe)}
      </div>
      <h3 className="board-title text-sm font-bold text-card-foreground">{event.title}</h3>
      {event.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground"><MentionText text={event.description} universeId={universe?.id} /></p>}
    </div>
  );
}