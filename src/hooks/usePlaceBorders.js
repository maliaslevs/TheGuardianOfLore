import { createElement, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { confirmDialog } from '@/lib/dialogs';
import { borderPlan, unborderMoves } from '@/lib/placeBorders';
import { KIND_WORD, lookInside, placeKind, townSpots } from '@/lib/landscape/places3d';
import { TOWN_M } from '@/lib/landscape/settlement';
import { growTown, onMapOnly, roomier, shiftTown } from '@/lib/town/growTown';
import { lifeOf } from '@/lib/life/keep';
import { houseShell, shellOn, shellPlan } from '@/lib/landscape/houseShells';
import { parseLook } from '@/lib/landscape/planBuilding';
import { HUE_KEYS, joinBoats } from '@/lib/landscape/parts';
import { serializePlan } from '@/lib/floorplan';
import { boatLabel, carryAboard, insideName, lookAboard, makeInside } from '@/lib/boats';
import { ownPlan } from '@/lib/savedHouses';
import { askSaveHouse } from '@/lib/saveHouseDialog';
import { wallOf } from '@/lib/town/townWall';
import { parseTownDoc, serializeTownDoc, townEdge } from '@/lib/town/townDoc';
import { drawnAgain, realTown, sunkTown } from '@/lib/town/realHouses';
import { standsOn } from '@/lib/landscape/places3d';

const inBatches = async (entity, list) => { for (let i = 0; i < list.length; i += 400) await entity.bulkUpdate(list.slice(i, i + 400)); }; // (500 at most in one go)
const dropPins = async (ids) => { if (ids.length < 4) await Promise.all(ids.map((id) => base44.entities.MapPin.delete(id))); else for (let i = 0; i < ids.length; i += 100) await base44.entities.MapPin.deleteMany({ id: { $in: ids.slice(i, i + 100) } }); };
const wrong = (title, err, description = 'Please try again in a moment.') => { console.error(err); toast({ title, description, variant: 'destructive' }); };

// Ready-made houses, and borders that make a hamlet, town or city of what stands inside them.
//   metres: how many metres one unit of the open map is
export default function usePlaceBorders({ worldId, map, setMaps, setPins, setWorldPins, eraId, metres, metric, universeId, onMade }) { // onMade(pin, map): a place was made on this map
  const both = (f) => { setPins(f); setWorldPins(f); }, count = useRef(0);
  const era = eraId ? { founded_era_id: eraId } : {};

  // A house shows at once and is saved behind it. mapId: a town's own map, when it is put down inside its border.
  const addHouse = async ({ x, y, look, mapId = map.id }) => {
    const id = `tmp-${Date.now()}-${count.current++}`, fields = { map_id: mapId, world_id: worldId, x, y, label: '', building_look: JSON.stringify(look), ...era }, here = mapId === map.id;
    const add = (p) => { if (here) setPins((l) => [...l, p]); setWorldPins((l) => [...l, p]); }; add({ id, ...fields });
    try {
      const pin = await base44.entities.MapPin.create(fields), swap = (l) => (l.some((p) => p.id === id) ? l.map((p) => (p.id === id ? pin : p)) : l); both(swap); return pin;
    } catch (err) { both((l) => l.filter((p) => p.id !== id)); wrong('The house was not placed', err); return null; }
  };
  // What was put down while walking about on the 3D map (see landscape/outdoorDecor.js): one pin for each spot. look: '' takes it away. → its id, or null
  const decorate = async ({ id, x, y, look }) => {
    if (!look) { if (id) { await base44.entities.MapPin.delete(id).catch((err) => { if ((err?.status || err?.response?.status) !== 404) throw err; }); both((l) => l.filter((p) => p.id !== id)); } return null; }
    if (!id) { const pin = await base44.entities.MapPin.create({ map_id: map.id, world_id: worldId, x, y, label: '', building_look: look, ...era }); both((l) => [...l, { ...pin, building_look: look }]); return pin.id; }
    const back = await base44.entities.MapPin.update(id, { building_look: look }); if (back && 'id' in back && back.building_look !== look) throw new Error('building_look not kept'); both((l) => l.map((p) => (p.id === id ? { ...p, building_look: look } : p))); return id;
  };
  // Many at once, on one map: [{ x, y, look }] → their pins, in the same order, or null
  const addMany = async (list, mapId) => {
    const t = Date.now(), fields = list.map(({ x, y, look }) => ({ map_id: mapId, world_id: worldId, x, y, label: '', building_look: JSON.stringify(look), ...era })), tmp = fields.map((f) => ({ id: `tmp-${t}-${count.current++}`, ...f })), ids = new Set(tmp.map((p) => p.id)), made = [], here = mapId === map.id;
    if (here) setPins((l) => [...l, ...tmp]); setWorldPins((l) => [...l, ...tmp]);
    try {
      for (let i = 0; i < fields.length; i += 200) made.push(...await base44.entities.MapPin.bulkCreate(fields.slice(i, i + 200)));
      const left = [...made], pins = tmp.map((p) => { const k = left.findIndex((q) => q.x === p.x && q.y === p.y); return k < 0 ? null : left.splice(k, 1)[0]; }); if (pins.some((p) => !p)) throw new Error('not every house came back');
      const by = new Map(tmp.map((p, i) => [p.id, pins[i]])); both((l) => l.map((p) => by.get(p.id) || p)); return pins;
    } catch (err) { both((l) => l.filter((p) => !ids.has(p.id))); if (made.length) await dropPins(made.map((p) => p.id)).catch((e) => console.error(e)); wrong('The houses were not placed', err); return null; }
  };
  const removeHouses = async (list) => {
    const ids = new Set(list.map((p) => p.id)); both((l) => l.filter((p) => !ids.has(p.id)));
    try { await dropPins(list.map((p) => p.id)); return true; }
    catch (err) { const back = await base44.entities.MapPin.filter({ world_id: worldId }).catch(() => null); if (back) { setWorldPins(back); setPins(back.filter((p) => p.map_id === map.id)); } wrong('Not every house was removed', err); return false; }
  };
  // A ready-made house becomes a floorplan of its own, the same shape as its outside. furnish: with furniture in its rooms
  const houseToPlan = async (pin, name, furnish = false) => {
    const key = shellOn(pin), s = houseShell(key); if (!s) return null; let made = null;
    try {
      const { plan, building_type } = s.own ? ownPlan(key, universeId) : shellPlan(key, metric, furnish), { shell, ...look } = parseLook(pin.building_look); // eslint-disable-line no-unused-vars
      for (const k of Object.keys(look)) if (!look[k]) delete look[k]; for (const k of HUE_KEYS) if (!look[k] && s[k]) look[k] = s[k]; const boats = joinBoats(s.boats, look.boats); if (boats) look.boats = boats; const aboard = carryAboard(look.aboard, plan); if (aboard) look.aboard = aboard; else delete look.aboard;
      made = await base44.entities.WorldMap.create({ world_id: worldId, name: name || s.label, scale_type: 'interior', map_kind: 'floorplan', building_type, parent_map_id: pin.map_id, width: 800, height: 600, on_globe: false, canvas_data: serializePlan(plan) });
      const patch = { linked_map_id: made.id, label: made.name, building_look: JSON.stringify(look) }; await base44.entities.MapPin.update(pin.id, patch);
      setMaps((l) => [...l, made]); both((l) => l.map((p) => (p.id === pin.id ? { ...p, ...patch } : p))); return made;
    } catch (err) { if (made) base44.entities.WorldMap.delete(made.id).catch(() => {}); wrong('The floorplan was not made', err); return null; }
  };

  // What is inside a boat (see lib/boats.js). choice: { map: a floorplan there is already } or { key, size } of a new one → that floorplan, or null
  const boatInside = async (pin, boat, choice, maps, called = boatLabel('boat')) => {
    let made = null;
    try {
      const to = choice.map || (made = await makeInside({ worldId, on: pin.map_id, choice: choice.key, size: choice.size, metric, name: insideName(called, maps) }));
      const building_look = lookAboard(pin.building_look, boat, to.id), back = await base44.entities.MapPin.update(pin.id, { building_look }); if (back && 'id' in back && back.building_look !== building_look) throw new Error('building_look not kept');
      if (made) setMaps((l) => [...l, made]); both((l) => l.map((p) => (p.id === pin.id ? { ...p, building_look } : p))); return to;
    } catch (err) { if (made) base44.entities.WorldMap.delete(made.id).catch(() => {}); wrong('You could not go aboard', err); return null; }
  };

  // ring: the border on the open map · inside: the pins of the buildings in it
  const makePlace = async ({ name, kind, ring, inside }) => {
    const plan = borderPlan(ring, inside, metres), ids = new Set(inside.map((p) => p.id)); let made = null, pin = null, moved = false;
    try {
      made = await base44.entities.WorldMap.create({ world_id: worldId, name, scale_type: 'town', map_kind: kind, parent_map_id: map.id, on_globe: false, seed: Math.random().toString(36).substring(7), ...(map.map_theme ? { map_theme: map.map_theme } : {}), ...plan.map });
      pin = await base44.entities.MapPin.create({ map_id: map.id, world_id: worldId, ...plan.pin, label: name, linked_map_id: made.id, ...era });
      const moves = plan.moves.map((q) => ({ ...q, map_id: made.id })); if (moves.length) { moved = true; await inBatches(base44.entities.MapPin, moves); }
      const plans = [...new Set(inside.map((p) => p.linked_map_id).filter(Boolean))]; if (plans.length) await base44.entities.WorldMap.bulkUpdate(plans.map((id) => ({ id, parent_map_id: made.id, parent_rect: '' })));
      const by = new Map(moves.map((q) => [q.id, q])), now = inside.map((p) => ({ ...p, ...by.get(p.id) }));
      setMaps((l) => [...l.map((m) => (plans.includes(m.id) ? { ...m, parent_map_id: made.id, parent_rect: '' } : m)), made]);
      setWorldPins((l) => [...l.filter((p) => !ids.has(p.id)), ...now, pin]); setPins((l) => [...l.filter((p) => !ids.has(p.id)), pin]);
      toast({ title: `${name} is on the map`, description: `${inside.length ? `The ${inside.length === 1 ? 'building' : `${inside.length} buildings`} inside its border belong${inside.length === 1 ? 's' : ''} to it now.` : 'Put houses inside its border and they belong to it.'} Open its map to paint its streets.` });
      onMade?.(pin, made); return pin;
    } catch (err) { // everything back as it was
      if (moved) await inBatches(base44.entities.MapPin, inside.map((p) => ({ id: p.id, map_id: map.id, x: p.x, y: p.y }))).catch((e) => console.error(e));
      await Promise.all([pin && base44.entities.MapPin.delete(pin.id), made && base44.entities.WorldMap.delete(made.id)].filter(Boolean)).catch((e) => console.error(e));
      wrong(`${KIND_WORD[kind][0].toUpperCase()}${KIND_WORD[kind].slice(1)} not made`, err, 'The buildings are where they were. Please try again.'); return null;
    }
  };
  // A place that stands on the open map gets a border, or another one. ring: its corners on the open map · at: the spot of its own map
  // that stands on its pin · wall: see townWall.js, or null · joins: the pins of the buildings on the land that belong to it from now on
  const drawBorder = async (pin, town, { ring, at, wall, joins = [] }) => {
    const E = base44.entities, spots = townSpots(pin, at, metres), done = []; // done: how to put back what was changed so far
    try {
      const fresh = await E.WorldMap.get(town.id), before = parseTownDoc(fresh.canvas_data, fresh.seed || fresh.id); if (fresh.drawing_missing || town.drawing_missing) throw new Error('its drawing could not be read');
      const cut = !!fresh.heightmap_url, raw = ring.map((p) => spots.into(...p)), { width, height, dx, dy } = growTown(fresh, raw, cut), { wall: _w, ring: _r, ...rest } = before; // eslint-disable-line no-unused-vars
      const doc = shiftTown({ ...rest, edge: (cut ? onMapOnly(fresh, raw) : raw).map((p) => p.map(Math.round)), at, ...(wall?.kind ? { wall } : {}) }, dx, dy), patch = { canvas_data: serializeTownDoc(doc), width, height };
      const mine = dx || dy ? await E.MapPin.filter({ map_id: town.id }) : [], r3 = (n) => Math.round(n * 1000) / 1000;
      const moves = joins.map((p) => { const [x, y] = spots.into(p.x, p.y); return { id: p.id, map_id: town.id, x: r3(x + dx), y: r3(y + dy), building_look: JSON.stringify(lookInside(p.building_look, spots)) }; }), shifts = mine.map((p) => ({ id: p.id, x: p.x + dx, y: p.y + dy }));
      done.push(() => E.WorldMap.update(town.id, { canvas_data: fresh.canvas_data || '', width: fresh.width || 800, height: fresh.height || 600 })); const back = await E.WorldMap.update(town.id, patch);
      if (shifts.length) { done.push(() => inBatches(E.MapPin, mine.map((p) => ({ id: p.id, x: p.x, y: p.y })))); await inBatches(E.MapPin, shifts); }
      if (moves.length) { done.push(() => inBatches(E.MapPin, joins.map((p) => ({ id: p.id, map_id: map.id, x: p.x, y: p.y, building_look: p.building_look || '' })))); await inBatches(E.MapPin, moves); }
      const plans = [...new Set(joins.map((p) => p.linked_map_id).filter(Boolean))]; if (plans.length) await E.WorldMap.bulkUpdate(plans.map((id) => ({ id, parent_map_id: town.id, parent_rect: '' })));
      if (dx || dy) { const life = lifeOf(town.id); life.feed(fresh.life || '', (text) => E.WorldMap.update(town.id, { life: text })); life.shift(dx * TOWN_M, dy * TOWN_M); }
      const now = new Map([...shifts, ...moves].map((q) => [q.id, q])), gone = new Set(moves.map((q) => q.id)), put = (l) => l.map((p) => (now.has(p.id) ? { ...p, ...now.get(p.id) } : p));
      setMaps((l) => l.map((m) => (m.id === town.id ? { ...m, ...patch, ...(back?.updated_date ? { updated_date: back.updated_date } : {}) } : plans.includes(m.id) ? { ...m, parent_map_id: town.id, parent_rect: '' } : m)));
      setWorldPins(put); setPins((l) => put(l).filter((p) => !gone.has(p.id)));
      return { grew: width !== (fresh.width || 800) || height !== (fresh.height || 600), kept: !cut || raw.every((p, i) => p.every((v, k) => Math.abs(v - onMapOnly(fresh, raw)[i][k]) < 1)) };
    } catch (err) {
      let safe = true; for (const f of done.reverse()) await f().catch((e) => { safe = false; console.error(e); });
      wrong('The border was not saved', err, safe ? 'Everything is where it was, and your line is still here. Please try again.' : 'Please reload the page and look before trying again.'); return null;
    }
  };
  // More room round a town, on its own map. Nothing on it changes, and nothing moves where it stands on the land. → what changed of its map, or null
  const widen = async (town) => {
    const E = base44.entities, done = [];
    try {
      const fresh = await E.WorldMap.get(town.id), big = !fresh.drawing_missing && roomier(fresh); if (!big) throw new Error('this map cannot grow'); const { by } = big, patch = { canvas_data: serializeTownDoc(shiftTown(parseTownDoc(fresh.canvas_data, fresh.seed || fresh.id), by, by)), width: big.width, height: big.height };
      const mine = await E.MapPin.filter({ map_id: town.id }), to = (l) => l.map((p) => ({ id: p.id, x: p.x + by, y: p.y + by })), from = (l) => l.map((p) => ({ id: p.id, x: p.x, y: p.y }));
      done.push(() => E.WorldMap.update(town.id, { canvas_data: fresh.canvas_data || '', width: fresh.width || 800, height: fresh.height || 600 })); await E.WorldMap.update(town.id, patch);
      if (mine.length) { done.push(() => inBatches(E.MapPin, from(mine))); await inBatches(E.MapPin, to(mine)); }
      const life = lifeOf(town.id); life.feed(fresh.life || '', (text) => E.WorldMap.update(town.id, { life: text })); life.shift(by * TOWN_M, by * TOWN_M);
      const now = new Map(to(mine).map((q) => [q.id, q])); both((l) => l.map((p) => (now.has(p.id) ? { ...p, ...now.get(p.id) } : p))); setMaps((l) => l.map((m) => (m.id === town.id ? { ...m, ...patch } : m))); return patch;
    } catch (err) {
      let safe = true; for (const f of done.reverse()) await f().catch((e) => { safe = false; console.error(e); });
      wrong('The map was not made larger', err, safe ? 'Everything is where it was. Please try again.' : 'Please reload the page and look before trying again.'); return null;
    }
  };
  // A building moved to a spot inside a border belongs to that place from then on. host: see placeAt
  const joinPlace = async (pin, host, look) => {
    const patch = { map_id: host.map.id, x: host.x, y: host.y, building_look: JSON.stringify(look) };
    try {
      await base44.entities.MapPin.update(pin.id, patch); setPins((l) => l.filter((p) => p.id !== pin.id)); setWorldPins((l) => [...l.filter((p) => p.id !== pin.id), { ...pin, ...patch }]);
      if (pin.linked_map_id) { await base44.entities.WorldMap.update(pin.linked_map_id, { parent_map_id: host.map.id, parent_rect: '' }); setMaps((l) => l.map((m) => (m.id === pin.linked_map_id ? { ...m, parent_map_id: host.map.id, parent_rect: '' } : m))); }
      return true;
    } catch (err) { wrong('It was not moved', err); setPins((l) => l.map((p) => (p.id === pin.id ? { ...pin } : p))); return false; }
  };
  // …and one moved out of its border stands on the land again: at x, y on the open map
  const leavePlace = async (pin, { x, y, look }) => {
    const patch = { map_id: map.id, x, y, building_look: JSON.stringify(look) }, now = { ...pin, ...patch };
    try {
      await base44.entities.MapPin.update(pin.id, patch); both((l) => [...l.filter((p) => p.id !== pin.id), now]);
      if (pin.linked_map_id) { await base44.entities.WorldMap.update(pin.linked_map_id, { parent_map_id: map.id, parent_rect: '' }); setMaps((l) => l.map((m) => (m.id === pin.linked_map_id ? { ...m, parent_map_id: map.id, parent_rect: '' } : m))); }
      return true;
    } catch (err) { wrong('It was not moved', err); return false; }
  };
  // the colours and materials a whole town was given where it stands: its houses keep them when they become real
  const huesOf = async (mapId) => { const l = (await base44.entities.MapPin.filter({ linked_map_id: mapId })).map((p) => parseLook(p.building_look)).find((q) => [...HUE_KEYS, 'wm', 'rm'].some((k) => q[k])); return l ? Object.fromEntries([...HUE_KEYS, 'wm', 'rm'].filter((k) => l[k]).map((k) => [k, l[k]])) : null; };
  // The houses that are only drawn on a town's map become real ones, while it stands on the open map.
  // sea: how it is built where it lies under the sea; there they stay part of the drawing, drawn as they are down there
  const makeReal = async (town, kind, maps, sea = null) => {
    if (!town || town.drawing_missing) return false; let pins = null; const keep = async (doc) => { const canvas_data = serializeTownDoc(doc); await base44.entities.WorldMap.update(town.id, { canvas_data }); setMaps((l) => l.map((m) => (m.id === town.id ? { ...m, canvas_data } : m))); };
    try {
      const fresh = await base44.entities.WorldMap.get(town.id), now = { ...town, canvas_data: fresh.canvas_data }, byId = new Map(maps.map((m) => [m.id, m])), there = (await base44.entities.MapPin.filter({ map_id: town.id })).map((pin) => ({ pin, map: standsOn(pin, byId) })).filter((q) => q.map && placeKind(q.map) === 'floorplan'), before = parseTownDoc(now.canvas_data, now.seed || now.id), v = sea ? sunkTown(now, kind, before, sea, there) : realTown(now, kind, before, there), hues = sea ? null : await huesOf(town.id); if (hues) v.houses.forEach((h) => Object.assign(h.look, hues));
      if (v.houses.length) { pins = await addMany(v.houses, town.id); if (!pins) return false; } await keep(v.doc); const kept = serializeTownDoc(v.doc);
      const back = async () => { try { const m = await base44.entities.WorldMap.get(town.id), cur = parseTownDoc(m.canvas_data, m.seed || m.id); await keep(m.canvas_data === kept ? before : drawnAgain(cur, before, v.doc)); if (pins) await removeHouses(pins); } catch (err) { wrong('It was not put back', err); } };
      if (sea) { toast({ duration: 20000, title: `${town.name} is yours to change`, description: 'Its houses, corals and lanes are on its map now. Open it to move or add some, under Undersea, Merfolk and Atlantis.', action: createElement(ToastAction, { altText: 'Put it back as it was', onClick: back }, 'Undo') }); return true; }
      toast({ duration: 20000, title: `${v.houses.length} ${v.houses.length === 1 ? 'house' : 'houses'} in ${town.name} made real`, description: `Click one to choose it.${v.kept ? ` ${v.kept} other ${v.kept === 1 ? 'thing stays' : 'things stay'} part of the drawing.` : ''}`, action: createElement(ToastAction, { altText: 'Put it back as it was', onClick: back }, 'Undo') }); return true;
    } catch (err) { if (pins) await removeHouses(pins); wrong('The houses were not made', err, `${town.name} is as it was. Please try again.`); return false; }
  };
  // What stands on a place's border, or nothing: { kind, tall, hue } (see townWall.js), null for only its line
  const setWall = async (town, wall) => {
    const put = async (w) => { const fresh = await base44.entities.WorldMap.get(town.id), doc = parseTownDoc(fresh.canvas_data, fresh.seed || fresh.id), { wall: was, ...rest } = doc, canvas_data = serializeTownDoc(w ? { ...rest, wall: w } : rest); await base44.entities.WorldMap.update(town.id, { canvas_data }); setMaps((l) => l.map((m) => (m.id === town.id ? { ...m, canvas_data } : m))); return was || null; };
    try { const was = await put(wall), { dismiss } = toast({ title: wall?.kind && wall.kind !== 'none' ? 'The wall stands' : 'The wall is gone', description: `Only what stands round ${town.name} changed.`, action: createElement(ToastAction, { altText: 'Put it back as it was', onClick: () => { dismiss(); put(was).catch((err) => wrong('It was not put back', err)); } }, 'Undo') }); return true; } catch (err) { wrong('That was not saved', err); return false; }
  };
  // The other way round: its buildings stand on the land again, by themselves.
  const dissolvePlace = async (pin, town) => {
    let back = null; // puts everything where it was, as long as the place itself still stands
    const e = townEdge(town); if (!e) return false; const doc = parseTownDoc(town.canvas_data, town.id), drawn = doc.strokes.length + doc.stamps.length + (doc.streets?.length || 0) > 0 || !!wallOf(doc);
    try {
      const mine = await base44.entities.MapPin.filter({ map_id: town.id }), elsewhere = (await base44.entities.MapPin.filter({ linked_map_id: town.id })).filter((p) => p.id !== pin.id);
      if (elsewhere.length) { toast({ title: `${town.name} also stands somewhere else`, description: 'Remove it from there first, then take its border away here.' }); return false; }
      if (!await confirmDialog({ title: `Take the border of “${town.name}” away?`, message: `${mine.length ? `Its ${mine.length === 1 ? 'building stays' : `${mine.length} buildings and pins stay`} where ${mine.length === 1 ? 'it stands' : 'they stand'} on the land.` : 'Nothing stands inside it.'} ${drawn ? 'The streets, paint and elements drawn on its own map are deleted with it.' : 'Its own map is deleted.'}${pin.lore_entry_id ? ' Its lore card is kept.' : ''} This can’t be undone.`, confirmLabel: 'Take it away', danger: true })) return false;
      const places = mine.filter((p) => p.linked_map_id || shellOn(p)), at = new Map(unborderMoves(pin, e.at, metres, mine).map((q) => [q.id, q])), moves = mine.map((p) => { const { building_look, ...q } = at.get(p.id); return { ...q, map_id: map.id, ...(places.includes(p) ? { building_look } : {}) }; });
      const inside = (await base44.entities.WorldMap.filter({ parent_map_id: town.id })).map((m) => m.id);
      back = async () => { await inBatches(base44.entities.MapPin, mine.map((p) => ({ id: p.id, map_id: town.id, x: p.x, y: p.y, building_look: p.building_look || '' }))); if (inside.length) await base44.entities.WorldMap.bulkUpdate(inside.map((id) => ({ id, parent_map_id: town.id }))); };
      await inBatches(base44.entities.MapPin, moves); if (inside.length) await base44.entities.WorldMap.bulkUpdate(inside.map((id) => ({ id, parent_map_id: map.id, parent_rect: '' })));
      await base44.entities.MapPin.delete(pin.id); back = null; await base44.entities.WorldMap.delete(town.id);
      await Promise.all([['Territory', 'map_id'], ['Road', 'map_id'], ['MapLabel', 'map_id'], ['MapEraLayer', 'map_id'], ['River', 'continent_id']].map(([n, k]) => base44.entities[n].deleteMany({ [k]: town.id }).catch((err) => console.warn(`${n} not tidied`, err))));
      const by = new Map(moves.map((q) => [q.id, q])), now = mine.map((p) => ({ ...p, ...by.get(p.id) }));
      setMaps((l) => l.filter((m) => m.id !== town.id).map((m) => (inside.includes(m.id) ? { ...m, parent_map_id: map.id, parent_rect: '' } : m)));
      setWorldPins((l) => [...l.filter((p) => p.id !== pin.id && !by.has(p.id)), ...now]); setPins((l) => [...l.filter((p) => p.id !== pin.id && !by.has(p.id)), ...now]); return true;
    } catch (err) { let safe = !!back; if (back) await back().catch((e2) => { safe = false; console.error(e2); }); wrong('The border was not taken away', err, safe ? 'Everything is where it was. Please try again.' : 'Please reload the page and look before trying again.'); return false; }
  };
  return { add: addHouse, addMany, decorate, remove: removeHouses, toPlan: houseToPlan, inside: boatInside, border: makePlace, reborder: drawBorder, widen, wall: setWall, unborder: dissolvePlace, join: joinPlace, leave: leavePlace, real: makeReal, huesOf, save: (m, look) => askSaveHouse({ map: m, look, universeId }) };
}
