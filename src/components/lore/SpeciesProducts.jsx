import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scissors } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import GoodIcon from '@/components/GoodIcon';
import SpeciesPartsDialog from '@/components/lore/SpeciesPartsDialog';

// On a species card (or the species' own resource page): the resources that
// come from it (its meat, leather, wool… or fruit, bark, wood…), each opening
// its page in the Economic Bank, and a button to make more from its parts.
// A species linked onto several planets is one species: products made from
// its card on any of those planets are listed on every one of them.
export default function SpeciesProducts({ entryId, worldId, entry: given }) {
  const [goods, setGoods] = useState([]);
  const [entry, setEntry] = useState(given || null);
  const [planetNames, setPlanetNames] = useState({});
  const [making, setMaking] = useState(false);
  useEffect(() => {
    if (given) { setEntry(given); return; }
    if (entryId) base44.entities.LoreEntry.get(entryId).then(setEntry).catch(() => {});
  }, [entryId, given]);
  const rootId = entry?.source_record_id || entryId;
  const load = useCallback(async () => {
    if (!entryId) return;
    try {
      // this card, its original and every planet's linked copy of it
      const copies = rootId ? await base44.entities.LoreEntry.filter({ source_record_id: rootId }).catch(() => []) : [];
      const ids = [...new Set([entryId, rootId, ...copies.map((c) => c.id)].filter(Boolean))];
      const list = await base44.entities.TradeGood.filter({ source_species_id: { $in: ids } }, 'name');
      setGoods(list);
      const others = [...new Set(list.map((g) => g.world_id).filter((w) => w && w !== worldId))];
      const worlds = await Promise.all(others.map((w) => base44.entities.World.get(w).catch(() => null)));
      setPlanetNames(Object.fromEntries(worlds.filter(Boolean).map((w) => [w.id, w.name])));
    } catch (err) { console.error(err); setGoods([]); }
  }, [entryId, rootId, worldId]);
  useEffect(() => { load(); }, [load]);
  const plant = entry?.species_subtype === 'plant';

  return (
    <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Products from this species</h3>
        {entry && (
          <Button type="button" variant="outline" size="sm" onClick={() => setMaking(true)} className="gap-1">
            <Scissors className="h-3.5 w-3.5" /> {goods.length ? 'Make or edit products from its parts' : 'Make products from its parts'}
          </Button>
        )}
      </div>
      {goods.length === 0 ? (
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          None yet. {plant ? 'Fruit, seeds, leaves, bark, wood…' : 'Meat, hide, fur, bone, horn…'} can each be their own product with their own price and uses.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {goods.map((g) => (
            <Link key={g.id} to={`/world/${g.world_id || worldId}/resource/${g.id}`}
              title={`${g.base_value ?? 1} per ${g.unit || 'unit'}`}
              className="inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-2.5 text-sm hover:bg-[hsl(var(--muted))]"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
              <GoodIcon good={g} className="h-5 w-5 rounded-full text-sm" /> {g.name}
              <span className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{g.base_value ?? 1}/{g.unit || 'unit'}</span>
              {g.world_id && g.world_id !== worldId && planetNames[g.world_id] && (
                <span className="rounded-full px-1.5 text-[10px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }} title="Made on another planet this species lives on">{planetNames[g.world_id]}</span>
              )}
            </Link>
          ))}
        </div>
      )}
      <SpeciesPartsDialog open={making} entry={entry} existing={goods} onClose={() => setMaking(false)} onMade={load} />
    </div>
  );
}
