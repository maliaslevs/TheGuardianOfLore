// Planets opened recently, remembered on this device, newest first.
const KEY = 'gol-recent-planets';
const MAX = 24;

const read = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

export function markPlanetVisited(world) {
  if (!world?.id) return;
  try {
    const list = read().filter((x) => x.id !== world.id);
    list.unshift({ id: world.id, universe_id: world.universe_id || '', at: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch { /* storage unavailable */ }
}

// [{ id, at }] for one universe.
export function recentPlanets(universeId, limit = 6) {
  return read().filter((x) => x.universe_id === universeId).slice(0, limit);
}
