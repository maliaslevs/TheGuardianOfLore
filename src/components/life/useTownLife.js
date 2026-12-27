import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { fetchAll } from '@/lib/fetchAll';
import { immediateFamily } from '@/lib/immediateFamily';
import { parseAppearance } from '@/lib/character/catalog';
import { isSettlement } from '@/lib/landscape/places3d';
import { createTownsfolk } from '@/lib/landscape/townsfolk';
import { FIELD, newField } from '@/lib/life/farm';
import { PEN, newPen } from '@/lib/life/herd';
import { guessJob } from '@/lib/life/jobs';
import { lifeOf, livesOn } from '@/lib/life/keep';
import { jobWanted, madeUp } from '@/lib/life/grow';
import { MOST_PEOPLE, freshId, moveOut, newPerson, settleIn } from '@/lib/life/life';
import { readAt } from '@/lib/worldClock';
import { useSaver } from '@/lib/saveHub';

const json = (s) => { try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const plainLook = parseAppearance(''), HUES = ['#7c5a3a', '#4b6b4a', '#7b3f3f', '#3f5673', '#8a7440', '#5d4a6b', '#6b6b63'], hashOf = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
// a character without an appearance of their own yet: everyday clothes, always the same for the same one
const everyday = (id) => { const h = hashOf(id), pick = (l, k) => l[Math.floor(h / k) % l.length]; return { ...plainLook, primary: pick(HUES, 1), secondary: pick(['#3b342c', '#4a4338', '#2f3640'], 7), hair: pick(['short', 'long', 'bun', 'ponytail', 'short'], 3), hairColor: pick(['#0f0d0c', '#3b2a1a', '#7b4a26', '#a33b20', '#8c8478'], 11), skin: pick(['#f6d7c3', '#e0ac8a', '#c68863', '#8d5524', '#5c3a21'], 13), legs: h % 3 ? 'pants' : 'skirt' }; };
const jobOf = (e) => { const f = json(e.structured_fields), age = parseFloat(f.Age); if (age > 0 && age < 13) return 'child'; return guessJob([f.Occupation, f.Career, f.Role, f.Profession, f.Title].flat().filter(Boolean).join(' ')); };

// The life of the towns on a 3D map: which one is awake, its people and all that can be done to it.
//   core: the map's own workings (see Map3D) · clock: the planet's (see worldClock) · labels: the element names are written in
export default function useTownLife({ core, ready, clock, world, labels, shown = true, nameOf: called }) {
  const nameAt = useRef(() => ''); nameAt.current = (b) => called?.(b) || '';
  const [open, setOpen] = useState(null), [chosen, setChosen] = useState(null), [spotting, setSpotting] = useState(null), [awake, setAwake] = useState(null), [cards, setCards] = useState(null), [, again] = useReducer((n) => n + 1, 0);
  const live = useRef({}); live.current = { open, chosen, spotting, awake, clock, shown }; const worldId = world?.id || null, byId = useMemo(() => new Map((cards || []).map((e) => [e.id, e])), [cards]), who = useRef(byId); who.current = byId;
  // open: { id: the town's pin, map } while its panel is open · awake: the town that is being lived in just now, the same way
  const wants = !!open || !!awake, asked = useRef(null);
  useEffect(() => { if (!wants || !worldId || asked.current === worldId) return; asked.current = worldId; fetchAll(base44.entities.LoreEntry, { world_id: worldId, category: 'character' }, 'title').then(setCards, (err) => { console.error(err); asked.current = null; }); }, [wants, worldId]);
  const mapId = (open || awake)?.map.id || null, keeper = mapId ? lifeOf(mapId) : null;
  useEffect(() => (keeper ? keeper.hear(again) : undefined), [keeper]);
  const keepers = useRef(new Set()), some = (k) => [...keepers.current].some((q) => q[k]());
  useSaver({ busy: () => some('busy'), failed: () => some('failed'), flush: () => Promise.all([...keepers.current].map((q) => q.flush())) });

  const person = useCallback((id) => {
    const e = who.current.get(id), p = lifeOf(live.current.awake?.map.id || live.current.open?.map.id).life?.people.find((q) => q.id === id), job = p?.job; return { name: e?.title || p?.n || '…', look: e?.appearance ? parseAppearance(e.appearance) : everyday(id), sig: `${e?.title || p?.n || ''}|${e?.appearance?.length || 0}|${e?.updated_date || ''}|${job === 'child'}`, small: job === 'child' };
  }, []);
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return undefined; const { near } = s.built, folk = createTownsfolk({ near, layer: s.built.layers.places, tags: labels.current, person }); let nextLook = 0, lastRun = 0;
    const take = (b) => { const k = b && lifeOf(b.map.id); if (k) { keepers.current.add(k); k.feed(b.map.life || '', (text) => base44.entities.WorldMap.update(b.map.id, { life: text })); } return k; };
    // the towns that one can trade with: every other one on this map, the nearer the sooner back
    const others = (b) => { const m = near.metre, seen = new Set([b.map.id]); return [...near.buildings.all.values()].filter((q) => settled(q) && !seen.has(q.map.id) && seen.add(q.map.id)).map((q) => ({ q, km: Math.hypot(q.x - b.x, q.z - b.z) / m / 1000 })).sort((p, q) => p.km - q.km).slice(0, 6).map(({ q, km }) => ({ id: q.map.id, name: nameAt.current(q) || q.map.name, days: Math.round(Math.max(0.5, Math.min(4, km / 40)) * 10) / 10, get life() { return livesOn(q.map) ? take(q).life : null; }, change: (f) => take(q).change(f) })); };
    const settled = (b) => !b.ghost && b.model.settlement && !b.sunk && isSettlement(b.map);
    const pickTown = () => {
      const all = near.buildings.all, mine = live.current.open && all.get(live.current.open.id); if (mine && settled(mine)) return mine; if (!live.current.shown) return null;
      const p = s.walk ? s.walk.me : s.controls.target, m = near.metre, up = s.walk ? 0 : s.camera.position.distanceTo(p) / m; if (up > 2600) return null; let best = null; for (const b of all.values()) { if (!settled(b) || !livesOn(b.map)) continue; const far = Math.hypot(b.x - p.x, b.z - p.z) / m - b.model.extent * 0.5; if (far < 900 && (!best || far < best.far)) best = { b, far }; } return best?.b || null;
    };
    const envAt = (at) => { const { clock: q } = live.current, { year } = q, share = at / 24, r = readAt(year.epoch + share * year.hours * 3600, q.calendar, year), { look } = r; return { at, hour: ((at % 24) + 24) % 24, day: r.abs, season: r.season?.look && r.season.look !== 'none' ? r.season.look : null, rain: Math.max(look.wet || 0, (look.snow || 0) * 0.9, look.on ? (look.fresh || 0) * 0.55 : 0.4) * r.spell, year: year.days }; };
    // every so often: is another town nearer? Then: a moment of its life, and a picture of it → whether the map needs drawing
    s.folk = {
      frame(now) {
        const { clock: q } = live.current; if (now > nextLook) { nextLook = now + 600; const b = pickTown(), k = take(b); if (b !== folk.town) { lifeOf(folk.town?.map.id || '-').leave(); k?.trades(() => others(b)); folk.show(b, k); setAwake(b ? { id: b.id, map: b.map } : null); s.scenery?.(); } }
        if (!folk.town) return false; const calm = s.still(); if (now - lastRun < (calm ? 900 : s.walk ? 0 : 28)) return false; lastRun = now; const k = lifeOf(folk.town.map.id);
        if (q?.on) { const r = q.read(), day = q.daySeconds; k.run((r.abs + r.share) * 24, envAt, Number.isFinite(day) ? Math.max(120, (1.5 * day) / 24) : 120); }
        const el = s.renderer.domElement, got = folk.draw(now, s.camera, [el.clientWidth, el.clientHeight], { chosen: live.current.chosen, calm }); if (got.laid) { s.renderer.shadowMap.needsUpdate = true; s.scenery?.(); } return got.near || got.laid;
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
    open, awake, chosen, spotting, keeper, cards, byId, most: MOST_PEOPLE, nameOf: (id) => byId.get(id)?.title || keeper?.life?.people.find((p) => p.id === id)?.n || 'Someone',
    show(pinId, map) { setOpen({ id: pinId, map }); setChosen(null); if (core.current) core.current.dirty = 4; }, close() { setOpen(null); setChosen(null); setSpotting(null); }, choose: setChosen, spot: setSpotting, change,
    // some characters come to live here
    bring(ids) {
      if (!keeper?.town) return; change((l) => { for (const id of ids) { if (l.people.length >= MOST_PEOPLE || l.people.some((p) => p.id === id)) continue; const e = byId.get(id); if (!e) continue; let kin = []; try { const f = immediateFamily(e, cards); kin = [...f.parents, ...f.partners, ...f.siblings, ...f.children].map((q) => q.id); } catch (err) { console.warn(err); } settleIn(l, keeper.town, newPerson(id, { job: jobOf(e), kin, rise: 6 + (hashOf(id) % 5) * 0.25 })); } });
    },
    // townspeople nobody has written about yet, to begin a town with
    begin(n = 4) { if (!keeper?.town) return; change((l) => { for (let i = 0; i < n && l.people.length < MOST_PEOPLE; i++) { const p = madeUp(l, Math.random, { job: ['farmer', 'builder', 'woodcutter', 'miner'].find((j) => !l.people.some((q) => q.job === j)) || jobWanted(l, keeper.town) }); settleIn(l, keeper.town, newPerson(p.id, p)); } }); },
    leaveTown(id) { change((l) => moveOut(l, id)); setChosen(null); },
    addField: () => added((l, [x, y]) => l.fields.push(newField(freshId(), x, y)), FIELD.w, FIELD.d), addPen: () => added((l, [x, y]) => l.pens.push(newPen(freshId(), x, y)), PEN.w, PEN.d),
    // to look at somebody, a field or a paddock
    goTo(id) { const s = core.current, at = folkNow()?.where(id); if (!s?.built || !at) return; if (s.walk) { const m = s.built.near.metre; s.walk.stand(at.x + 3 * m, at.z + 4 * m, Math.atan2(3, 4)); s.dirty = 4; return; } const { near } = s.built, d = Math.max(near.closest, 26 * near.metre), t = s.controls.target.clone().set(at.x, near.heightHere(at.x, at.z) * near.flatAt(d), at.z); s.go(t.clone().add(s.camera.position.clone().sub(s.controls.target).setY(0).normalize().multiplyScalar(d * 0.78).setY(d * 0.55)), t); },
  };
  return api;
}
