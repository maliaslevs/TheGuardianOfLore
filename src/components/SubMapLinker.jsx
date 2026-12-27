import React, { useState } from 'react';
import { Map, Plus, ExternalLink, Unlink, Search, DoorOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function SubMapLinker({ pin, maps, onCreateSubMap, onCreateFloorplan, onOpenMap, onUpdatePin }) {
  const [showLinker, setShowLinker] = useState(false);
  const [search, setSearch] = useState('');

  const linkedMap = maps.find(m => m.id === pin?.linked_map_id);
  const availableMaps = maps.filter(m =>
    (m.scale_type === 'region' || m.scale_type === 'town' || m.scale_type === 'interior') &&
    (!search || m.name.toLowerCase().includes(search.toLowerCase()))
  );

  const handleUnlink = async () => {
    await onUpdatePin(pin.id, { linked_map_id: '' });
  };

  const handleLink = async (map) => {
    await onUpdatePin(pin.id, { linked_map_id: map.id });
    setShowLinker(false);
  };

  return (
    <div>
      <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
        Linked Sub-Map
      </label>
      {linkedMap ? (
        <div className="mt-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-2">
            <Map className="h-4 w-4 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-sm truncate" style={{ color: 'hsl(var(--card-foreground))' }}>{linkedMap.name}</h4>
              <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{linkedMap.map_kind === 'floorplan' ? 'Floorplan' : linkedMap.scale_type}</span>
            </div>
          </div>
          <div className="mt-2 flex gap-1">
            <Button size="sm" variant="outline" onClick={() => onOpenMap(linkedMap.id)} className="gap-1 flex-1">
              <ExternalLink className="h-3 w-3" /> Open
            </Button>
            <Button size="sm" variant="outline" onClick={handleUnlink} className="gap-1 text-red-500">
              <Unlink className="h-3 w-3" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          {!showLinker ? (
            <>
              <Button variant="outline" size="sm" onClick={() => onCreateSubMap(pin)} className="w-full gap-1">
                <Plus className="h-3 w-3" /> Create New Sub-Map
              </Button>
              {onCreateFloorplan && (
                <Button variant="outline" size="sm" onClick={() => onCreateFloorplan(pin)} className="w-full gap-1">
                  <DoorOpen className="h-3 w-3" /> Create Floorplan
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowLinker(true)} className="w-full gap-1">
                <Map className="h-3 w-3" /> Link Existing Map
              </Button>
            </>
          ) : (
            <div className="rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
              <div className="relative border-b" style={{ borderColor: 'hsl(var(--border))' }}>
                <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 opacity-40" />
                <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search maps..." className="border-0 pl-7 text-sm" />
              </div>
              <div className="max-h-48 overflow-y-auto">
                {availableMaps.length === 0 ? (
                  <p className="p-3 text-xs text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>No sub-maps found</p>
                ) : availableMaps.map(m => (
                  <button key={m.id} onClick={() => handleLink(m)}
                    className="flex w-full items-center gap-2 border-b px-3 py-2 text-left hover:bg-[hsl(var(--muted))]"
                    style={{ borderColor: 'hsl(var(--border))' }}>
                    <Map className="h-3 w-3 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'hsl(var(--card-foreground))' }}>{m.name}</p>
                      <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{m.map_kind === 'floorplan' ? 'Floorplan' : m.scale_type}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}