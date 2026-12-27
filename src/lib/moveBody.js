import { base44 } from '@/api/base44Client';

// Everything that goes around a body, and around those in turn.
export function satellitesOf(body, worlds) {
  const found = [], seen = new Set([body.id]);
  for (let ring = [body.id]; ring.length;) {
    const next = worlds.filter((w) => w.parent_id && ring.includes(w.parent_id) && !seen.has(w.id));
    next.forEach((w) => seen.add(w.id)); found.push(...next); ring = next.map((w) => w.id);
  }
  return found;
}

// Its moons (and theirs) follow a body into another solar system, or out of all of them.
export async function moveSatellites(body, worlds, systemId) {
  const along = satellitesOf(body, worlds).filter((w) => (w.system_id || '') !== (systemId || ''));
  if (along.length) await base44.entities.World.bulkUpdate(along.map((w) => ({ id: w.id, system_id: systemId || '' })));
  return along;
}

// Puts a body at the top of another system, with everything that goes around it.
export async function moveBody(body, worlds, systemId) {
  await base44.entities.World.update(body.id, { system_id: systemId || '', parent_id: '' });
  return moveSatellites(body, worlds, systemId);
}
