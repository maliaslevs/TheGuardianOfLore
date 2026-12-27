import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HoverCard, HoverCardTrigger, HoverCardContent } from '@/components/ui/hover-card';
import { buildMentionIndex, splitMentions } from '@/lib/mentions';
import useMentionEntries from '@/hooks/useMentionEntries';
import MentionPreview from '@/components/mentions/MentionPreview';

// A link to a lore card that previews it on hover.
export function MentionLink({ entry, children, className = '' }) {
  return (
    <HoverCard openDelay={250} closeDelay={80}>
      <HoverCardTrigger asChild>
        <Link to={`/world/${entry.world_id}/lore/${entry.id}`} onClick={(e) => e.stopPropagation()}
          className={`auto-lore-link ${className}`}>{children}</Link>
      </HoverCardTrigger>
      <HoverCardContent className="w-auto p-3"><MentionPreview entry={entry} /></HoverCardContent>
    </HoverCard>
  );
}

// Plain text with every mention of a lore card turned into a link.
// Pass `entries` (already loaded) or a `universeId` to load them.
export default function MentionText({ text, entries = null, universeId = null, selfId = null, worldId = null, exclusions = [] }) {
  const loaded = useMentionEntries(entries ? null : universeId);
  const pool = entries || loaded;
  const index = useMemo(() => buildMentionIndex(pool, { selfId, exclusions, preferWorldId: worldId }),
    [pool, selfId, worldId, exclusions.join(',')]); // eslint-disable-line
  const parts = useMemo(() => splitMentions(text, index), [text, index]);
  return (
    <>
      {parts.map((p, i) => (p.entry ? <MentionLink key={i} entry={p.entry}>{p.text}</MentionLink> : <React.Fragment key={i}>{p.text}</React.Fragment>))}
    </>
  );
}
