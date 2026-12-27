import React, { useState, useEffect } from 'react';
import { Plus, Search, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import RecipeCard from '@/components/recipes/RecipeCard';
import RecipeEditor from '@/components/recipes/RecipeEditor';
import { kindsFor } from '@/lib/recipeKinds';

const chip = (active) => active
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' };

export default function RecipePanel({ group, worldId, universeId, goods, settlements }) {
  const kinds = kindsFor(group);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    const query = { world_id: worldId, kind: kind === 'all' ? { $in: kinds.map((k) => k.key) } : kind };
    if (search.trim()) query.name = { $regex: search.trim(), $options: 'i' };
    const list = await base44.entities.Recipe.filter(query, 'name', 200);
    setRecipes(list);
    setLoading(false);
  };

  useEffect(() => { setKind('all'); }, [group]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [group, kind, search, worldId]); // eslint-disable-line react-hooks/exhaustive-deps

  const magic = group === 'magic';
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'hsl(var(--muted-foreground))' }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={magic ? 'Search spells, potions...' : 'Search recipes...'}
            className="w-64 rounded-lg border py-2 pl-9 pr-3 text-sm"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }} />
        </div>
        <button onClick={() => setKind('all')} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === 'all')}>All</button>
        {kinds.map((k) => (
          <button key={k.key} onClick={() => setKind(k.key)} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === k.key)}>
            {k.icon} {k.label}
          </button>
        ))}
        <button onClick={() => setEditing({})} className="ml-auto flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
          <Plus className="h-4 w-4" /> {magic ? 'New Spell / Potion' : 'New Recipe'}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} /></div>
      ) : recipes.length === 0 ? (
        <p className="py-20 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {magic ? 'No spells, potions or rituals yet.' : 'No recipes yet.'} Create the first one.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => <RecipeCard key={r.id} recipe={r} onOpen={setEditing} />)}
        </div>
      )}

      {editing && (
        <RecipeEditor recipe={editing.id ? editing : null} group={group} worldId={worldId} universeId={universeId}
          goods={goods} settlements={settlements}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </div>
  );
}