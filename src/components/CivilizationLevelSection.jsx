import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Pencil, Plus, Sparkles, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import EvolutionLevelEditor from '@/components/EvolutionLevelEditor';
import { DEFAULT_EVOLUTION_LEVELS } from '@/lib/evolutionDefaults';
import { askDeleteLevel } from '@/lib/planetLevels';

export default function CivilizationLevelSection({ world }) {
  const [levels, setLevels] = useState([]);
  const [levelId, setLevelId] = useState(world.evolution_level_id || '');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new

  const load = async () => {
    const lvls = await base44.entities.EvolutionLevel.filter({ universe_id: world.universe_id });
    setLevels(lvls.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)));
  };
  useEffect(() => { load(); }, [world.universe_id]);

  const assign = async (id) => {
    setLevelId(id);
    await base44.entities.World.update(world.id, { evolution_level_id: id });
  };
  const seed = async () => {
    await base44.entities.EvolutionLevel.bulkCreate(DEFAULT_EVOLUTION_LEVELS.map(l => ({ ...l, universe_id: world.universe_id })));
    load();
  };
  const save = async (data) => {
    if (editing?.id) await base44.entities.EvolutionLevel.update(editing.id, data);
    else {
      const created = await base44.entities.EvolutionLevel.create({ ...data, universe_id: world.universe_id });
      await assign(created.id);
    }
    setEditing(undefined);
    load();
  };
  const remove = async (lvl) => {
    if (!(await askDeleteLevel(lvl))) return;
    if (levelId === lvl.id) setLevelId('');
    setEditing(undefined);
    load();
  };

  const current = levels.find(l => l.id === levelId);

  return (
    <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      {levels.length === 0 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No civilization levels defined for this universe yet.</p>
          <Button variant="outline" size="sm" className="gap-1" onClick={seed}><Sparkles className="h-3 w-3" /> Seed Defaults</Button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
            style={{ background: current?.color || 'hsl(var(--muted))' }}>{current?.level ?? '—'}</div>
          <select value={levelId} onChange={e => assign(e.target.value)}
            className="flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
            <option value="">— Unassigned —</option>
            {levels.map(l => <option key={l.id} value={l.id}>Level {l.level}: {l.name}</option>)}
          </select>
          {current && <Button variant="outline" size="sm" className="gap-1" onClick={() => setEditing(current)}><Pencil className="h-3 w-3" /> Edit</Button>}
        </div>
      )}
      {current?.description && <p className="text-xs leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>{current.description}</p>}
      <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <Button variant="ghost" size="sm" className="gap-1" onClick={() => setEditing(null)}><Plus className="h-3 w-3" /> New Level</Button>
        <Link to={`/universe/${world.universe_id}/registry?section=levels`} className="flex items-center gap-1 text-xs hover:opacity-70" style={{ color: 'hsl(var(--primary))' }}>
          <ClipboardList className="h-3 w-3" /> Open Planetary Registry
        </Link>
      </div>
      {editing !== undefined && (
        <EvolutionLevelEditor entry={editing} onClose={() => setEditing(undefined)} onSave={save} onDelete={editing ? remove : undefined} />
      )}
    </div>
  );
}