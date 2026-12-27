import { base44 } from '@/api/base44Client';

import { findSystemCenter } from '@/lib/systemCenter';

// A solar system takes the name of its center body.
export const largestSunName = (systemId, worlds = []) =>
  findSystemCenter(worlds.filter((w) => w.system_id === systemId))?.name || null;

// Renames every system in the universe whose name no longer matches its largest sun.
export const syncSystemNames = async (universeId) => {
  if (!universeId) return;
  const [systems, worlds] = await Promise.all([
    base44.entities.SolarSystem.filter({ universe_id: universeId }),
    base44.entities.World.filter({ universe_id: universeId }),
  ]);
  const fixes = systems
    .map((s) => ({ id: s.id, name: largestSunName(s.id, worlds) }))
    .filter((f, i) => f.name && f.name !== systems[i].name);
  if (fixes.length > 0) await base44.entities.SolarSystem.bulkUpdate(fixes);
};