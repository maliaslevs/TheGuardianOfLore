// Steps back and forth through the changes to a map's roads and trade routes.
// A step knows what each changed record was before and is after ({ id, was, is }; null: it was not there), so taking one back leaves everything else alone.
const OWN = ['id', 'created_date', 'updated_date', 'created_by', 'created_by_id'], MOST = 60, SOON = 900;
export const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !OWN.includes(k)));
// what to send so that `from` becomes `to`
export const unlike = (from, to) => Object.fromEntries([...new Set([...Object.keys(from), ...Object.keys(to)])].filter((k) => !OWN.includes(k) && JSON.stringify(from[k]) !== JSON.stringify(to[k])).map((k) => [k, k in to ? to[k] : null]));
export function changes(before, after) {
  if (before === after) return []; const a = new Map(before.map((r) => [r.id, r])), b = new Map(after.map((r) => [r.id, r]));
  return [...new Set([...a.keys(), ...b.keys()])].map((id) => ({ id, was: a.get(id) || null, is: b.get(id) || null })).filter(({ was, is }) => was !== is && (!was || !is || Object.keys(unlike(was, is)).length));
}
const fields = (step) => JSON.stringify([step.roads, step.routes].map((l) => l.map((c) => [c.id, c.was && c.is ? Object.keys(unlike(c.was, c.is)).sort() : 'whole'])));

export function createHistory() {
  let list = [], at = 0;
  const api = {
    get canUndo() { return at > 0; }, get canRedo() { return at < list.length; }, clear() { list = []; at = 0; },
    // → the step, or null when nothing changed. A slider sends many small changes: those close together are one step
    add(roads, routes, when = Date.now()) {
      if (!roads.length && !routes.length) return null; const step = { roads, routes, when }, last = list[at - 1]; list = list.slice(0, at);
      if (last && when - last.when < SOON && roads.length + routes.length === 1 && fields(last) === fields(step) && !fields(step).includes('"whole"') && !fields(step).includes('"points"') && !fields(step).includes('"road_ids"')) { for (const k of ['roads', 'routes']) last[k] = last[k].map((c, i) => ({ ...c, is: step[k][i].is })); last.when = when; return last; }
      list = [...list, step].slice(-MOST); at = list.length; return step;
    },
    back() { return at > 0 ? list[--at] : null; }, forth() { return at < list.length ? list[at++] : null; },
    // takes one step out of the line, to be undone by itself → false when it is not in force (undone already)
    drop(step) { const i = list.indexOf(step); if (i < 0 || i >= at) return false; list = list.filter((s) => s !== step); at -= 1; return true; },
    // a record that was deleted came back under another id
    renamed(old, id) {
      const own = (r) => (r && r.id === old ? { ...r, id } : r), uses = (r) => (r?.road_ids?.includes?.(old) ? { ...r, road_ids: r.road_ids.split(old).join(id) } : r), both = (c) => ({ id: c.id === old ? id : c.id, was: uses(own(c.was)), is: uses(own(c.is)) });
      list.forEach((s) => { s.roads = s.roads.map(both); s.routes = s.routes.map(both); });
    },
  };
  return api;
}
