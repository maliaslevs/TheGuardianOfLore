import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Map as MapIcon } from 'lucide-react';
import { portalsFrom } from '@/lib/pocketUniverses';

const muted = { color: 'hsl(var(--muted-foreground))' };

// A planet's Lore Library: the pocket universes its portals lead to, each
// with its map, so they read as part of this planet's lore.
export default function PortalLoreStrip({ worldId }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let live = true;
    portalsFrom(worldId).then((list) => { if (live) setItems(list); }).catch(() => {});
    return () => { live = false; };
  }, [worldId]);
  if (!items.length) return null;

  return (
    <section className="mb-6">
      <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={muted}>
        <Sparkles className="h-3.5 w-3.5" /> Through portals
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ world, card, map, portals }) => (
          <div key={world.id} className="flex overflow-hidden rounded-xl border" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <Link to={`/world/${world.id}/map`} className="w-24 shrink-0 bg-cover bg-center" title={`Open ${world.name}'s map`}
              style={map?.preview_url ? { backgroundImage: `url(${map.preview_url})` } : { background: 'linear-gradient(135deg, hsl(var(--primary) / 0.4), hsl(var(--muted)))' }} />
            <div className="min-w-0 flex-1 p-3">
              <Link to={card ? `/world/${world.id}/lore/${card.id}` : `/world/${world.id}/lore`} className="block truncate font-bold hover:underline" style={{ color: 'hsl(var(--card-foreground))' }}>
                {card?.title || world.name}
              </Link>
              <p className="text-xs" style={muted}>Pocket universe · {portals === 1 ? 'a portal' : `${portals} portals`} on this planet&rsquo;s maps</p>
              <Link to={`/world/${world.id}/map`} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium hover:underline" style={{ color: 'hsl(var(--primary))' }}>
                <MapIcon className="h-3 w-3" /> Open its map
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
