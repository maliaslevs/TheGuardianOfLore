import React from 'react';
import BoardCanvas from '@/components/board/BoardCanvas';

// Freeform timeline board: notes, headings, lore and events on a dotted grid, connected by arrows.
export default function TimelineBoard({ universeId, worldId, universe }) {
  return (
    <BoardCanvas universeId={universeId} worldId={worldId} universe={universe} kinds={['note', 'heading', 'lore', 'event']}
      emptyHint="Add notes, headings, lore and events from the toolbar, drag them anywhere, and pull the orange dot on a card onto another to draw an arrow." />
  );
}
