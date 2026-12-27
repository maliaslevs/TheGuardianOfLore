import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { careerOnPlanet, fetchAll } from '@/lib/careers';

// The universe's careers (every planet's Resource Bank › Careers) and their
// job groups, for lore card fields that pick careers (a character's Career).
export default function useUniverseCareers(universeId) {
  const [data, setData] = useState({ careers: [], groups: [] });
  useEffect(() => {
    if (!universeId) return;
    let alive = true;
    Promise.all([
      fetchAll(base44.entities.Career, { universe_id: universeId }, 'name'),
      fetchAll(base44.entities.CareerGroup, { universe_id: universeId }, 'sort_order'),
    ])
      .then(([careers, groups]) => { if (alive) setData({ careers: careers.filter((c) => c.name && !c.hidden), groups }); })
      .catch(() => { if (alive) setData({ careers: [], groups: [] }); });
    return () => { alive = false; };
  }, [universeId]);
  return data;
}

// This planet's careers (and those applying to it) first (by group order, then name), then other planets' (one per name).
export function careersInOrder({ careers = [], groups = [] }, worldId) {
  const gOrder = Object.fromEntries(groups.map((g) => [g.id, g.sort_order ?? 0]));
  const rank = (c) => (careerOnPlanet(c, worldId) ? 0 : 1);
  const seen = new Set();
  return [...careers]
    .sort((a, b) => rank(a) - rank(b) || (gOrder[a.group_id] ?? 1e9) - (gOrder[b.group_id] ?? 1e9) || a.name.localeCompare(b.name))
    .filter((c) => { const k = c.name.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

// The heading a career sits under in a field's dropdown: its job group on this planet.
export function careerHeading({ groups = [] }, c, worldId) {
  if (!careerOnPlanet(c, worldId)) return 'Careers on other planets';
  return groups.find((g) => g.id === c.group_id)?.name || 'Ungrouped careers';
}

export const findCareer = (data, name, worldId) => careersInOrder(data, worldId).find((c) => c.name.trim().toLowerCase() === String(name || '').trim().toLowerCase());
