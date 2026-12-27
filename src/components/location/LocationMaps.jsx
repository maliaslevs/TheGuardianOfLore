import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin as PinIcon, Link2, Unlink, X, Map as MapIcon, Building2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import MapSnapshot from '@/components/location/MapSnapshot';

// On a location card: every map it is on, each as a snapshot centred on its
// pin (or framed round its borders) that opens that map; the floorplan rooms
// linked to it; the places it is part of; and linking it to pins or borders
// already on the maps.

const mapUrl = (worldId, mapId) => `/world/${worldId}/map?map=${mapId}`;

function mapPath(map, maps) {
  const names = [];
  let m = map, guard = 0;
  while (m && guard++ < 12) { names.unshift(m.name || 'Map'); m = m.parent_map_id ? maps.find((x) => x.id === m.parent_map_id) : null; }
  return names.join(' › ');
}

const muted = { color: 'hsl(var(--muted-foreground))' };

function Tile({ to, map, maps, title, kind, pin, border, onUnlink, children }) {
  return (
    <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <Link to={to} title="Open this map" className="block transition-opacity hover:opacity-90">
        <MapSnapshot map={map} pin={pin} border={border} />
      </Link>
      <div className="flex items-start gap-2 p-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', ...muted }}>{kind}</span>
            <span className="truncate text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{title}</span>
          </div>
          <p className="mt-0.5 truncate text-xs" style={muted}>{mapPath(map, maps)}</p>
          {children}
        </div>
        {onUnlink && (
          <button type="button" onClick={onUnlink} title="Unlink from this card (the pin or border stays on the map)" className="rounded p-1 hover:bg-[hsl(var(--muted))]">
            <Unlink className="h-3.5 w-3.5" style={muted} />
          </button>
        )}
      </div>
    </div>
  );
}

function LinkPicker({ entry, maps, pins, borders, onClose, onLinked }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const mapName = (id) => mapPath(maps.find((m) => m.id === id), maps);
  const seen = new Set();
  const freeBorders = borders.filter((t) => {
    if (t.lore_entry_id) return false;
    const k = `${t.map_id}|${t.name}`;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
  const rows = [
    ...pins.filter((p) => !p.lore_entry_id && !p.portal_to).map((p) => ({ kind: 'pin', item: p, name: p.label || 'Unnamed pin', where: mapName(p.map_id) })),
    ...freeBorders.map((t) => ({ kind: 'border', item: t, name: t.name || 'Unnamed border', where: mapName(t.map_id) })),
  ].filter((r) => !q || `${r.name} ${r.where}`.toLowerCase().includes(q.toLowerCase()));

  const link = async (r) => {
    setBusy(true);
    try {
      if (r.kind === 'pin') {
        await base44.entities.MapPin.update(r.item.id, { lore_entry_id: entry.id, ...(r.item.label ? {} : { label: entry.title }) });
      } else {
        // every era's copy of the border
        const copies = borders.filter((t) => t.map_id === r.item.map_id && t.name === r.item.name && !t.lore_entry_id);
        await Promise.all(copies.map((t) => base44.entities.Territory.update(t.id, { lore_entry_id: entry.id })));
      }
      onLinked();
      onClose();
    } catch (err) { console.error(err); }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border p-5 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Link a map pin or border</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-5 w-5" style={muted} /></button>
        </div>
        <p className="mb-2 text-xs" style={muted}>Pins and kingdom borders on this planet's maps that aren't linked to a card yet.</p>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pins, borders and maps…"
          className="mb-2 w-full rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {rows.length === 0 && <p className="py-6 text-center text-sm" style={muted}>No unlinked pins or borders{q ? ' match' : ''}.</p>}
          {rows.map((r) => (
            <button key={`${r.kind}${r.item.id}`} type="button" disabled={busy} onClick={() => link(r)}
              className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
              {r.kind === 'pin' ? <PinIcon className="h-4 w-4 flex-shrink-0" style={muted} /> : <span className="h-3.5 w-3.5 flex-shrink-0 rounded-sm border-2" style={{ borderColor: r.item.color || '#888' }} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{r.name}</span>
                <span className="block truncate text-[11px]" style={muted}>{r.kind === 'pin' ? 'Pin' : 'Border'} on {r.where}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LocationMaps({ entry, allEntries, geoState }) {
  const { maps, pins, borders, geo, reload, loaded } = geoState;
  const [picking, setPicking] = useState(false);
  const byId = useMemo(() => new Map(allEntries.map((e) => [e.id, e])), [allEntries]);
  if (!loaded || !geo) return null;
  const mapOf = (id) => maps.find((m) => m.id === id);
  const { myPins, myBorders, rooms, partOf } = geo;
  const nothing = !myPins.length && !myBorders.length && !rooms.length;

  const unlinkPin = async (p) => { try { await base44.entities.MapPin.update(p.id, { lore_entry_id: '' }); reload(); } catch (err) { console.error(err); } };
  const unlinkBorder = async (t) => {
    const copies = borders.filter((b) => b.map_id === t.map_id && b.lore_entry_id === entry.id);
    try { await Promise.all(copies.map((b) => base44.entities.Territory.update(b.id, { lore_entry_id: '' }))); reload(); } catch (err) { console.error(err); }
  };

  return (
    <div className="mb-6 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>On the maps</h3>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setPicking(true)}>
            <Link2 className="h-3.5 w-3.5" /> Link a pin or border
          </Button>
          <Button type="button" variant="outline" size="sm" className="gap-1" asChild>
            <Link to={`/world/${entry.world_id}/map`}><MapIcon className="h-3.5 w-3.5" /> Open maps</Link>
          </Button>
        </div>
      </div>

      {partOf.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs" style={muted}>
          Part of
          {partOf.map((id) => byId.get(id)).filter(Boolean).map((e) => (
            <Link key={e.id} to={`/world/${e.world_id}/lore/${e.id}`} className="rounded-full border px-2 py-0.5 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>{e.title}</Link>
          ))}
        </div>
      )}

      {nothing ? (
        <p className="text-xs" style={muted}>
          Not on a map yet. Link a pin or kingdom border that's already on a map, or place a pin for it in the Map Studio.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {myBorders.map((t) => mapOf(t.map_id) && (
            <Tile key={t.id} to={mapUrl(entry.world_id, t.map_id)} map={mapOf(t.map_id)} maps={maps} border={t}
              title={t.name || entry.title} kind="Borders" onUnlink={() => unlinkBorder(t)} />
          ))}
          {myPins.map((p) => {
            const sub = p.linked_map_id && mapOf(p.linked_map_id);
            return mapOf(p.map_id) && (
              <Tile key={p.id} to={mapUrl(entry.world_id, p.map_id)} map={mapOf(p.map_id)} maps={maps} pin={p}
                title={p.label || entry.title} kind="Pin" onUnlink={() => unlinkPin(p)}>
                {sub && (
                  <Link to={mapUrl(entry.world_id, sub.id)} className="mt-1 inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline" style={{ color: 'hsl(var(--primary))' }}>
                    {sub.map_kind === 'floorplan' ? <Building2 className="h-3 w-3" /> : <MapIcon className="h-3 w-3" />}
                    Opens {sub.map_kind === 'floorplan' ? 'the floorplan' : 'its own map'}: {sub.name}
                  </Link>
                )}
              </Tile>
            );
          })}
          {rooms.map((r, i) => (
            <Tile key={`room${i}`} to={mapUrl(entry.world_id, r.map.id)} map={r.map} maps={maps}
              title={r.name} kind={r.kind === 'room' ? 'Room' : 'Floorplan object'}>
              {r.floor && <p className="text-xs" style={muted}>{r.floor}</p>}
            </Tile>
          ))}
        </div>
      )}

      {picking && <LinkPicker entry={entry} maps={maps} pins={pins} borders={borders} onClose={() => setPicking(false)} onLinked={reload} />}
    </div>
  );
}
