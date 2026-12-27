import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, PackagePlus, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import GoodIcon from '@/components/GoodIcon';
import TradeGoodEditor from '@/components/TradeGoodEditor';

// On a location card: the trade goods produced here, and for a kingdom or
// region the goods of every place inside it (pins inside its borders, or on
// the map its pin opens), grouped by place.

const muted = { color: 'hsl(var(--muted-foreground))' };

function GoodChip({ g, worldId, onRemove }) {
  return (
    <span className="inline-flex items-center rounded-full border text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
      <Link to={`/world/${g.world_id || worldId}/resource/${g.id}`} title={`${g.base_value ?? 1} per ${g.unit || 'unit'}`}
        className="inline-flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-2.5 hover:bg-[hsl(var(--muted))]">
        <GoodIcon good={g} className="h-5 w-5 rounded-full text-sm" /> {g.name}
        <span className="text-[11px]" style={muted}>{g.base_value ?? 1}/{g.unit || 'unit'}</span>
      </Link>
      {onRemove && (
        <button type="button" onClick={onRemove} title="No longer from here (the resource stays in the Resource Bank)" className="-ml-1 mr-1 rounded-full p-0.5 hover:bg-[hsl(var(--muted))]">
          <X className="h-3 w-3" style={muted} />
        </button>
      )}
    </span>
  );
}

function AssignPicker({ goods, entry, onClose, onAssigned }) {
  const [q, setQ] = useState('');
  const list = goods.filter((g) => g.settlement_id !== entry.id && (!q || g.name?.toLowerCase().includes(q.toLowerCase())));
  const assign = async (g) => {
    try { await base44.entities.TradeGood.update(g.id, { settlement_id: entry.id }); onAssigned(); } catch (err) { console.error(err); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border p-5 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Goods from {entry.title}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-5 w-5" style={muted} /></button>
        </div>
        <p className="mb-2 text-xs" style={muted}>Pick resources from this planet's Resource Bank that come from here. A resource comes from one place, so one made elsewhere moves here.</p>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search resources…"
          className="mb-2 w-full rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {list.length === 0 && <p className="py-6 text-center text-sm" style={muted}>No resources{q ? ' match' : ' left to add'}.</p>}
          {list.map((g) => (
            <button key={g.id} type="button" onClick={() => assign(g)}
              className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
              <GoodIcon good={g} className="h-6 w-6 rounded-full text-sm" />
              <span className="min-w-0 flex-1 truncate text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{g.name}</span>
              {g.settlement_id && <span className="text-[11px]" style={muted}>moves here</span>}
              <Plus className="h-4 w-4" style={muted} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LocationTradeGoods({ entry, allEntries, geo }) {
  const [goods, setGoods] = useState([]);
  const [making, setMaking] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const load = useCallback(async () => {
    try { setGoods(await base44.entities.TradeGood.filter({ world_id: entry.world_id }, 'name')); } catch (err) { console.error(err); setGoods([]); }
  }, [entry.world_id]);
  useEffect(() => { load(); }, [load]);
  const byId = useMemo(() => new Map(allEntries.map((e) => [e.id, e])), [allEntries]);

  const own = goods.filter((g) => g.settlement_id === entry.id);
  const groups = (geo?.inside || [])
    .map((p) => ({ place: byId.get(p.lore_entry_id), goods: goods.filter((g) => g.settlement_id === p.lore_entry_id) }))
    .filter((r) => r.place && r.goods.length)
    .sort((a, b) => a.place.title.localeCompare(b.place.title));
  const unassign = async (g) => { try { await base44.entities.TradeGood.update(g.id, { settlement_id: '' }); load(); } catch (err) { console.error(err); } };

  return (
    <div className="mb-6 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>Trade goods</h3>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setAssigning(true)}><Plus className="h-3.5 w-3.5" /> Add from the bank</Button>
          <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setMaking(true)}><PackagePlus className="h-3.5 w-3.5" /> New resource</Button>
        </div>
      </div>
      {own.length === 0 && groups.length === 0 ? (
        <p className="text-xs" style={muted}>Nothing comes from here yet. Goods from places inside its borders (or on its own map) show here too.</p>
      ) : (
        <>
          {own.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {own.map((g) => <GoodChip key={g.id} g={g} worldId={entry.world_id} onRemove={() => unassign(g)} />)}
            </div>
          )}
          {groups.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-xs" style={muted}>From places in {entry.title}</p>
              {groups.map(({ place, goods: list }) => (
                <div key={place.id}>
                  <Link to={`/world/${place.world_id}/lore/${place.id}`} className="text-xs font-medium hover:underline" style={{ color: 'hsl(var(--card-foreground))' }}>{place.title}</Link>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {list.map((g) => <GoodChip key={g.id} g={g} worldId={entry.world_id} />)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {making && <TradeGoodEditor good={{ settlement_id: entry.id }} universeId={entry.universe_id} worldId={entry.world_id} onClose={() => setMaking(false)} onSaved={load} />}
      {assigning && <AssignPicker goods={goods} entry={entry} onClose={() => setAssigning(false)} onAssigned={load} />}
    </div>
  );
}
