import { base44 } from '@/api/base44Client';

// The plot holes found on a planet's timeline, and those set aside. Kept with the planet.
const list = (s) => { try { const v = typeof s === 'string' ? JSON.parse(s || '[]') : s; return Array.isArray(v) ? v : []; } catch { return []; } };
const local = (k) => { try { return list(localStorage.getItem(k)); } catch { return []; } };
const ROOM = 19000; // one field holds 20,000 letters

// → { holes, dismissed }; ones kept only in this browser, from before, are used until the planet has its own
export function plotHolesOf(world) {
  const own = world.plot_holes || world.plot_holes_dismissed;
  return own ? { holes: list(world.plot_holes), dismissed: list(world.plot_holes_dismissed) } : { holes: local(`plot-holes-${world.id}`), dismissed: local(`plot-holes-dismissed-${world.id}`) };
}
export const openHolesOf = (world) => { const { holes, dismissed } = plotHolesOf(world); return holes.filter((h) => !dismissed.includes(h.key)); };

const fit = (all, last) => { let l = all, s = JSON.stringify(l); while (s.length > ROOM && l.length > 1) { l = last ? l.slice(Math.ceil(l.length / 8)) : l.slice(0, -Math.ceil(l.length / 8)); s = JSON.stringify(l); } return s; };
export async function savePlotHoles(world, { holes, dismissed }) {
  const data = { plot_holes: fit(holes, false), plot_holes_dismissed: fit(dismissed, true) };
  Object.assign(world, data); // the page's own copy, so closing and opening the panel shows the same
  await base44.entities.World.update(world.id, data);
}
