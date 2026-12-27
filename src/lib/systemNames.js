import { base44 } from '@/api/base44Client';

import { findSystemCenter } from '@/lib/systemCenter';

// The name of the body in the middle of a system.
export const largestSunName = (systemId, worlds = []) =>
  findSystemCenter(worlds.filter((w) => w.system_id === systemId))?.name || null;

const STARS = ['sun', 'black_hole', 'pulsar', 'quasar'];
const key = (s) => (s || '').trim().toLowerCase();

// Systems named after their star follow it when it is renamed or replaced
// ("Solace", or "Solace System"). A name the writer gave a system stays.
// `was`: names stars had just before this change (a renamed, moved or deleted one).
export const syncSystemNames = async (universeId, { was = [] } = {}) => {
  if (!universeId) return;
  const [systems, worlds] = await Promise.all([
    base44.entities.SolarSystem.filter({ universe_id: universeId }),
    base44.entities.World.filter({ universe_id: universeId }),
  ]);
  const starNames = new Set([...worlds.filter((w) => STARS.includes(w.planet_type)).map((w) => w.name), ...was].map(key).filter(Boolean));
  const fixes = systems.flatMap((s) => {
    const star = largestSunName(s.id, worlds);
    if (!star) return [];
    const suffix = (s.name || '').match(/\s+system$/i)?.[0] || '';
    const base = suffix ? s.name.slice(0, -suffix.length) : s.name;
    const name = starNames.has(key(s.name)) || !key(s.name) ? star : starNames.has(key(base)) ? star + suffix : s.name;
    return name !== s.name ? [{ id: s.id, name }] : [];
  });
  if (fixes.length > 0) await base44.entities.SolarSystem.bulkUpdate(fixes);
};
