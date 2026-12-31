import wheelTurn, { turnBy, wheelOn } from '@/lib/wheelTurn';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSaver } from '@/lib/saveHub';
import { TOWN_M } from '@/lib/landscape/settlement';
import { placeKind, standsOn } from '@/lib/landscape/places3d';
import { shellMap } from '@/lib/landscape/houseShells';
import { drawBuilding, footprint, readyFor } from '@/lib/landscape/buildingArt';
import { parseLook } from '@/lib/landscape/planBuilding';
import { HOUSE_WAY, nextLook } from '@/components/map/HousePicker';
import { useOwnVersion } from '@/hooks/useOwnHouses';
import { isHousePin } from '@/lib/housePins';
import { fillTown } from '@/lib/town/fillTown';
import { drawnAgain, realTown } from '@/lib/town/realHouses';

const UNIT = 1 / TOWN_M; // map units to a metre
const read = () => { try { return JSON.parse(localStorage.getItem('gol-map3d-houses')) || {}; } catch { return {}; } };
const parsed = (s) => { try { return JSON.parse(s) || {}; } catch { return {}; } };
const tidy = (l) => { const n = { ...l }; for (const k of Object.keys(n)) if (!n[k]) delete n[k]; return n; };

// The buildings that stand on a town's map: ready-made houses and floorplans, each one a pin.
//   houses: see usePlaceBorders · onChange([{ id, x, y, building_look }]) · onPlace(map, { x, y })
export default function useTownBuildings({ W, H, pins, maps, houses, onChange, onPlace, render, active, town, setTown, map: place, kind }) { // town(): its streets and the rest, as they are now · setTown(town, mapId): keeps a changed one, false when another map is open by now
  const saved = useOwnVersion(), mapId = place?.id, byId = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);
  const list = useMemo(() => pins.map((pin) => { const map = standsOn(pin, byId); return map && placeKind(map) === 'floorplan' ? { pin, map } : null; }).filter(Boolean), [pins, byId, saved]);
  const [house, setHouseRaw] = useState(null), [plan, setPlan] = useState(null), [way, setWay] = useState(() => ({ ...HOUSE_WAY, ...read() })), [chosen, setChosen] = useState(null);
  const over = useRef(new Map()), drag = useRef(null), at = useRef(null), next = useRef(null), waiting = useRef(null), turning = useRef(null), planTurn = useRef(0); turning.current ||= wheelTurn(); const onOne = useRef(null); onOne.current ||= wheelOn(); // over: how something looks while it is being changed
  const past = useRef({ list: [], at: 0 }), ids = useRef(new Map()), [, tick] = useState(0), told = () => tick((n) => n + 1);
  const now = (pin) => ({ ...pin, ...over.current.get(pin.id) }), real = (id) => { let k = id; while (ids.current.has(k)) k = ids.current.get(k); return k; };
  const setHouse = (k) => { setPlan(null); setChosen(null); setHouseRaw(k); next.current = k && nextLook(k, way); render(); };
  const changeWay = (patch) => { const n = { ...way, ...patch }; setWay(n); try { localStorage.setItem('gol-map3d-houses', JSON.stringify(n)); } catch { /* storage unavailable */ } if (house) next.current = nextLook(house, n); render(); };
  const placing = house || plan, again = useRef(render); again.current = render;
  useEffect(() => { let live = true; readyFor([...list.map((q) => q.map), house && shellMap(house), plan]).then((yes) => { if (yes && live) again.current(); }); return () => { live = false; }; }, [list, house, plan]);

  // what was done, to undo: { undo, redo }, each a function
  const did = (e) => { const h = past.current; h.list = [...h.list.slice(0, h.at), e].slice(-60); h.at = h.list.length; told(); };
  const step = async (way2) => { flush(); const h = past.current, e = h.list[way2 < 0 ? h.at - 1 : h.at]; if (!e || h.busy) return; h.busy = true; h.at += way2; told(); setChosen(null); try { await (way2 < 0 ? e.undo() : e.redo()); } finally { h.busy = false; } };
  const change = (before, after) => { const go = (l) => onChange(l.map((q) => ({ ...q, id: real(q.id) }))); go(after); did({ undo: () => go(before), redo: () => go(after) }); };
  const addHouse = (v) => {
    let id = null; const add = async () => { const was = id, p = await houses.add(v); if (!p) return; if (was) ids.current.set(was, p.id); id = p.id; }, first = add();
    did({ undo: async () => { await first; if (id) await houses.remove([{ id: real(id) }]); }, redo: add });
  };
  const flush = () => { const q = waiting.current; if (!q) return; clearTimeout(q.t); waiting.current = null; change([q.before], [q.after]); };

  useSaver({ busy: () => !!waiting.current, flush });
  const spot = (x, y) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))];
  const hitAt = (x, y) => { for (let i = list.length - 1; i >= 0; i--) { const { pin, map } = list[i], p = now(pin), l = parseLook(p.building_look), f = footprint(map, l), a = (-l.turn * Math.PI) / 180, dx = x - p.x, dy = y - p.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(u) < (f.width * UNIT) / 2 + 2 && Math.abs(v) < (f.depth * UNIT) / 2 + 2) return list[i]; } return null; };
  const one = list.find((q) => q.pin.id === chosen) || null;

  const draw = (ctx) => {
    for (const { pin, map } of [...list].sort((a, b) => now(a.pin).y - now(b.pin).y)) { const p = now(pin); drawBuilding(ctx, map, p.building_look, p.x, p.y, UNIT); }
    if (!active) return;
    if (one) { const p = now(one.pin), l = parseLook(p.building_look), f = footprint(one.map, l), w = f.width * UNIT + 8, d = f.depth * UNIT + 8; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((l.turn * Math.PI) / 180); ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd166'; ctx.strokeRect(-w / 2, -d / 2, w, d); ctx.restore(); }
    if (placing && at.current) drawBuilding(ctx, house ? shellMap(house) : plan, house ? next.current : planTurn.current ? { turn: planTurn.current } : null, at.current[0], at.current[1], UNIT, { alpha: 0.7 });
  };
  const down = async (x, y) => {
    if (house) { addHouse({ x, y, look: tidy(next.current) }); next.current = nextLook(house, way); render(); return; }
    if (plan) { const m = plan; setPlan(null); const turn = planTurn.current, pin = await onPlace(m, { x, y }); if (pin && turn) onChange([{ id: pin.id, building_look: JSON.stringify({ ...parsed(pin.building_look), turn }) }]); if (pin) setChosen(pin.id); return; }
    flush(); const hit = hitAt(x, y); setChosen(hit?.pin.id || null); if (hit && !hit.pin.id.startsWith('tmp-')) drag.current = { pin: hit.pin, dx: hit.pin.x - x, dy: hit.pin.y - y, x, y, moved: false }; render();
  };
  const move = (x, y) => {
    at.current = [x, y]; const d = drag.current; if (d) { if (!d.moved && Math.hypot(x - d.x, y - d.y) < 3) return; d.moved = true; const [a, b] = spot(x + d.dx, y + d.dy); over.current.set(d.pin.id, { ...over.current.get(d.pin.id), x: a, y: b }); }
    if (d || placing) render();
  };
  // the wheel turns the building you are dragging, the one about to be put down, or the chosen one with the pointer (x, y) on it → true when it did
  const wheel = (e, x, y) => {
    const d = drag.current; if (!active) return false;
    if (!d && !placing) { if (!one || one.pin.id.startsWith('tmp-') || !onOne.current(e, () => hitAt(x, y)?.pin.id === chosen)) return false; const by = turning.current(e); if (by) setLook({ turn: turnBy(parseLook(waiting.current?.after.id === chosen ? waiting.current.after.building_look : one.pin.building_look).turn, by) }); return true; }
    const by = turning.current(e); if (!by) return true;
    if (d) { const p = now(d.pin); d.moved = d.spun = true; over.current.set(d.pin.id, { ...over.current.get(d.pin.id), x: p.x, y: p.y, building_look: JSON.stringify(tidy({ ...parseLook(p.building_look), turn: turnBy(parseLook(p.building_look).turn, by) })) }); } else if (house) next.current = { ...next.current, turn: turnBy(next.current?.turn, by) }; else planTurn.current = turnBy(planTurn.current, by);
    render(); return true;
  };
  const up = () => { const d = drag.current; drag.current = null; if (!d?.moved) return; const { x, y, building_look } = now(d.pin); over.current.delete(d.pin.id); change([{ id: d.pin.id, x: d.pin.x, y: d.pin.y, ...(d.spun ? { building_look: d.pin.building_look || '' } : {}) }], [{ id: d.pin.id, x, y, ...(d.spun ? { building_look } : {}) }]); };
  const leave = () => { at.current = null; if (placing) render(); };
  // turn, size and colours are kept once you stop for a moment
  const setLook = (patch) => {
    if (!one || one.pin.id.startsWith('tmp-')) return; const id = one.pin.id, look = JSON.stringify(tidy({ ...parseLook(waiting.current?.after.building_look ?? one.pin.building_look), ...patch })), q = waiting.current?.after.id === id ? waiting.current : { before: { id, building_look: one.pin.building_look || '' } }; clearTimeout(q.t);
    q.after = { id, building_look: look }; q.t = setTimeout(flush, 500); waiting.current = q; onChange([{ id, building_look: look }], { quiet: true }); told();
  };
  const remove = (q = one) => { if (!q) return; flush(); setChosen(null); const { pin } = q, look = parseLook(pin.building_look); if (!isHousePin(pin)) return; let id = pin.id; const add = async () => { const p = await houses.add({ x: pin.x, y: pin.y, look: tidy(look) }); if (p) { ids.current.set(id, p.id); id = p.id; } }; houses.remove([pin]); did({ undo: add, redo: () => houses.remove([{ id: real(id) }]) }); };
  // many at once: along the streets, or all of them away again. Each is one step to undo.
  const last = useRef(null);
  const many = (v) => { let ids = null; const add = async () => { const was = ids, l = await houses.addMany(v, mapId); if (!l) return false; if (was) was.forEach((id, i) => ids2(id, l[i].id)); ids = l.map((p) => p.id); return true; }; return { add, away: () => ids && houses.remove(ids.map((id) => ({ id: real(id) }))) }; }, ids2 = (a, b) => ids.current.set(real(a), b);
  const fill = async (way2, again = false) => {
    flush(); setChosen(null); let gone = []; if (again && last.current && past.current.list[past.current.at - 1] === last.current.step) { gone = last.current.spots; await step(-1); }
    const taken = list.map(({ pin, map }) => { const p = now(pin), l = parseLook(p.building_look), f = footprint(map, l); return { x: p.x, y: p.y, w: f.width * UNIT, d: f.depth * UNIT, a: (l.turn * Math.PI) / 180, shell: map.shell }; }).filter((q) => !gone.some((g) => g.x === q.x && g.y === q.y));
    const v = fillTown({ doc: town(), W, H, taken, unit: UNIT, seed: Math.random(), ...way2 }); if (!v.length) return 0; const m = many(v); if (!await m.add()) return null; did({ undo: m.away, redo: m.add }); last.current = { step: past.current.list[past.current.at - 1], spots: v }; return v.length;
  };
  // The houses that are only drawn become real ones. One step to undo, like the rest.
  const makeReal = async () => {
    flush(); setChosen(null); const had = list, from = place; let before = town(), v = realTown(from, kind, before, had), after = v.doc; if (!v.houses.length && !v.roads && !v.blank) return null; const hues = await houses.huesOf(from.id).catch(() => null); if (hues) v.houses.forEach((h) => Object.assign(h.look, hues)); const m = v.houses.length ? many(v.houses) : null;
    const go = async () => {
      if (m && !await m.add()) return false; const now = town(); if (now !== before || !after) { before = now; after = realTown(from, kind, now, had).doc; } // (something was drawn meanwhile)
      if (setTown(after, from.id) !== false) return true; await m?.away(); return false;
    };
    if (!await go()) return null; did({ undo: async () => { const now = town(); before = drawnAgain(now, before, after); if (now !== after) after = null; if (setTown(before, from.id) !== false) await m?.away(); }, redo: go }); return { houses: v.houses.length, roads: v.roads, kept: v.kept };
  };
  const clear = () => { flush(); setChosen(null); const mine = list.filter((q) => isHousePin(q.pin) && !q.pin.id.startsWith('tmp-')).map((q) => q.pin); if (!mine.length) return; let was = mine.map((p) => p.id); const v = mine.map((p) => ({ x: p.x, y: p.y, look: tidy(parseLook(p.building_look)) })); houses.remove(mine); did({ undo: async () => { const l = await houses.addMany(v, mapId); if (l) { was.forEach((id, i) => ids2(id, l[i].id)); was = l.map((p) => p.id); } }, redo: () => houses.remove(was.map((id) => ({ id: real(id) }))) }); };
  const key = (e) => {
    const k = e.key.toLowerCase(), turn = k === 'q' ? -15 : k === 'e' || k === 'r' ? 15 : 0, mod = e.metaKey || e.ctrlKey;
    if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); step(k === 'y' || e.shiftKey ? 1 : -1); return; } if (mod || e.altKey) return;
    if (k === 'escape') { if (placing) { setHouse(null); setPlan(null); } else setChosen(null); return; }
    if (turn) { if (house) changeWay({ anyTurn: false, turn: (way.turn + turn + 360) % 360 }); else if (one) setLook({ turn: (parseLook(waiting.current?.after.building_look ?? one.pin.building_look).turn + turn + 360) % 360 }); return; }
    const go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (go && one) { e.preventDefault(); const f = e.shiftKey ? 20 : 2, [x, y] = spot(one.pin.x + go[0] * f, one.pin.y + go[1] * f); change([{ id: one.pin.id, x: one.pin.x, y: one.pin.y }], [{ id: one.pin.id, x, y }]); }
    if ((k === 'delete' || k === 'backspace') && one) { e.preventDefault(); remove(); }
  };
  return { list, one, chosen, setChosen, house, setHouse, plan, setPlan: (m) => { planTurn.current = 0; setHouseRaw(null); setChosen(null); setPlan(m); }, way, changeWay, placing, draw, down, move, up, wheel, leave, key, setLook, remove, step, fill, clear, makeReal, shells: list.filter((q) => q.map.shell).length, canRefill: !!last.current && past.current.list[past.current.at - 1] === last.current.step, canUndo: past.current.at > 0, canRedo: past.current.at < past.current.list.length };
}
