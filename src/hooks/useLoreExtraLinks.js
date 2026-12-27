import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { formatDate } from '@/lib/planetaryCalendar';

// Timeline events, map pins, and spells/rituals linked to a lore entry, as rows for "Linked Entries".
export default function useLoreExtraLinks(entry, calendar) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    setRows([]);
    if (!entry) return;
    let cancelled = false;
    (async () => {
      const wid = entry.world_id;
      const events = (await base44.entities.TimelineEvent.filter({ universe_id: entry.universe_id }))
        .filter(ev => { try { return JSON.parse(ev.linked_entry_ids || '[]').includes(entry.id); } catch { return false; } });
      const pins = await base44.entities.MapPin.filter({ lore_entry_id: entry.id });
      const maps = pins.length ? await base44.entities.WorldMap.filter({ id: { $in: [...new Set(pins.map(p => p.map_id))] } }) : [];
      let recipeIds = [];
      try { recipeIds = JSON.parse(entry.linked_recipe_ids || '[]'); } catch {}
      const recipes = recipeIds.length ? await base44.entities.Recipe.filter({ id: { $in: recipeIds } }) : [];
      if (!cancelled) setRows([
        ...events.map(ev => ({ key: `ev-${ev.id}`, label: 'Timeline', title: ev.title, to: `/world/${ev.world_id || wid}/timeline`,
          note: formatDate(ev.year, ev.month, ev.day, ev.world_id === wid ? calendar : null), tag: 'event', color: '#f97316' })),
        ...pins.map(p => ({ key: `pin-${p.id}`, label: 'Map Pin', title: p.label || 'Pin', to: `/world/${wid}/map`,
          note: maps.find(m => m.id === p.map_id)?.name, tag: 'map', color: '#22c55e' })),
        ...recipes.map(r => ({ key: `rc-${r.id}`, label: r.kind === 'ritual' ? 'Ritual' : 'Spell', title: `${r.icon || ''} ${r.name}`.trim(),
          to: `/world/${r.world_id}/economy`, note: r.effects, tag: r.kind, color: '#a855f7' })),
      ]);
    })();
    return () => { cancelled = true; };
  }, [entry?.id, entry?.updated_date, calendar]);
  return rows;
}