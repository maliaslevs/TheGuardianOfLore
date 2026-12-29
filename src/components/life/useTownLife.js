import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { fetchAll } from '@/lib/fetchAll';
import { isSettlement } from '@/lib/landscape/places3d';
import { dockOf } from '@/lib/landscape/harbourLife';
import { createTownsfolk } from '@/lib/landscape/townsfolk';
import { FIELD, newField } from '@/lib/life/farm';
import { PEN, newPen, roomIn } from '@/lib/life/herd';
import { lifeOf, livesOn } from '@/lib/life/keep';
import { MOST_PEOPLE, freshId, moveOut, tell } from '@/lib/life/life';
import { beginWith, bringIn, liveOn, seenAs, tailsIn } from '@/lib/life/settlers';
import { plainly } from '@/lib/character/wearKinds';
import { giveFish } from '@/lib/life/seafood';
import { landings } from '@/lib/sea/fishing';
import { useSaver } from '@/lib/saveHub';
import useKept from '@/hooks/useKept';

// The life of the towns on a 3D map: which one is awake, its people and all that can be done to it.
//   core: the map's own workings (see Map3D) · clock: the planet's (see worldClock) · labels: the element names are written in
export default function useTownLife({ core, ready, clock, world, labels, shown = true, nameOf: called }) {
  const nameAt = useRef(() => ''); nameAt.current = (b) => called?.(b) || '';
  const [open, setOpen] = useState(null), [chosen, setChosen] = useState(null), [spotting, setSpotting] = useState(null), [awake, setAwake] = useState(null), [cards, setCards] = useState(null), [, again] = useReducer((n) => n + 1, 0);
  const me = useKept('walkAs', null)[0]?.who?.replace(/^e:/, '') || ''; // (who you walk as isn't in the street a second time, for as long as you do; otherwise they live there like everybody else)
  const live = useRef({}); live.current = { open, chosen, spotting, awake, clock, shown, me, worldId: world?.id }; const worldId = world?.id || null, byId = useMemo(() => new Map((cards || []).map((e) => [e.id, e])), [cards]), who = useRef(byId); who.current = byId; const tails = useMemo(() => (cards ? tailsIn(cards) : null), [cards]), tailed = useRef(tails); tailed.current = tails;
  // open: { id: the town's pin, map } while its panel is open · awake: the town that is being lived in just now, the same way
  const wants = !!open || !!awake, asked = useRef(null);
  useEffect(() => { if (!wants || !worldId || asked.current === worldId) return; asked.current = worldId; fetchAll(base44.entities.LoreEntry, { world_id: worldId, category: 'character' }, 'title').then(setCards, (err) => { console.error(err); asked.current = null; }); }, [wants, worldId]);
  const mapId = (open || awake)?.map.id || null, keeper = mapId ? lifeOf(mapId) : null;
  useEffect(() => (keeper ? keeper.hear(again) : undefined), [keeper]);
  useEffect(() => { if (tails) keeper?.tails(tails); }, [keeper, tails, keeper?.life?.people.length]);
  const keepers = useRef(new Set()), some = (k) => [...keepers.current].some((q) => q[k]());
  useSaver({ busy: () => some('busy'), failed: () => some('failed'), flush: () => Promise.all([...keepers.current].map((q) => q.flush())) });

  const person = useCallback((id) => {
    const e = who.current.get(id), p = lifeOf(live.current.awake?.map.id || live.current.open?.map.id).life?.people.find((q) => q.id === id); const s = seenAs(id, e, p); return { ...s, look: plainly(s.look) };
  }, []);
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return undefined; const { near } = s.built, folk = createTownsfolk({ near, layer: s.built.layers.places, tags: labels.current, person }); let nextLook = 0, lastRun = 0, waters = null, catches = null;
    const take = (b) => { const k = b && lifeOf(b.map.id); if (k) { keepers.current.add(k); k.feed(b.map.life || '', (text) => base44.entities.WorldMap.update(b.map.id, { life: text })); if (b.map.world_id === undefined || b.map.world_id === live.current.worldId) k.tails(tailed.current); } return k; };
    // the towns that one can trade with: every other one on this map, the nearer the sooner back
    const others = (b) => { const m = near.metre, seen = new Set([b.map.id]); return [...near.buildings.all.values()].filter((q) => settled(q) && !seen.has(q.map.id) && !(livesOn(q.map) && take(q).life?.halt) && seen.add(q.map.id)).map((q) => ({ q, km: Math.hypot(q.x - b.x, q.z - b.z) / m / 1000 })).sort((p, q) => p.km - q.km).map(({ q, km }, i) => ({ q, km, port: i < 24 ? dockOf(near, q)?.sea || '' : '' })).filter(({ port }, i) => i < 6 || port).slice(0, 12).map(({ q, km, port }) => ({ port, sail: Math.round(Math.max(0.4, Math.min(3, km / 110)) * 10) / 10, id: q.map.id, name: nameAt.current(q) || q.map.name, days: Math.round(Math.max(0.5, Math.min(4, km / 40)) * 10) / 10, get life() { return livesOn(q.map) ? take(q).life : null; }, change: (f) => take(q).change(f) })); };
    const settled = (b) => !b.ghost && b.model.settlement && !b.sunk && isSettlement(b.map);
    const pickTown = () => {
      const all = near.buildings.all, mine = live.current.open && all.get(live.current.open.id); if (mine && settled(mine)) return mine; if (!live.current.shown) return null;
      const p = s.walk ? s.walk.me : s.controls.target, m = near.metre, up = s.walk ? 0 : s.camera.position.distanceTo(p) / m; if (up > 2600) return null; let best = null; for (const b of all.values()) { if (!settled(b) || !livesOn(b.map)) continue; const far = Math.hypot(b.x - p.x, b.z - p.z) / m - b.model.extent * 0.5; if (far < 900 && (!best || far < best.far)) best = { b, far }; } return best?.b || null;
    };
    // every so often: is another town nearer? Then: a moment of its life, and a picture of it → whether the map needs drawing
    s.folk = {
      frame(now) {
        const { clock: q } = live.current; if (now > nextLook) { nextLook = now + 600; if (s.waters !== waters) { waters = s.waters; catches = waters && landings(waters[1], waters[0]); lifeOf(folk.town?.map.id || '-').waters(catches); } const b = pickTown(), k = take(b); if (b !== folk.town) { lifeOf(folk.town?.map.id || '-').leave(); k?.trades(() => others(b)); k?.waters(catches); folk.show(b, k); setAwake(b ? { id: b.id, map: b.map } : null); s.scenery?.(); } }
        if (!folk.town) return false; const calm = s.still(); if (now - lastRun < (calm && !folk.walking ? 900 : s.walk ? 0 : 28)) return false; lastRun = now; const k = lifeOf(folk.town.map.id);
        liveOn(k, q);
        const el = s.renderer.domElement, got = folk.draw(now, s.camera, [el.clientWidth, el.clientHeight], { chosen: live.current.chosen, calm, me: s.walk?.walker ? live.current.me : '' }); if (got.laid) { s.renderer.shadowMap.needsUpdate = true; s.scenery?.(); } return got.near || got.laid;
      },
      // a click: a place that was asked for, or somebody → whether it was for us
      click(e) {
        if (!folk.town) return false; const { spotting: want } = live.current; if (want) { const g = s.ground(e); if (g) live.current.put(want, ...folk.spot(g.point.x, g.point.z)); return true; }
        const el = s.renderer.domElement, box = el.getBoundingClientRect(), hit = folk.pick(e.clientX - box.left, e.clientY - box.top, s.camera, [box.width, box.height]); if (!hit) return false; const wall = s.hit(e) && s.lastHit; if (wall && s.camera.position.distanceTo(wall) / near.metre < hit.far * 0.96) return false;
        const b = folk.town; setOpen({ id: b.id, map: b.map }); setChosen(hit.id); return true;
      },
      cover: () => folk.cover(), folk,
    };
    const away = () => { if (document.visibilityState === 'hidden') keepers.current.forEach((k) => k.leave()); }; document.addEventListener('visibilitychange', away); s.dirty = 4;
    return () => { document.removeEventListener('visibilitychange', away); keepers.current.forEach((k) => k.leave()); folk.dispose(); s.folk = null; s.scenery?.(); setAwake(null); s.dirty = 4; };
  }, [ready, core, labels, person]);
  useEffect(() => { core.current?.folk?.folk.look(); if (core.current) core.current.dirty = 4; }, [byId, open, chosen, core]);

  const folkNow = () => core.current?.folk?.folk, change = (f) => { const out = keeper?.change(f); folkNow()?.look(); if (core.current) core.current.dirty = 4; return out; };
  const added = (f, w, d) => { const at = folkNow()?.town && keeper?.town ? folkNow().room(w, d) : null; if (!at) { toast({ title: 'No room for it here', description: 'There is no free, dry ground near this town that is large enough.' }); return; } change((l) => f(l, at)); };
  live.current.put = (want, x, y) => { setSpotting(null); change((l) => { if (want.kind === 'send') { const p = l.people.find((q) => q.id === want.id); if (p) p.order = { at: [x, y] }; } else { const f = [...l.fields, ...l.pens].find((q) => q.id === want.id); if (f) { f.x = Math.round(x * 10) / 10; f.y = Math.round(y * 10) / 10; } } }); };
  useEffect(() => { if (!spotting) return undefined; const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setSpotting(null); } }; window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true); }, [spotting]);
  const api = {
    open, awake, chosen, spotting, keeper, cards, byId, me, most: MOST_PEOPLE, nameOf: (id) => byId.get(id)?.title || keeper?.life?.people.find((p) => p.id === id)?.n || 'Someone',
    show(pinId, map) { setOpen({ id: pinId, map }); setChosen(null); if (core.current) core.current.dirty = 4; }, close() { setOpen(null); setChosen(null); setSpotting(null); }, choose: setChosen, spot: setSpotting, change,
    // some characters come to live here
    bring(ids) {
      if (keeper?.town) change((l) => bringIn(l, keeper.town, ids, byId, cards));
    },
    // townspeople nobody has written about yet, to begin a town with
    begin(n = 4) { if (keeper?.town) change((l) => beginWith(l, keeper.town, n)); },
    // you bring the town that is near some fish of yours → its name, or '' when none is near · you eat: so does the one you walk as, if they live here
    give(name, n = 1) { const b = folkNow()?.town, k = b && lifeOf(b.map.id); if (!k?.life?.people.length) return ''; k.change((l) => { giveFish(l, name, n); tell(l, 'gift', { ...(l.people.some((p) => p.id === me) ? { p: me } : {}), of: [[name, n]] }); }); return nameAt.current(b) || b.map.name; },
    fed(much = 0.5) { const b = folkNow()?.town, k = b && lifeOf(b.map.id), p = me && k?.life?.people.find((q) => q.id === me); if (p) k.change(() => { p.needs.food = Math.min(1, p.needs.food + much); }); },
    get giveTo() { const b = awake; return b && lifeOf(b.map.id).life?.people.length ? nameAt.current(b) || b.map.name : ''; },
    leaveTown(id) { change((l) => moveOut(l, id)); setChosen(null); },
    addField: (w = FIELD.w, d = FIELD.d) => added((l, [x, y]) => l.fields.push({ ...newField(freshId(), x, y), w, d }), w, d), addPen: (w = PEN.w, d = PEN.d) => added((l, [x, y]) => l.pens.push({ ...newPen(freshId(), x, y), w, d }), w, d),
    // another size for a field or a paddock, where it is or, if there is no room for that, somewhere else near the town
    resize(f, w, d) {
      const l = keeper?.life, folk = folkNow(); if (!l || !folk) return; if (l.pens.includes(f) && roomIn(l, { ...f, w, d }) < 0) { toast({ title: 'Too small for its animals', description: 'Give some of them away first, or choose a larger size.' }); return; }
      const set = (at) => change((q) => { const g = [...q.fields, ...q.pens].find((o) => o.id === f.id); if (g) { g.w = w; g.d = d; if (at) [g.x, g.y] = at; } }); if (folk.grows(f, w, d)) { set(); return; }
      const at = folk.room(w, d, f.id); if (!at) { toast({ title: 'No room for that size', description: 'There is no free, dry ground near this town that is large enough.' }); return; } set(at); toast({ title: 'Moved to where it fits', description: 'There was not enough free ground around it.' });
    },
    // to look at somebody, a field or a paddock
    goTo(id) { const s = core.current, at = folkNow()?.where(id); if (!s?.built || !at) return; if (s.walk) { const m = s.built.near.metre; s.walk.stand(at.x + 3 * m, at.z + 4 * m, Math.atan2(3, 4)); s.dirty = 4; return; } const { near } = s.built, d = Math.max(near.closest, 26 * near.metre), t = s.controls.target.clone().set(at.x, near.heightHere(at.x, at.z) * near.flatAt(d), at.z); s.go(t.clone().add(s.camera.position.clone().sub(s.controls.target).setY(0).normalize().multiplyScalar(d * 0.78).setY(d * 0.55)), t); },
  };
  return api;
}
