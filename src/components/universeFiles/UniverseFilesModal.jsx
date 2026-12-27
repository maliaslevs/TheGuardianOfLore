import React, { useState } from 'react';
import { X, ArrowDownUp } from 'lucide-react';
import SpatialFiles from './SpatialFiles';
import MapFiles from '@/components/worldSettings/files/MapFiles';

export default function UniverseFilesModal({ universe, worlds, onClose, onChanged, inline = false }) {
  const planets = worlds.filter((w) => w.planet_type === 'habitable_planet' || !w.planet_type);
  const list = planets.length ? planets : worlds;
  const [worldId, setWorldId] = useState(list[0]?.id || '');
  const world = worlds.find((w) => w.id === worldId);

  const body = (
    <div className="space-y-5">
      <SpatialFiles universe={universe} onChanged={onChanged} />
      {list.length > 0 && (
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Maps of
            <select value={worldId} onChange={(e) => setWorldId(e.target.value)} className="rounded-md border bg-transparent px-2 py-1 text-sm"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              {list.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          {world && <MapFiles key={world.id} world={world} />}
        </div>
      )}
    </div>
  );
  // Inline: shown as a section of the universe Settings page.
  if (inline) return body;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
            <ArrowDownUp className="h-5 w-5" /> Downloads & Uploads
          </h2>
          <button onClick={onClose} className="rounded-md p-1 opacity-60 hover:opacity-100" style={{ color: 'hsl(var(--foreground))' }}><X className="h-5 w-5" /></button>
        </div>
        {body}
      </div>
    </div>
  );
}