import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Map as MapIcon, BookOpen, Pencil, Sparkles, Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { promptDialog } from '@/lib/dialogs';
import { createPocketUniverse } from '@/lib/pocketUniverses';

const muted = { color: 'hsl(var(--muted-foreground))' };
const card = { background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' };

// Universe Home: the universe's pocket universes, each with its map, its lore
// card and whose timeline it keeps (its own, or a chosen planet's).
export default function PocketUniverseList({ universeId, pockets, planets, worldMaps = {}, onChanged, onEdit }) {
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const name = (await promptDialog({ title: 'New pocket universe', message: 'What is it called?', placeholder: 'e.g. The Hollow Realm', confirmLabel: 'Create' }))?.trim();
    if (!name) return;
    setBusy(true);
    try {
      await createPocketUniverse({ universeId, name });
      toast({ title: `${name} created`, description: 'Place a portal pin on a planet’s map to link it there.' });
      onChanged?.();
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not create it', description: 'Please try again.', variant: 'destructive' });
    }
    setBusy(false);
  };

  const setTimeline = async (w, planetId) => {
    try {
      await base44.entities.World.update(w.id, { pocket_timeline_world_id: planetId });
      onChanged?.();
    } catch (err) { console.error(err); toast({ title: 'Not saved', variant: 'destructive' }); }
  };

  return (
    <div>
      <p className="mb-3 max-w-2xl text-sm" style={muted}>
        Small worlds of their own that belong to the whole universe. Each has its own maps, lore and timeline, and shows in a
        planet&rsquo;s Lore Library once a <b>portal pin</b> to it is placed on one of that planet&rsquo;s maps (Map Studio &rsaquo; Elements &rsaquo; Place &rsaquo; Portal). A door in any floorplan can lead there too: choose the door, then <b>Link to another door</b>.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pockets.map((w) => {
          const map = (worldMaps[w.id] || []).find((m) => !m.parent_map_id) || null;
          return (
            <div key={w.id} className="overflow-hidden rounded-xl border" style={card}>
              <Link to={`/world/${w.id}/map`} className="block h-28 bg-cover bg-center" title="Open its map"
                style={map?.preview_url ? { backgroundImage: `url(${map.preview_url})` } : { background: 'linear-gradient(135deg, hsl(var(--primary) / 0.35), hsl(var(--muted)))' }}>
                {!map?.preview_url && <div className="flex h-full items-center justify-center"><Sparkles className="h-8 w-8" style={{ color: 'hsl(var(--primary))' }} /></div>}
              </Link>
              <div className="space-y-2 p-3">
                <div className="flex items-center gap-2">
                  <h3 className="min-w-0 flex-1 truncate font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{w.name}</h3>
                  <button onClick={() => onEdit?.(w)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Rename or delete"><Pencil className="h-3.5 w-3.5" style={muted} /></button>
                </div>
                <label className="flex items-center gap-1.5 text-xs" style={muted} title="Its own calendar and events, or a planet's">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <select value={w.pocket_timeline_world_id || ''} onChange={(e) => setTimeline(w, e.target.value)}
                    className="min-w-0 flex-1 rounded border bg-transparent px-1 py-0.5 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                    <option value="">Its own timeline</option>
                    {planets.map((p) => <option key={p.id} value={p.id}>Follows {p.name}&rsquo;s timeline</option>)}
                  </select>
                </label>
                <div className="flex gap-1.5">
                  <Link to={`/world/${w.id}/map`} className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium"
                    style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><MapIcon className="h-3.5 w-3.5" /> Map</Link>
                  <Link to={w.pocket_card_id ? `/world/${w.id}/lore/${w.pocket_card_id}` : `/world/${w.id}/lore`} className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium"
                    style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}><BookOpen className="h-3.5 w-3.5" /> Lore card</Link>
                  <Link to={`/world/${w.id}`} className="flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium"
                    style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }} title="Everything in it">Open</Link>
                </div>
              </div>
            </div>
          );
        })}
        <button onClick={create} disabled={busy}
          className="flex min-h-[10rem] flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-medium transition-colors hover:bg-[hsl(var(--muted))] disabled:opacity-50"
          style={{ borderColor: 'hsl(var(--border))', ...muted }}>
          <Plus className="h-6 w-6" /> New pocket universe
        </button>
      </div>
    </div>
  );
}
