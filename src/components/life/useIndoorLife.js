import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import useKept from '@/hooks/useKept';
import usePeople from '@/hooks/usePeople';
import { plainModel } from '@/lib/landscape/buildings';
import { insideOf, isSettlement } from '@/lib/landscape/places3d';
import { parseLook } from '@/lib/landscape/planBuilding';
import { houseIn, shapeOf } from '@/lib/landscape/townShape';
import { feelOf } from '@/lib/expression/feelings';
import { insiders, placeAll, wayTo } from '@/lib/life/indoors';
import { lifeOf, livesOn } from '@/lib/life/keep';
import { MOST_PEOPLE, doingOf, iconOf, moveOut } from '@/lib/life/life';
import { beginWith, bringIn, liveOn, seenAs, tailsIn } from '@/lib/life/settlers';
import { houseOf } from '@/lib/room/houseOf';
import { createIndoorFolk, mostHere } from '@/lib/room/indoorFolk';
import { useSaver } from '@/lib/saveHub';
import { landings } from '@/lib/sea/fishing';
import { watersOf } from '@/lib/sea/ours';

const places = new Map(), GRACE = 1300; // places: who is where in each building, kept while one goes from room to room
const pause = () => new Promise((r) => setTimeout(r, 30));

// The people of the town a building stands in, inside it: who is in which room at this hour, and the same things to be done with them as on the 3D map.
//   map: the floorplan · maps: every map of the planet · plan, floor, room: where you are · S: the room, measured · live: the running room (see engine.js) · clock: the planet's · pin: the pin it was entered by · list: what stands in the room
//   → { on: whether anybody lives there, here: [{ id, name, icon, doing, room, near }], hidden: how many aren't drawn, t: for TownLifePanel, said(id) → { title, stat }, open, toggle(), pick(id) }
export default function useIndoorLife({ world, map, maps, plan, type, room, S, live, clock, pin, list, go }) {
  const [town, setTown] = useState(null), [open, setOpen] = useState(false), [chosen, setChosen] = useState(null), [here, setHere] = useState([]), [, again] = useReducer((n) => n + 1, 0), as = useKept('walkAs', null)[0]?.who || '';
  // which town it stands in, if anybody lives there
  useEffect(() => {
    let on = true; setTown(null); const homes = maps.filter((m) => isSettlement(m)); if (!homes.length || !world?.id) return undefined;
    base44.entities.MapPin.filter({ linked_map_id: map.id }).then((pins) => { const at = pins.map((p) => ({ pin: p, town: homes.find((m) => m.id === p.map_id) })).filter((q) => q.town && livesOn(q.town)), q = at.find((x) => x.pin.id === pin) || at[0]; if (on && q) setTown({ map: q.town, site: `h${q.pin.id}` }); }).catch((err) => console.warn('The town round this building could not be read', err));
    return () => { on = false; };
  }, [map.id, maps, world?.id, pin]);
  const keeper = town ? lifeOf(town.map.id) : null, [people, turned] = usePeople(!!town), byId = people.cards;
  useSaver({ busy: () => !!keeper?.busy(), failed: () => !!keeper?.failed(), flush: () => keeper?.flush() });
  useEffect(() => (keeper ? keeper.hear(again) : undefined), [keeper]);
  // its life, and what the town looks like when the 3D map has not been open
  useEffect(() => {
    if (!keeper) return undefined; let on = true; keeper.feed(town.map.life || '', (text) => base44.entities.WorldMap.update(town.map.id, { life: text })); again();
    if (!keeper.town) (async () => {
      const pins = await base44.entities.MapPin.filter({ map_id: town.map.id }), v = insideOf(town.map, null, { pins, maps }), houses = []; for (const k of v.kids) { await pause(); if (!on || keeper.town) return; const look = parseLook(k.look); houses.push(houseIn(k, look, plainModel(k.map, look))); } if (!on || keeper.town) return;
      const model = plainModel.town(town.map, v); keeper.settle(shapeOf(model, houses, keeper.life)); if (keeper.life && (keeper.life.port || keeper.life.shore)) watersOf(world?.id).then((w) => keeper.waters(landings(w.kinds, w.sea))).catch(() => {}); again();
    })().catch((err) => console.warn('The town round this building could not be laid out', err));
    const away = () => { if (document.visibilityState === 'hidden') keeper.leave(); }; document.addEventListener('visibilitychange', away); return () => { on = false; document.removeEventListener('visibilitychange', away); keeper.leave(); };
  }, [keeper, town, maps]);

  // who is where, twice a second or so
  const tailsOf = useRef({});
  const house = useMemo(() => (town ? houseOf(plan, type) : null), [town, plan, type, list, S]), folk = useRef(null), now = useRef({}); now.current = { house, clock, byId, as, room, live, town, people };
  const assets = useRef([]); assets.current = people.assets;
  useEffect(() => {
    if (!live || !town || !S) return undefined; const ring = S.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    const f = createIndoorFolk({ room: live, parent: live.scene, area: { inside: S.area.inside, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }, assets: () => assets.current }); live.setFolk(f); folk.current = f; return () => { folk.current = null; live.setFolk(null); };
  }, [live, town, S]);
  const listed = useRef(list); useEffect(() => { if (listed.current !== list) { listed.current = list; const t = setTimeout(() => folk.current?.refit(), 60); return () => clearTimeout(t); } return undefined; }, [list]);
  useEffect(() => {
    if (!keeper || !town || !people.ready) return undefined; const key = `${town.map.id}|${town.site}`; let lost = new Map(), sig = '', first = true;
    const look = () => {
      const { house: h, clock: q, live: r, as: me } = now.current, life = keeper.life; if (!life || !h) return; if (keeper.town) liveOn(keeper, q); folk.current?.hold(life.halt);
      { const c = now.current.byId; if (c !== tailsOf.current.c) { tailsOf.current = { c, set: tailsIn(c.values()) }; keeper.tails(tailsOf.current.set); } } const D = r?.decor, standing = D ? D.all().filter((x) => x.k === 'person') : [], doubles = new Set([r?.walker ? me : '', ...standing.map((x) => x.who)].filter((w) => w?.startsWith('e:')).map((w) => w.slice(2)));
      const was = places.get(key) || new Map(), t = performance.now(), inn = insiders(life, town.site).filter((p) => !doubles.has(p.id)), ids = new Set(inn.map((p) => p.id));
      // between two things they do somebody is nowhere for a moment: that isn't leaving
      for (const p of life.people) if (!ids.has(p.id) && was.has(p.id) && !doubles.has(p.id) && (!p.act || p.act.site === town.site)) { if (!lost.has(p.id)) lost.set(p.id, t); if (t - lost.get(p.id) < GRACE) { inn.push({ ...p, act: was.get(p.id).act }); ids.add(p.id); } } for (const id of [...lost.keys()]) if (insiders(life, town.site).some((p) => p.id === id) || !was.has(id)) lost.delete(id);
      const using = r?.using?.state?.().stance?.id, taken = new Set([...standing.map((x) => x.sat), using].filter(Boolean)), at = placeAll(h, inn, was, taken); for (const p of inn) at.get(p.id).act = p.act; places.set(key, at);
      const mine = room.id, f = folk.current; if (f) {
        const from = (id) => { if (first) return null; const w = was.get(id); return w?.room === mine ? null : wayTo(h, mine, w ? w.room : '') || wayTo(h, mine, ''); }, gone = new Map(); for (const [id, w] of was) if (w.room === mine && at.get(id)?.room !== mine) gone.set(id, doubles.has(id) ? null : wayTo(h, mine, at.get(id)?.room || '') || wayTo(h, mine, ''));
        f.tell(inn.filter((p) => at.get(p.id).room === mine).map((p) => { const l = at.get(p.id), s = seenAs(p.id, byId.get(p.id), p); return { id: p.id, name: s.name, sig: s.sig, look: s.look, small: s.small, piece: l.piece, n: l.n, how: l.how, act: p.act.k, feel: feelOf(p), job: p.act.craft || p.job, chat: p.chat && ids.has(p.chat.id) && at.get(p.chat.id)?.room === mine ? p.chat.id : null, from: from(p.id) }; }), gone); first = false;
      }
      const called = (id) => byId.get(id)?.title || life.people.find((p) => p.id === id)?.n || 'someone', rows = inn.map((p) => { const l = at.get(p.id), q2 = h.rooms.find((x) => x.id === l.room); return { id: p.id, name: called(p.id), icon: iconOf(p), doing: doingOf(p, life, keeper.town, called), room: l.room, floor: q2?.f, roomName: q2?.name || 'Unnamed room', near: l.room === mine }; }).sort((a, b) => b.near - a.near), s2 = JSON.stringify(rows); if (s2 !== sig) { sig = s2; setHere(rows); }
    };
    look(); const timer = setInterval(look, 400); return () => clearInterval(timer);
  }, [keeper, town, people.ready, turned, room.id, live, byId]);

  const change = (f) => keeper?.change(f), nameOf = (id) => byId.get(id)?.title || keeper?.life?.people.find((p) => p.id === id)?.n || 'Someone';
  const cards = useMemo(() => [...byId.values()].filter((e) => e.world_id === world?.id), [byId, turned, world?.id]), mine = useMemo(() => new Map(cards.map((e) => [e.id, e])), [cards]);
  const goTo = (id) => { const q = here.find((x) => x.id === id); if (!q) return; if (!q.near) { go(q.floor, q.room); return; } const w = folk.current?.where(id); if (!w || !live) return; let best = null; for (let i = 0; i < 12; i++) { const a = w.yaw + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.5, d = 1.7, c = live.clear(w.x + Math.sin(a) * d, w.z + Math.cos(a) * d), off = Math.abs(Math.hypot(c.x - w.x, c.z - w.z) - d) + i * 0.05; if (S.area.inside(c.x, c.z) && (!best || off < best.off)) best = { off, ...c }; } if (best) live.go({ x: best.x, z: best.z, yaw: Math.atan2(best.x - w.x, best.z - w.z), pitch: Math.max(-0.6, Math.atan2(w.high - 1.6, Math.hypot(best.x - w.x, best.z - w.z))) }, 900); };
  const said = useCallback((id) => { const p = keeper?.life?.people.find((q) => q.id === id); return p ? { title: nameOf(id), stat: `${iconOf(p)} ${doingOf(p, keeper.life, keeper.town, nameOf)} · click to see how they are` } : null; }, [keeper, byId]);
  const shown = () => { setOpen(false); setChosen(null); };
  const t = { keeper, chosen, spotting: null, cards: people.ready ? cards : null, byId: mine, most: MOST_PEOPLE, nameOf, close: shown, choose: setChosen, change, goTo, spot: () => {},
    bring: (ids) => { if (keeper?.town) change((l) => bringIn(l, keeper.town, ids, mine, cards)); }, begin: (n = 4) => { if (keeper?.town) change((l) => beginWith(l, keeper.town, n)); }, leaveTown: (id) => { change((l) => moveOut(l, id)); setChosen(null); },
    inside: { name: map.name, here, reach: (id) => here.some((q) => q.id === id) } };
  const near = here.filter((q) => q.near).length;
  return { on: !!town, town: town?.map, here, hidden: Math.max(0, near - mostHere()), t, said, open, toggle: () => (open ? shown() : setOpen(true)), pick: (id) => { setChosen(id); setOpen(true); } };
}
