import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DECK, berthUp, settleDock } from '@/lib/docks';
import { useNavigate } from 'react-router-dom';
import { BookOpen, DoorOpen } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import RoomColours from '@/components/room/RoomColours';
import RoomFrame from '@/components/room/RoomFrame';
import TownLifePanel from '@/components/life/TownLifePanel';
import useIndoorLife from '@/components/life/useIndoorLife';
import { buildingType, FENCE_STYLE, FLOOR_MATERIALS, freeSpot, openingKind, pinBeside, PLAN_FULL, roomFor, sAtT, serializePlan, tAtS, wallSamples } from '@/lib/floorplan';
import { roomFaceAt } from '@/lib/floorplanGeom';
import { isLink, itemName, linkDirs } from '@/lib/floorplanItems';
import { WINDING, footOf } from '@/lib/stairs';
import { chooseDialog } from '@/lib/dialogs';
import { OUTSIDE, SWAYS } from '@/lib/room/design';
import { viewFrom } from '@/lib/room/landView';
import useRoomClock, { adrift } from '@/components/room/useRoomClock';
import { dreamLand } from '@/lib/room/outside';
import { base44 } from '@/api/base44Client';
import { meetsBox } from '@/lib/landscape/craft';
import { INSIDES, aboardOf, insideName, insideOf, isBoat, lookAboard, lower, makeInside, usualInside } from '@/lib/boats';
import { findPlace, seaMap } from '@/lib/room/place';
import { vehicleOf } from '@/lib/vehicles';
import { storeysOf } from '@/lib/room/storeys';
import OpeningsPanel from '@/components/room/OpeningsPanel';
import DoorLinkDialog from '@/components/room/DoorLinkDialog';
import { linkOf } from '@/lib/doorLinks';
import MetreSlider from '@/components/room/MetreSlider';
import FenceSettings from '@/components/room/FenceSettings';
import { FENCES, OUTER_WALLS, fenceHigh, isFence } from '@/lib/fences';
import { CEILINGS, FINISHES, GLASS_COLOURS, PLAN_COLOURS, keptColours, SHAPES, canShape, highOf, lookOf, planDefaults, planDesign, planPresets, shapeOf, stained } from '@/lib/room/planLook';
import { isCaveRoom } from '@/lib/room/cave';
import { createPlanRoom, measureRoom, waysOf, wallFaces } from '@/lib/room/planRoom';
import { ROOF_KEYS, lookOver, roofOver } from '@/lib/room/sharedRoof';
import { farChanged, itemsHere, toDecor, toItems, unknown } from '@/lib/room/planSync';
import { rulersInRoom } from '@/lib/room/rulers';
import { sideOf } from '@/lib/room/surfaces';
import { coatsOf, setCoats } from '@/lib/room/outerWalls';
import { seaLand } from '@/lib/room/sail';
import { createView } from '@/lib/room/views';
import WeatherFields from '@/components/room/WeatherFields';

const field = 'mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const newId = () => Math.random().toString(36).slice(2, 9);
const NONE = [], SIZE = 'plan', ARR = 'arr-'; // ARR: the far end of stairs on another floor, shown here but not kept on this floor
const anyWall = (plan, id) => { for (const f of plan.floors) { const w = f.walls.find((q) => q.id === id); if (w) return w; } return null; };
const LOOK = [...PLAN_COLOURS, ...['finish', 'ceil', 'shape', 'arc', 'turned'].map((k) => [k])]; // what a ready-made look changes; the light, the view and the writing stay
const isArr = (id) => String(id).startsWith(ARR);
const roomName = (r) => r?.name || 'Unnamed room';
const DOORS = { door: 'Door', double: 'Double doors', arch: 'Archway', secret: 'Secret door', gate: 'Gate', none: 'The way' };
// the floor above or below, if there is one
const nextFloor = (plan, floor, to) => plan.floors.filter((f) => (to === 'down' ? f.level < floor.level : f.level > floor.level)).sort((a, b) => (to === 'down' ? b.level - a.level : a.level - b.level))[0] || null;

// One room of a floorplan, to walk about in and furnish. What stands on the
// plan stands here, and everything changed here changes on the plan.
//   sunk: it stands at the bottom of the sea · pin: the pin on the map it was entered by
//   plan: as parsed, edited in place · onPlan(): it changed → false when it won't fit · go(floorId, roomId, from): to another room
//   plot: the building's floorplan, a tab of Edit room (see RoomFrame) · library: the planet's sections, for furniture that opens them · cards: lore cards by id · sky: { bodies, worlds, mapsOf } the planets outside and on the tables, for a universe's own rooms · office: when the planet's control room is in this building, { stations, onAct(station, frame), links, panels } · ask(), librarian: opens the Lore Librarian, and its cloud · leave(): back to the floorplan · toRecords(): to the Akashic Records · stepOut(map, door): onto the 3D map it stands on
export default function PlanRoom({ world, maps, moons, map, plan, floor, room, from, library, cards, onPlan, go, leave, stepOut, cross, onNoGraphics, office = null, toRecords, ask, librarian = null, plot, sky = null, sunk = false, pin = '', boat = '', goAboard = null }) {
  const navigate = useNavigate(), type = buildingType(map.building_type).key, kind = isCaveRoom(floor, room, type) ? 'cave' : type, frame = useRef(null), stay = useRef(false), brush = useRef(false), stood = useRef(null), cover = useRef('');
  const [design, setDesign] = useState(() => lookOver(floor, room, type)), current = useRef(design); current.current = design;
  const [shape, setShape] = useState(0); // the room is built again when this changes
  const [live, setLive] = useState(null);
  const [tick, setTick] = useState(0); // the name or floor changed
  const S = useMemo(() => measureRoom(plan, floor, room.id, type), [plan, floor, room.id, type, shape]);
  const goes = useCallback((it) => linkDirs(it).some((dir) => !!nextFloor(plan, floor, dir)?.rooms.length), [plan, floor]);
  // stairs from the floor below (or above) that come out in this room show here as their other end, to go back by
  const arrivals = useCallback(() => ['down', 'up'].flatMap((dir) => {
    const f2 = nextFloor(plan, floor, dir), want = dir === 'down' ? 'up' : 'down'; if (!f2) return [];
    return (f2.items || []).filter((q) => isLink(q) && linkDirs(q).includes(want) && S.area.inside(...S.at(...footOf(q))) && !(floor.items || []).some((m) => isLink(m) && linkDirs(m).includes(dir) && Math.hypot(m.x - q.x, m.y - q.y) * S.M < 1.5))
      .map((q) => ({ id: `${ARR}${q.id}`, kind: q.kind, x: q.x, y: q.y, w: q.w, h: q.h, rot: q.rot, color: q.color, colors: q.colors, label: q.label, to: dir, d3: q.d3 && { wy: q.d3.wy, tw: q.d3.tw, cw: q.d3.cw, mi: q.d3.mi, rl: q.d3.rl, sm: q.d3.sm } }));
  }), [S, plan, floor]);
  const read = useCallback(() => toDecor(S, [...itemsHere(S, floor.items || []), ...arrivals()], goes, wallFaces(S)), [S, floor, goes, arrivals]);
  const [list, setList] = useState(read), shown = useRef(list); shown.current = list;
  const [readWas, setReadWas] = useState(() => read); if (readWas !== read) { setReadWas(() => read); setList(read()); } // (at once, so a rebuilt room sets out its furniture only once)

  const full = () => toast({ title: 'This floorplan is full', description: 'A building can only hold so much. Take something out, or make another floorplan for the other rooms.', variant: 'destructive' });
  // edit the plan, and take it back if it no longer fits
  const size = useRef(null); // how long the plan was when last written down (so each change writes it down only once)
  const edit = (fn, quiet) => { if (size.current?.plan !== plan) size.current = { plan, n: serializePlan(plan).length }; const before = size.current.n, undo = fn(), text = serializePlan(plan), now = text.length; if (now > PLAN_FULL && now > before) { undo(); if (!quiet) full(); return false; } size.current.n = now; onPlan(text); return true; };
  // the far ends of stairs are changed on the floor they belong to → the floors' things as they become, or null when they can't stand there
  const saveFar = (far) => {
    const was = new Map(shown.current.map((o) => [o.i, o])), put = new Map();
    for (const o of far) {
      const old = was.get(o.i), f2 = old && nextFloor(plan, floor, old.to); if (!f2 || JSON.stringify(old) === JSON.stringify(o)) continue;
      const items = put.get(f2) || f2.items || [], real = items.find((q) => q.id === o.i.slice(ARR.length)); if (!real) continue; const to = farChanged(S, real, old, o), at = (q) => roomFaceAt(f2._faces, footOf(q))?.roomId;
      if (at(to) !== at(real) || !S.area.inside(...S.at(...footOf(to)))) { toast({ title: 'They can’t go there', description: `These stairs stand on ${f2.name}, and there they would be outside their room.` }); return null; }
      put.set(f2, items.map((q) => (q === real ? to : q)));
    }
    return put;
  };
  const saveItems = (next, others = new Map()) => edit(() => {
    const was = floor.items || [], here = itemsHere(S, was), apart = new Set(unknown(here).map((x) => x.id)), known = new Set([...next, ...shown.current].map((o) => o.i)), mine = [...new Map([...here.filter((x) => !apart.has(x.id)), ...was.filter((x) => known.has(x.id))].map((x) => [x.id, x])).values()], ids = new Set(mine.map((x) => x.id)); // (and what was put through a doorway, just outside the room)
    const out = toItems(S, next, mine, new Map(shown.current.map((o) => [o.i, o])), (i) => live?.decor.size(i)), by = new Map(out.map((x) => [x.id, x]));
    const put = new Set(); floor.items = [...was.flatMap((x) => { if (!ids.has(x.id)) return [x]; if (!by.has(x.id) || put.has(x.id)) return []; put.add(x.id); return [by.get(x.id)]; }), ...out.filter((x) => !ids.has(x.id))]; const were = [...others.keys()].map((f) => [f, f.items]); for (const [f, items] of others) f.items = items; return () => { floor.items = was; for (const [f, items] of were) f.items = items; };
  }, true);
  const change = (patch) => {
    if (patch.decor && 'skin' in patch) { const { skin, ...rest } = patch, was = floor.items, seen = shown.current; if (!change(rest)) return false; if (change({ skin })) return true; edit(() => { const to = floor.items; floor.items = was; return () => { floor.items = to; }; }, true); setList(seen); return false; } // furniture and its paint: both, or neither
    if (patch.decor) { const all = patch.decor[design.look]?.items || NONE, next = all.filter((o) => !isArr(o.i)), far = shown.current.filter((o) => isArr(o.i)).map((o) => all.find((q) => q.i === o.i) || o), others = saveFar(far); if (!others) { setList([...shown.current]); return true; } if (!saveItems(next, others)) return false; setList([...next.map((o) => (o.k === 'plan' && isLink({ kind: o.q }) && !o.go && goes({ kind: o.q, to: o.to }) ? { ...o, go: 1 } : o)), ...far]); return true; } // (the far end of stairs changes on its own floor; it can only be taken out there)
    // On a balcony or the like the ceiling is that of the room round it: what is changed about it is changed there (a ready-made look for this room leaves it as it is)
    const now = current.current, G = room.open ? null : roofOver(floor, room.id), over = G && G.host !== room && patch.lone === undefined ? G.host : null, ofRoof = over ? Object.keys(patch).filter((k) => ROOF_KEYS.includes(k)) : [], all = ofRoof.length === Object.keys(patch).length, mine = planDesign(kind, room.look), put = (r, look) => { if (Object.keys(look).length) r.look = look; else delete r.look; };
    let next = { ...now, ...patch }; if (patch.lone) for (const k of ROOF_KEYS) next[k] = mine[k]; /* the ceiling it had */ if (over) for (const k of ROOF_KEYS) if (!all) next[k] = now[k]; const was = room.look, was2 = over?.look, theirs = isCaveRoom(floor, over, type) ? 'cave' : type;
    const ok = edit(() => { if (!over || !all) put(room, lookOf(kind, over ? { ...next, ...Object.fromEntries(ROOF_KEYS.map((k) => [k, mine[k]])) } : next)); if (over && all) put(over, lookOf(theirs, { ...planDesign(theirs, over.look), ...patch })); return () => { room.look = was; if (over) over.look = was2; }; }); if (!ok) return false;
    if (patch.lone !== undefined) next = { ...next, ...lookOver(floor, room, type) }; current.current = next; // (a slider let go just as something else changed works on the newest settings, never an older copy)
    if (['finish', 'ceil', 'shape', 'turned', 'high', 'out', 'arc', 'sill', 'stain', 'lone'].some((k) => next[k] !== now[k])) again(); setDesign(next); return true;
  };
  const again = (settings = true) => { stay.current = settings; // (settings: open them again, when the change was made there)
    stood.current = live?.state() || null; try { cover.current = live?.shot() || ''; } catch { cover.current = ''; } setShape((n) => n + 1); };
  const setRoom = (patch) => { const was = { ...room }; if (!edit(() => { const edges = floor.dock && floor.walls.map((w) => [w, w.style]); for (const [k, v] of Object.entries(patch)) if (v === undefined) delete room[k]; else room[k] = v; if (edges) settleDock(floor); return () => { for (const k of Object.keys(patch)) room[k] = was[k]; if (edges) for (const [w, style] of edges) w.style = style; }; })) return; setTick((n) => n + 1); if (patch.floor) again(); else live?.setDesign(design); };
  // ── what each wall is made of: the plan's own as well ──
  const paintLog = useRef({ past: [], future: [] }), picked = useRef(null);
  const wallTool = useMemo(() => {
    if (!S) return undefined; const all = S.loops.map((l) => l.walls), solid = (w) => w.dash !== 'none', fenced = (w) => w.dash === 'fence', across = (w) => S.roomOf(w.he.twin?.face), house = (w) => S.roofed(across(w)), stand = (w) => ({ home: type, up: floor.level > 0, inner: S.open && !!across(w)?.open, roofed: !S.open || house(w) });
    const highAt = (w) => (fenced(w) ? fenceHigh(w.w.style, stand(w)) : !S.open ? S.H : house(w) ? highOf(type, across(w)) : 1.9), outside = (w) => S.open || fenced(w); // outside: it is the outside of the wall that is seen from here
    const run = (list, i) => { // the straight wall it is part of, though the plan may have it in pieces
      const w = list[i], out = [w], on = (q) => q && !out.includes(q) && solid(q) && fenced(q) === fenced(w) && (!S.open || house(q) === house(w)) && q.segs.length === 1 && q.segs[0].n[0] * w.segs[0].n[0] + q.segs[0].n[1] * w.segs[0].n[1] > 0.999; if (w.segs.length === 1) for (const step of [1, -1]) for (let k = i + step; on(list[(k + list.length) % list.length]); k += step) out.push(list[(k + list.length) % list.length]);
      const n = w.normal(w.len / 2), ids = out.map((q) => q.w.id).sort(); return { id: ids.join(), ids, name: `${fenced(w) ? 'Fence or low wall' : 'Wall'}, ${sideOf(n[0], n[1])}`, high: highAt(w), outside: outside(w), fence: fenced(w) ? { style: w.w.style, at: stand(w) } : null, free: S.open && !house(w), edges: out.flatMap((q) => q.segs.map((e) => [e.A, e.B].map((p) => [p[0] + e.n[0] * 0.015, p[1] + e.n[1] * 0.015]))) };
    };
    const outer = (r) => ({ id: r.ids.join(), ids: r.ids, name: r.label, outside: true, fence: null, free: false, edges: null }); // a wall seen from outside, wherever in the building it is
    const styleOf = (id) => anyWall(plan, id)?.style, made = (s, out) => (out ? (s?.finish === 'glass' || s?.dash === 'glass' ? 'glass' : s?.outer || '') : null) ?? (s?.finish || (s?.dash === 'glass' ? 'glass' : s?.dash === 'rough' ? 'rock' : ''));
    return {
      choices: (wall) => (!wall.outside ? [['', FINISHES]] : [['Walls', [...OUTER_WALLS, ['glass', 'Greenhouse glass']]], ...(wall.free ? [['Fences and low walls', FENCES.map((f) => [`fence:${f.key}`, f.key ? f.label : 'Low wall like the building’s'])]] : [])]), pick: (id) => { if (!brush.current) picked.current = id; },
      get picked() { for (const l of picked.current ? all : []) for (let i = 0; i < l.length; i++) if (solid(l[i]) && picked.current.split(',').includes(l[i].w.id)) return run(l, i); const far = picked.current && live?.ship.facade?.walls.of.get(picked.current.split(',')[0]); return far ? outer(far) : null; },
      at: (ray) => { const o = ray.ray.origin, d = ray.ray.direction; let best = null; all.forEach((l) => l.forEach((w, i) => { if (solid(w)) for (const e of w.segs) { const into = d.x * e.n[0] + d.z * e.n[1]; if (into > -1e-4) continue; const far = ((e.A[0] - o.x) * e.n[0] + (e.A[1] - o.z) * e.n[1]) / into; if (far <= 0 || far > (best?.far ?? Infinity)) continue; const x = o.x + d.x * far, y = o.y + d.y * far, z = o.z + d.z * far, u = (x - e.A[0]) * e.d[0] + (z - e.A[1]) * e.d[1]; if (y > 0 && y < highAt(w) && u > -0.01 && u < Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1]) + 0.01) best = { far, l, i }; } })); return best && { ...run(best.l, best.i), far: best.far }; },
      near: (x, z, nx, nz) => { let best = null; all.forEach((l) => l.forEach((w, i) => { if (solid(w) && !fenced(w)) for (const e of w.segs) { if (Math.abs(e.n[0] * nx + e.n[1] * nz) < 0.9) continue; const u = (x - e.A[0]) * e.d[0] + (z - e.A[1]) * e.d[1], far = Math.abs((x - e.A[0]) * e.n[0] + (z - e.A[1]) * e.n[1]) + Math.max(0, -u, u - Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1])); if (far < (best?.far ?? 0.5)) best = { far, l, i }; } })); return best && run(best.l, best.i); },
      styleOf, outer,
      of: (wall) => { const kinds = [...new Set(wall.ids.map((id) => made(styleOf(id), wall.outside)))]; return kinds.length > 1 ? '?' : kinds[0]; },
      own: () => [...new Set(all.flat().filter((w) => solid(w) && !fenced(w) && !S.open && w.w.style?.finish).map((w) => w.w.id))],
    };
  }, [S, floor, type, plan, live]);
  // what a wall seen from outside becomes: another material, or a fence
  const outsideStyle = (was, to) => { const { finish, ...s } = was || {}, keep = finish && finish !== 'glass' ? { finish } : {}; if (to.startsWith('fence:')) return { ...s, ...keep, ...FENCE_STYLE, fence: to.slice(6), fh: 0, outer: '' }; return { ...s, ...(to === 'glass' ? { finish: 'glass' } : keep), dash: s.dash === 'glass' ? 'solid' : s.dash, outer: to === 'glass' ? '' : to }; };
  // changes: [[a wall, what it is to be made of, or the whole of its style]] → how they were
  const putWalls = (changes) => {
    const list = changes.map(([id, to]) => { const w = anyWall(plan, id), was = w?.style; if (!w) return null; let style = to; if (typeof to === 'string') { style = { ...was }; delete style.finish; if (to) style.finish = to; if ((style.dash === 'glass' && to !== 'glass') || (style.dash === 'rough' && to !== 'rock')) style.dash = 'solid'; } return [w, style, was]; }).filter(Boolean);
    if (!list.length || !edit(() => { for (const [w, style] of list) w.style = style; return () => { for (const [w, , was] of list) w.style = was; }; })) return null;
    return list.map(([w, , was]) => [w.id, was || {}]);
  };
  // the paint on the outside of the building: every room it is seen from shows the same
  const [, painted] = useState(0), coat = { skin: coatsOf(plan), save: (next) => { if (!edit(() => setCoats(plan, next), true)) return false; painted((n) => n + 1); return true; } };
  const fences = useMemo(() => floor.walls.filter((w) => isFence(w.style) && S?.loops.some((l) => l.walls.some((q) => q.w.id === w.id))), [S, floor]);
  const walls = wallTool && Object.assign(Object.create(Object.getPrototypeOf(wallTool), Object.getOwnPropertyDescriptors(wallTool)), { usual: FINISHES.find(([k]) => k === design.finish)?.[1] || 'Plaster', room: design.finish, put: (changes, wall) => { const was = putWalls(wall?.outside ? changes.map(([id, to]) => [id, typeof to === 'string' ? outsideStyle(anyWall(plan, id)?.style, to) : to]) : changes); if (was) { again(false); brush.current = true; } return was; } });
  // ── doors and windows: the plan's own, so they change on the 2D plan as well ──
  const [doorTool, setDoorTool] = useState(false), [doorKind, setDoorKind] = useState('door'), [doorCopy, setDoorCopy] = useState(null) /* one to put in again: see copyOpening */, [pick, setPick] = useState(null), [said, setSaid] = useState(''), past = useRef([]), future = useRef([]);
  useEffect(() => { past.current = []; future.current = []; paintLog.current.past.length = paintLog.current.future.length = 0; }, [plan]); // changed somewhere else: earlier steps would take that back out
  const wallOf = (id) => floor.walls.find((w) => w.id === id), opening = pick && wallOf(pick.wall)?.openings?.find((o) => o.id === pick.id), samples = (w) => wallSamples(w, new Map(floor.nodes.map((n) => [n.id, n])));
  const setOpenings = (id, next) => { const w = wallOf(id), was = w?.openings || NONE; if (!w || !edit(() => { w.openings = next; return () => { w.openings = was; }; })) return null; setSaid(''); again(false); return was; };
  const reopen = (id, next) => { const was = setOpenings(id, next); if (!was) return false; past.current.push([id, was, next]); if (past.current.length > 60) past.current.shift(); future.current = []; return true; };
  const tidied = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }, beside = (w, list, o) => pinBeside(list, o, samples(w), S.tall);
  const patchOpening = (at, patch) => { const w = wallOf(at.wall), o = tidied({ ...w.openings.find((x) => x.id === at.id), ...patch }); reopen(at.wall, beside(w, w.openings.map((x) => (x.id === at.id ? o : x)), o)); };
  const step = (from, to, i, word) => { const s = from.current.pop(); if (!s) return; if (setOpenings(s[0], s[i])) { to.current.push(s); setSaid(word); } };
  const doors = {
    choose: (at) => { setPick(at); setSaid(''); },
    place: ({ wall, s, lo, hi, sd, width, like }) => { const w = wallOf(wall); if (!w) return; const o = tidied({ id: newId(), t: tAtS(samples(w), s), width: width || openingKind(doorKind).width / S.M, kind: doorKind, flip: 0, sd, ...like, lo, hi }); if (reopen(wall, beside(w, [...(w.openings || []), o], o))) setPick({ wall, id: o.id }); },
    move: ({ wall, id, s, lo, hi }) => patchOpening({ wall, id }, { t: tAtS(samples(wallOf(wall)), s), lo, hi }),
    update: (patch) => { const w = wallOf(pick.wall), sm = samples(w); if (!roomFor(w, sm, tidied({ ...opening, ...patch }), S.tall)) { if (!patch.width) { setSaid('It would cover the one beside it on this wall.'); return; } const s = freeSpot(w, sm, sAtT(sm, opening.t), patch.width, pick.id); if (s === null) { setSaid('There is no space on this wall for it to be that wide.'); return; } patch.t = tAtS(sm, s); } patchOpening(pick, patch); },
    remove: () => { if (opening && reopen(pick.wall, wallOf(pick.wall).openings.filter((o) => o.id !== pick.id))) { setPick(null); setSaid('Taken out.'); } },
    copying: (copy) => { setDoorCopy(copy); setSaid(''); },
    link: () => setLinking({ f: floor.id, wall: pick.wall, id: pick.id, side: room.id }),
    undo: () => step(past, future, 1, 'Undone.'), redo: () => step(future, past, 2, 'Done again.'),
  };
  // a door that leads to a door somewhere else
  const [linking, setLinking] = useState(null), linked = linking && wallOf(linking.wall)?.openings?.find((o) => o.id === linking.id);
  const relink = (fn) => { const was = plan.floors.flatMap((f) => f.walls.map((w) => [w, w.openings])); for (const [w, l] of was) w.openings = (l || []).map((o) => ({ ...o })); const back = () => { for (const [w, l] of was) w.openings = l; }; let ok; try { ok = edit(() => { fn(plan); return back; }); } catch (err) { back(); throw err; } if (ok) { past.current = []; future.current = []; again(false); } return ok; };
  const everywhere = () => { const all = plan.floors.flatMap((f) => f.rooms).filter((r) => r !== room), was = all.map((r) => r.look), lookFor = (r) => { const f = plan.floors.find((q) => q.rooms.includes(r)), look = lookOf(isCaveRoom(f, r, type) ? 'cave' : type, { ...design, lone: r.look?.lone }); if (look.skin) { const every = Object.fromEntries(Object.entries(look.skin.plan || {}).filter(([k]) => /^[*]?\//.test(k) && !k.includes('@'))); if (Object.keys(every).length) look.skin = { plan: every }; else delete look.skin; } return look; }; if (edit(() => { for (const r of all) { const look = lookFor(r); if (Object.keys(look).length) r.look = look; else delete r.look; } return () => all.forEach((r, i) => { r.look = was[i]; }); })) { again(); toast({ title: 'Every room looks like this now', description: `The walls, ceiling, colours and fonts of all ${all.length + 1} rooms of ${map.name || 'this building'}.` }); } };
  // the plan came in again, changed somewhere else: new walls, doors or floor build the room again (the furniture follows by itself)
  const sig = JSON.stringify([plan.unit, plan.unit_label, floor.nodes, floor.walls, room.floor, room.floor_color, room.open, room.look]), was = useRef({ plan, sig });
  useEffect(() => { const w = was.current; was.current = { plan, sig }; if (w.plan === plan || w.sig === sig) return; setDesign(lookOver(floor, room, type)); again(false); });
  const time = useRoomClock({ world: sky ? adrift(world) : world, live, design, change }), { seen, night, flip } = time; // seen: how it looks at this time of day
  const full2 = useMemo(() => ({ ...seen, decor: { [design.look]: { size: SIZE, items: list } } }), [design, seen, list]);

  // ── what is outside ──
  const vehicle = type === 'vehicle' ? vehicleOf(plan) : null;
  const [place, setPlace] = useState(null), out = design.out || (sunk || place?.sunk ? 'deep' : boat || place?.afloat || type === 'ship' || type === 'dock' || vehicle?.on === 'water' ? 'sea' : type === 'starship' && !place?.land ? 'space' : 'land'), seed = useMemo(() => [...map.id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7), [map.id]);
  useEffect(() => { let on = true; findPlace({ map_id: map.id, floor_id: floor.id, room_id: room.id, ...(boat ? { boat: pin.split('/').at(-1) } : {}) }, maps).catch(() => null).then((p) => { if (on) setPlace(p || { status: 'none' }); }); return () => { on = false; }; }, [map.id, floor.id, room.id, maps]);
  const latest = useRef(seen); latest.current = seen; const views = useRef(new Map());
  useEffect(() => {
    if (!live?.space.show || !live.ship.outlook || !place) return undefined; let on = true; const sail = out === 'sea', up = type === 'dock' && sail ? DECK + berthUp(type, room) + storeysOf(plan, type).base(Math.max(0, floor.level || 0)) : sail ? 1.6 + Math.max(0, floor.level) * 2.4 : storeysOf(plan, type).base(Math.max(0, floor.level || 0)) + (room.open ? 0.06 : 0.4) + (vehicle ? Math.max(0, vehicle.lift) + (vehicle.on === 'air' && !place.land ? 45 : 0) : 0), heading = place.north || [0, -1], chart = place.land || (sail ? seaMap(maps) : null);
    const show = (view) => { live.space.show({ heading, ...(view || { land: (sail ? seaLand : dreamLand)(seed) }), up }); live.setDesign(latest.current); live.shadows(); }, slow = chart && setTimeout(() => on && show(null), 3000); // (never only sky: some land while a big map is still on its way)
    // what is outside is worked out once, and kept while the room is built again (a new height, walls…)
    const key = [chart?.id, chart?.updated_date, sail, place.x, place.y, place.land?.id, place.town?.map?.id].join('|'); let made = views.current.get(key);
    if (!made && chart) { made = viewFrom({ place, chart, sail, maps, universeId: world.universe_id }); views.current.set(key, made); made.catch(() => views.current.delete(key)); }
    (async () => {
      let view = null; try { view = made ? await made : null; } catch (err) { console.error('The view could not be drawn', err); } if (!on) return; clearTimeout(slow);
      try { show(view); } catch (err) { console.error('The view could not be drawn', err); show(null); }
    })();
    return () => { on = false; clearTimeout(slow); };
  }, [live, place, out]);
  useEffect(() => { live?.shadows(); }, [live, seen.time]);
  // the planet on its globes, with its moons on a hologram table
  useEffect(() => { if (!live) return; const of = (w) => (w === world.id ? maps : NONE); if (sky) { live.space.setBodies?.(sky.bodies, sky.mapsOf); live.decor.feed('planet', [sky.bodies[0], sky.mapsOf(sky.bodies[0]?.id)]); live.decor.feed('system', [sky.worlds, sky.mapsOf]); return; } live.decor.feed('planet', [world, maps]); live.decor.feed('system', [[world, ...moons], of, world.id]); }, [live, world, maps, moons, sky]);
  useEffect(() => { if (seen.time !== 'clock' || !live) return undefined; const t = setInterval(() => { live.setDesign(seen); live.shadows(); }, 60000); return () => clearInterval(t); }, [live, seen]);

  // ── the floorplan's rulers, on this floor ──
  const rules = JSON.stringify(floor.rulers || []);
  useEffect(() => { if (!live || !S || rules === '[]') return undefined; const marks = rulersInRoom(S, JSON.parse(rules), live.decor?.ground); live.ship.group.add(marks.group); return () => marks.dispose(); }, [live, S, rules, list]);

  // ── going from room to room ──
  const through = (way, f) => f.leave(null, () => (linkOf(way.o, room.id) ? cross(linkOf(way.o, room.id), way.o.id) : way.to ? go(floor.id, way.to.id, way.o?.id || way.id) : place?.land && stepOut ? stepOut(place.land.id, way.o?.id) : leave()));
  const climb = (it, f, dir) => { // up or down: to the room these stairs come out in
    const next = nextFloor(plan, floor, dir), [x, y] = S.back(it.p[0], it.p[2]); if (!next) return; const far = (q) => Math.hypot(q.x - x, q.y - y), back = (next.items || []).filter((q) => isLink(q) && linkDirs(q).includes(dir === 'up' ? 'down' : 'up')).sort((a, b) => far(a) - far(b))[0], near = back && far(back) < 4 ? back : null;
    const spot = near ? [near.x, near.y] : [x, y], face = roomFaceAt(next._faces, spot) || [...(next._faces?.rooms || [])].filter((q) => q.roomId).sort((a, b) => Math.hypot(a.label[0] - x, a.label[1] - y) - Math.hypot(b.label[0] - x, b.label[1] - y))[0]; if (face?.roomId) f.leave(null, () => go(next.id, face.roomId, near?.id || (isArr(it.i) ? it.i.slice(ARR.length) : `${ARR}${it.i}`)));
  };
  // a boat at this dock (see lib/boats.js): what is inside it, and the way in
  const looks = useRef({}), lookNow = () => looks.current[place.pin.id] ?? place.pin.building_look, insideHere = (o) => { const id = aboardOf(lookNow(), o.i); return (id && maps.find((m) => m.id === id)) || null; };
  useEffect(() => { live?.decor.boats?.(!!(place?.pin && goAboard)); }, [live, place, goAboard]);
  const board = async (o, name) => {
    let m = insideHere(o); if (!m) {
      const usual = insideOf(usualInside(o.q)), rest = INSIDES.flatMap(([, l]) => l).filter(([k]) => k !== usual.key), key = await chooseDialog({ title: `What is inside the ${lower(name)}?`, message: 'It can be far bigger than the boat. You can furnish it and build it out like any floorplan.', choices: [{ value: usual.key, label: usual.label }, ...rest.map(([value, label]) => ({ value, label }))] }); if (!key) return;
      try { m = await makeInside({ worldId: map.world_id, on: place.pin.map_id, choice: key, metric: plan.unit_label === 'm', name: insideName(name, maps) }); const building_look = lookAboard(lookNow(), o.i, m.id); await base44.entities.MapPin.update(place.pin.id, { building_look }); looks.current[place.pin.id] = building_look; }
      catch (err) { console.error(err); if (m) base44.entities.WorldMap.delete(m.id).catch(() => {}); toast({ title: 'You could not go aboard', description: 'Please try again in a moment.', variant: 'destructive' }); return; }
    }
    frame.current?.leave(null, () => goAboard(m, place.land?.id || place.pin.map_id, pin && pin.split('/').at(-1) === place.pin.id ? pin : place.pin.id, o.i));
  };
  const boatHere = (o, name) => { const m = insideHere(o); return { title: name, stat: m ? `Click to go aboard: ${m.name}` : 'Click to go aboard', run: () => board(o, name) }; };
  // …and those that lie beyond this room, seen from it: a boat in the harbour from the quay
  const berths = useMemo(() => { const here = new Set(itemsHere(S, floor.items || []).map((it) => it.id)); return (floor.items || []).filter((it) => isBoat(it.kind) && !here.has(it.id)); }, [S, floor]); // eslint-disable-line react-hooks/exhaustive-deps
  const afar = (id) => { const it = berths.find((b) => b.id === id); return it && boatHere({ i: it.id, q: it.kind }, itemName(it)); };
  useEffect(() => {
    if (!live || !place?.pin || !goAboard || !berths.length) return undefined;
    live.afar = ({ origin: o, direction: d }) => {
      let best = null; for (const it of berths) { const [x, z] = S.at(it.x, it.y), a = ((it.rot || 0) * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), at = (X, Z) => [X * c + Z * n, -X * n + Z * c], [u, v] = at(o.x - x, o.z - z), [p, q] = at(d.x, d.z), t = meetsBox([u, o.y, v], [p, d.y, q], [-(it.w * S.M) / 2, -1.2, -(it.h * S.M) / 2], [(it.w * S.M) / 2, 1.3, (it.h * S.M) / 2]); if (t !== null && t < 45 && (!best || t < best.t)) best = { t, id: it.id }; }
      return best && live.decor.clearWay(o, d, best.t) > best.t - 0.06 ? best.id : null;
    };
    return () => { live.afar = null; };
  }, [live, place, goAboard, berths, S]);
  const special = (o) => {
    if (o.lo) { const c = cards.get(o.lo); return { title: c?.title || 'A lore card', stat: c ? 'Lore card · click to open it' : 'Its lore card may have been deleted', run: (f) => c && f.leave(null, () => navigate(`/world/${world.id}/lore/${o.lo}`)) }; }
    if (o.k === 'plan' && isBoat(o.q) && place?.pin && goAboard) return boatHere(o, itemName({ kind: o.q, label: o.n }));
    if (o.go) {
      const ways = linkDirs(o).map((dir) => [dir, nextFloor(plan, floor, dir)]).filter(([, f2]) => f2?.rooms.length), name = itemName({ kind: o.q, label: o.n }), them = /^(stairs)/.test(o.q) ? 'them' : 'it';
      if (!ways.length) return null;
      if (ways.length === 1) { const [dir, f2] = ways[0]; return { title: `${name} ${dir}`, stat: `To ${f2.name} · click to take ${them}`, run: (f) => climb(o, f, dir) }; }
      return { title: `${name} up and down`, stat: `To ${ways.map(([, f2]) => f2.name).join(' or ')} · click to take ${them}`, run: async (f) => { const dir = await chooseDialog({ title: `Take the ${name.toLowerCase()}`, message: 'Which way?', choices: ways.map(([d, f2]) => ({ value: d, label: `${d === 'up' ? 'Up' : 'Down'} to ${f2.name}` })) }); if (dir) climb(o, f, dir); } };
    } return null;
  };
  const stations = useMemo(() => {
    if (!S) return NONE; const many = plan.floors.filter((f) => f.rooms.length).length > 1, floors = [...plan.floors].sort((a, b) => b.level - a.level);
    return [
      ...waysOf(S).map((way) => (linkOf(way.o, room.id) ? { id: way.id, way, act: 'way', kind: 'grid', title: `${DOORS[way.kind]} to ${linkOf(way.o, room.id).n}`, stat: 'Click to go through' } : { id: way.id, way, quiet: true, act: 'way', kind: 'grid', title: `${DOORS[way.kind]} to ${way.to ? (way.to.name ? `${/^(the|a|an) /i.test(way.to.name) ? '' : 'the '}${way.to.name}` : 'the next room') : 'the outside'}`, stat: way.to ? 'Click to go through' : place?.land && stepOut ? 'Click to step outside, onto the map' : 'Click to leave the building and go back to the floorplan' })),
      ...floors.flatMap((f) => f.rooms.filter((r) => r !== room && !r.void && f._faces?.rooms.some((q) => q.roomId === r.id)).map((r) => ({ id: `room-${f.id}-${r.id}`, act: 'room', at: [f.id, r.id], kind: 'grid', title: many ? `${roomName(r)} · ${f.name}` : roomName(r), stat: '' }))),
      ...(place?.land && stepOut ? [{ id: 'outdoors', act: 'outdoors', kind: 'grid', title: `${boat || place.afloat ? 'Leave the boat' : 'Step outside'}, onto ${place.land.name || 'the map'}`, stat: '' }] : []),
      { id: 'plan', act: 'plan', kind: 'grid', title: 'Back to the floorplan', stat: '' },
      { id: 'daynight', role: 'daynight', act: 'daynight', quiet: true, kind: 'grid', title: 'Day or night', stat: 'The sun and moon dial', lines: [] },
      ...library, ...(office?.stations || NONE),
    ];
  }, [S, plan, floor, room, library, tick, place, list, office?.stations]);
  const onAct = (s, f) => { if (s.act === 'way') through(s.way, f); else if (s.act === 'room') f.leave(null, () => go(...s.at, '')); else if (s.act === 'plan') f.leave(null, leave); else if (s.act === 'outdoors') f.leave(null, () => stepOut(place.land.id)); else if (s.act === 'daynight') flip(); else if (s.act === 'records') f.leave(null, toRecords); else if (s.act === 'librarian') ask(); else office?.onAct(s, f); };

  const skyward = !!room.open || design.ceil === 'sky'; // rain and snow come in, and the wind is all round
  const berth = type === 'starship' && !design.out; // in space, or on the land it was put down on
  const folk = useIndoorLife({ world: sky ? null : world, map, maps, plan, type, room, S, live, clock: time.clock, pin, list, go: (f, r) => frame.current?.leave(null, () => go(f, r, '')) });
  if (!S || (berth && !place)) return null;
  const make = () => {
    const start = (o) => { const [x, y] = S.back(o.p[0], o.p[2]), f = footOf({ kind: o.q, x, y, w: o.w / S.M, h: o.d / S.M, d3: { wy: o.wy } }), p = S.at(...f); return { id: o.i, x: p[0], z: p[1], r: (o.tw || 0.9) / 2 }; }, things = list.filter((o) => o.k === 'plan' && o.q !== WINDING && o.p[1] < 0.3 && !['rug', 'stage', 'stage_round', 'stage_half', 'stepping_stones', 'gravel_path', 'flowers'].includes(o.q)).map((o) => ({ id: o.i, x: o.p[0], z: o.p[2], r: Math.max(o.w, o.d) * 0.4 })), links = list.filter((o) => o.go).map((o) => (o.q === WINDING && o.wy ? start(o) : { id: o.i, x: o.p[0], z: o.p[2], r: Math.max(o.w, o.d) / 2 }));
    const made = createPlanRoom({ S, design, from, busy: things, beside: links }); if (stood.current) { const { x, z, yaw, pitch } = stood.current; Object.assign(made, { home: { x, z, yaw, pitch } }); made.keep(made.home); stood.current = null; } made.night = night;
    return { room: made, outside: createView({ out, kind: type === 'ship' ? 'sea' : 'plan', world, moons, round: true, reach: Math.min(34, Math.max(6, made.reach + 2)), clear: Math.min(90, Math.max(6, made.reach + 2, made.extent + 2)), bare: skyward, digs: made.digs, indoors: room.open ? 1 : made.lit ? 0.75 : 0.35 }) };
  };
  if (live) live.ship.night = night;
  const glassy = design.ceil === 'glass' || S.loops.some((l) => l.walls.some((w) => S.glass.has(w.w.id)));
  const many = plan.floors.length > 1, usual = planDefaults(kind);
  // one ceiling over several rooms: a balcony is under that of the room round it
  const roof = room.open ? null : roofOver(floor, room.id), under = roof && roof.host !== room ? roof.host : null, along = roof ? floor.rooms.filter((r) => roof.has(r.id) && r !== room && r !== under && !r.void) : [], listed = (l) => l.map(roomName).join(', ');
  return (<>
    {linked && <DoorLinkDialog world={world} map={map} plan={plan} at={{ ...linking, o: linked }} apply={relink} onGo={(l) => { setLinking(null); cross(l, linking.id); }} onClose={() => setLinking(null)} />}
    <RoomFrame key={berth ? `${shape}${out}` : `${shape}`} ref={frame} name={roomName(room)} subtitle={[map.name, many && floor.name].filter(Boolean).join(' · ')} label={`${roomName(room)} in ${map.name}. Use the Go to menu to go to other rooms, and Edit room to furnish it.`} spot={{ key: 'gol-plan-spot', id: room.id }}
      owner={{ world: sky ? undefined : world.id, universe: world.universe_id }} place={{ theme: 'plan', look: 'plan', size: SIZE, scope: 'world', looks: NONE }} make={make} settingsOpen={stay.current} paintOpen={brush.current} walls={walls} coat={coat} paintLog={paintLog.current} onRoom={(r) => { if (r) stay.current = brush.current = false; setLive(r); }}
      stations={stations} design={full2} look={{ glass: design.paper, text: design.ink, main: design.screens, accent: design.accent, titles: design.font_title, words: design.font_text }} onDesign={change} onAct={onAct} special={special} afar={afar} menuExtra={live?.ship.front !== live?.ship.home ? 'The window' : 'Where you came in'}
      cover={cover.current} plot={plot} tool={{ label: 'Doors', icon: DoorOpen, title: 'Put doors, archways and windows in the walls, or move them. They change on the 2D floorplan too.', hint: 'Click a wall to put one in · drag a door along its wall, or a window anywhere on it · drag anywhere else to look around', open: doorTool, onOpen: (on) => { setDoorTool(on); if (!on) { setPick(null); setDoorCopy(null); setSaid(''); } },
        render: (close, style, r) => <OpeningsPanel room={r} leads={linkOf(opening, room.id)} home={type} kind={doorKind} onKind={(k) => { setDoorCopy(null); setDoorKind(k); }} copy={doorCopy} opening={opening || null} M={S.M} H={S.H} act={doors} steps={[past.current.length, future.current.length]} say={said} onSay={setSaid} onClose={close} style={style} /> }}
      air={{ out, type, floor: room.floor || 'stone', open: skyward }} canBack={() => false} onNoGraphics={onNoGraphics} onClassic={leave} back={{ label: 'Floorplan', title: 'Back to the floorplan. Everything you moved here has moved there too.' }}
      links={[...(office?.links || NONE), ...(room.lore_id && cards.has(room.lore_id) ? [{ label: `Lore card: ${cards.get(room.lore_id).title}`, icon: BookOpen, run: () => navigate(`/world/${world.id}/lore/${room.lore_id}`) }] : NONE)]} night={night} onNight={flip} clock={time.chip} timed={time.follows} wakes={time.wakes}
      colours={(close, style, onPaint, onLamps) => (
        <RoomColours title="Room settings" onPaint={onPaint} onLamps={onLamps} what="screens and pages" design={design} onChange={change} onClose={close} style={style} defaults={usual} colours={[...PLAN_COLOURS, ...keptColours(design), ...(glassy ? GLASS_COLOURS : []), ...(out === 'space' ? [['sky1', 'Space'], ['sky2', 'Nebula']] : [])]} presets={planPresets(kind)} swatches={['walls', 'roof', 'trim', 'fabric', 'metal']} palette={LOOK} first={(
          <div className="space-y-3">
            <label className="block">Name<input key={room.id} defaultValue={room.name || ''} maxLength={80} onBlur={(e) => e.target.value.trim() !== (room.name || '') && setRoom({ name: e.target.value.trim() })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className={field} /></label>
            {(!room.open || design.finish === 'glass') && <label className="block">Walls<select value={design.finish} onChange={(e) => change({ finish: e.target.value })} className={field}>{FINISHES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
            {fences.length > 0 && <FenceSettings value={fences[0].style} at={{ home: type, up: floor.level > 0, inner: S.loops.flatMap((l) => l.walls).some((q) => q.w === fences[0] && S.open && S.roomOf(q.he.twin?.face)?.open), roofed: !S.open }} onChange={(patch) => { if (putWalls(fences.map((w) => [w.id, { ...w.style, ...patch }]))) again(); }} />}
            <p className="opacity-80">For one wall only, <button type="button" className="underline hover:opacity-100" onClick={onPaint}>open Paint</button> and click that wall.{walls.own().length > 0 && <> {walls.own().length === 1 ? 'One wall here has' : 'Some walls here have'} a material of their own. <button type="button" className="underline hover:opacity-100" onClick={() => { if (putWalls(walls.own().map((id) => [id, '']))) again(); }}>Make every wall the same</button></>}</p>
            {(under || room.look?.lone) && <label className="flex items-center justify-between gap-2" title="This room is open to the one round it, so they are under the same ceiling unless you give it its own">A ceiling of its own<input type="checkbox" checked={!!room.look?.lone} onChange={(e) => change({ lone: e.target.checked || undefined })} className="h-4 w-4" /></label>}
            {under && <p className="opacity-80">It is under the ceiling of {under.void && !under.name ? 'the open space beside it' : roomName(under)}{along.length > 0 && `, with ${listed(along)}`}. What you change about the ceiling here changes for all of it.</p>}
            {roof && !under && along.length > 0 && <p className="opacity-80">This ceiling is also over {listed(along)}.</p>}
            {!room.open && <label className="block">Ceiling<select value={design.ceil} onChange={(e) => change({ ceil: e.target.value })} className={field}>{CEILINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
            <label className="block">Floor<select value={room.floor || 'stone'} onChange={(e) => setRoom({ floor: e.target.value, floor_color: undefined })} className={field}>{FLOOR_MATERIALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
            <label className="flex items-center justify-between gap-2">Floor colour<input type="color" value={room.floor_color || FLOOR_MATERIALS.find((m) => m.key === (room.floor || 'stone'))?.color || '#cbc4b5'} onChange={(e) => setRoom({ floor_color: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></label>
            {!room.open && <MetreSlider label="Height" value={design.high || S.usual} min={2} max={12} step={0.1} say={(v) => `${v.toFixed(1)} m`} onChange={(v) => change({ high: Math.abs(v - S.usual) < 0.01 ? 0 : v })} />}
            {!room.open && canShape(design) && <label className="block">Ceiling shape<select value={shapeOf(design) || 'flat'} onChange={(e) => change({ shape: e.target.value, arc: undefined })} className={field}>{SHAPES.filter(([v]) => v !== 'crystal' || design.ceil === 'glass').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
            {!room.open && S.curve && S.curve.kind !== 'dome' && <label className="flex items-center justify-between gap-2">Turn the ridge the other way<input type="checkbox" checked={!!design.turned} onChange={(e) => change({ turned: e.target.checked || undefined })} className="h-4 w-4" /></label>}
            {!room.open && S.curve && <MetreSlider label="Rise of the ceiling" value={design.arc || S.curve.rise} min={0.3} max={9} step={0.1} say={(v) => `${v.toFixed(1)} m`} onChange={(v) => change({ arc: v })} />}
            {!room.open && design.ceil === 'glass' && shapeOf(design) && <label className="flex items-center justify-between gap-2">Stained glass in the roof<input type="checkbox" checked={stained(design)} onChange={(e) => change({ stain: e.target.checked })} className="h-4 w-4" /></label>}
            {S.loops.some((l) => l.walls.some((w) => S.glass.has(w.w.id))) && <MetreSlider label="Low wall under the glass" value={design.sill ?? 0.6} min={0} max={1.5} step={0.05} say={(v) => (v ? `${v.toFixed(2)} m` : 'none')} onChange={(v) => change({ sill: Math.abs(v - 0.6) < 0.01 ? undefined : v })} />}
            {!room.open && (design.ceil === 'rock' || design.finish === 'rock') && <MetreSlider label="Moss on the rock" value={design.moss ?? 0.35} min={0} max={1} step={0.05} say={(v) => (v ? `${Math.round(v * 100)}%` : 'none')} onChange={(v) => change({ moss: Math.abs(v - 0.35) < 0.01 ? undefined : v })} />}
            {S.type && plan.floors.reduce((n, f) => n + f.rooms.length, 0) > 1 && <button className="w-full rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10" onClick={everywhere}>Give every room here this look</button>}
          </div>)}>
          <label className="block">Outside the windows<select value={out} onChange={(e) => change({ out: e.target.value })} className={field}>{OUTSIDE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="block">Time of day outside<select value={time.value} onChange={(e) => time.choose(e.target.value)} className={field}>{time.times.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <WeatherFields design={design} onChange={change} out={out} clocked={time.follows} className={field} />
          {out === 'sea' && <label className="block">Movement of the sea<select value={design.sway} onChange={(e) => change({ sway: e.target.value })} className={field}>{SWAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        </RoomColours>
      )} folk={folk.on ? { town: folk.t.keeper ? { name: folk.town.name, keeper: folk.t.keeper } : null, count: folk.here.length, said: folk.said, pick: folk.pick, open: folk.open, toggle: folk.toggle } : null}>{librarian}{office?.panels}{folk.on && folk.open && <TownLifePanel t={folk.t} name={folk.town.name} clock={time.clock} worldId={world.id} />}</RoomFrame>
  </>);
}