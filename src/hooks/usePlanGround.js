import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planMiddle, parseLook } from '@/lib/landscape/planBuilding';
import { placeKind } from '@/lib/landscape/places3d';
import { metresOf } from '@/lib/room/planLook';
import { heldBy, slid, turned } from '@/lib/planSpot';
import { fine } from '@/lib/roadPath';
import { kmPerMapUnit } from '@/lib/mapScale';
import { TOWN_M } from '@/lib/landscape/settlement';
import { useSaver } from '@/lib/saveHub';
import useKept from '@/hooks/useKept';

// The land a floorplan's building stands on, shown faintly under the plan, and the building's place on it.
//   The building is held by a spot of its plan (see planSpot): drawing a wall on one side grows it on that side, and everything
//   else stays where it is on the land. Its pin, which marks the middle, is moved to match.
//   → pin: the place it is shown at (null: it stands on no map) · places: all of them · draw(ctx, c, { paper, much })
const LEAST = 220;
export default function usePlanGround({ map, maps, pins, world, planRef, type, onPlace, redraw, remember }) {
  const [shown, setShown] = useKept('plan_ground', true), [want, setWant] = useState(null), [ready, setReady] = useState(0), [failed, setFailed] = useState(false), [, tell] = useState(0);
  // (not where it is bigger inside than out: what stands there then is something else)
  const places = useMemo(() => (pins || []).filter((p) => p.linked_map_id === map.id && !String(p.id).startsWith('tmp-') && !parseLook(p.building_look).inner).map((pin) => ({ pin, host: (maps || []).find((m) => m.id === pin.map_id) })).filter((q) => q.host && placeKind(q.host) !== 'floorplan')
    .sort((a, b) => String(a.pin.created_date || '').localeCompare(String(b.pin.created_date || ''))), [pins, maps, map.id]);
  const here = places.find((q) => q.pin.id === want) || places[0] || null, pin = here?.pin || null, host = here?.host || null;
  const per = useMemo(() => (!host ? 1 : ['town', 'city', 'hamlet'].includes(placeKind(host)) ? TOWN_M : (kmPerMapUnit(host, maps, world?.planet_radius_km) || 1) * 1000), [host, maps, world?.planet_radius_km]);
  const spot = useRef(null), first = useRef(null), notes = useRef(new WeakMap()), sent = useRef(null), timer = useRef(0), going = useRef(0), got = useRef(null), known = useRef(null), turnOf = useRef(0), stepped = useRef(0), about = useRef(null);
  const live = useRef({}); live.current = { pin, per, type, onPlace, map, pins, maps, world, host, redraw, remember };
  const metre = () => metresOf(planRef.current);

  // ── its place ──
  const read = () => { const { pin: p, type: t } = live.current; if (!p || !planRef.current) { spot.current = null; return; } const { turn, size } = parseLook(p.building_look); spot.current = { at: planMiddle(planRef.current, t).at, x: p.x, y: p.y, turn, size }; first.current = { ...spot.current, pin: p.id }; notes.current = new WeakMap(); sent.current = null; turnOf.current = turn; };
  // where it stands now, or nothing where that is no news
  const news = ({ pin: p, per: k, type: t }) => { const s = spot.current; if (!p || !s || !planRef.current) return null; const mid = planMiddle(planRef.current, t);
    if (!mid.drawn) spot.current = { ...s, at: mid.at }; else spot.current = heldBy(s, mid.at, metre(), k); // (with nothing drawn yet, a plain building of its kind stands there)
    const { x, y, turn } = spot.current, was = sent.current || { x: p.x, y: p.y, turn: parseLook(p.building_look).turn }, moved = Math.hypot(x - was.x, y - was.y) * k > 0.004, spun = Math.abs(turn - was.turn) > 0.004; if (!moved && !spun) return null;
    return { to: { x: fine(x), y: fine(y), turn }, patch: { ...(moved ? { x: fine(x), y: fine(y) } : {}), ...(spun ? { building_look: lookWith(p.building_look, turn) } : {}) } }; };
  const flush = useCallback(() => {
    if (!timer.current) return; clearTimeout(timer.current); timer.current = 0; const mine = about.current, q = mine && news(mine), { pin: p } = mine || {}, put = live.current.onPlace; if (!q || !put) return;
    sent.current = q.to; going.current++; Promise.resolve(put(p, q.patch)).catch((err) => console.error(err)).finally(() => { going.current--; tell((n) => n + 1); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = () => { const { pin: p, per: k, type: t, onPlace: put } = live.current; if (!spot.current || !put) return; about.current = { pin: p, per: k, type: t }; /* (by the time it is sent, another plan may be open) */ clearTimeout(timer.current); timer.current = setTimeout(flush, 700); };
  useSaver({ busy: () => !!timer.current || going.current > 0, flush });
  useEffect(() => { const hide = () => { if (document.visibilityState === 'hidden') flush(); }; window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hide); return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); }; }, [flush]);
  // another building, another of its places, or moved by someone else (or a move that could not be saved was taken back)
  const at = pin && `${map.id}|${pin.id}|${per}`, turn0 = pin ? parseLook(pin.building_look).turn : 0, was = useRef(null);
  useEffect(() => { const s = sent.current, ours = was.current === at && s && Math.hypot(s.x - pin.x, s.y - pin.y) * per < 0.01 && Math.abs(s.turn - turn0) < 0.01; if (ours || (was.current === at && timer.current)) return; was.current = at; read(); live.current.redraw(); tell((n) => n + 1); }, [at, pin?.x, pin?.y, turn0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { flush(); clearTimeout(stepped.current); stepped.current = 0; }, [at, flush]);

  // ── the land round it ──
  const hostId = host?.id, wanted = !!shown && !!pin;
  useEffect(() => { known.current = null; got.current = null; setFailed(false); }, [hostId, wanted]);
  const [far, setFar] = useState(0); // counts up when it was moved out of what was made ready
  useEffect(() => {
    if (!wanted) { live.current.redraw(); return undefined; } let on = true; const alive = () => on;
    (async () => {
      const lib = await import('@/lib/planGround'), { host: h, pins: all, maps: list, world: w, type: t, pin: p } = live.current; if (!on || !spot.current) return;
      known.current ||= await lib.readGround(h, { maps: list, pins: all, world: w }); if (!on) return;
      const mid = planMiddle(planRef.current, t), R = Math.min(700, Math.max(LEAST, Math.hypot(...mid.size) * metre() * spot.current.size * 1.6)), made = await lib.groundRound(known.current, [spot.current.x, spot.current.y], R, { pins: all, maps: list, self: p.id, alive });
      if (made && on) { got.current = { ...made, draw: lib.drawGround }; setReady((n) => n + 1); live.current.redraw(); }
    })().catch((err) => { console.error(err); if (on) setFailed(true); });
    return () => { on = false; };
  }, [hostId, at, wanted, far]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = () => { const g = got.current, s = spot.current; if (g && s && !g.old && Math.hypot(s.x - g.spot[0], s.y - g.spot[1]) * g.per > g.R * 0.3) { g.old = true; setFar((n) => n + 1); } };

  const show = () => { turnOf.current = spot.current?.turn || 0; look(); live.current.redraw(); };
  return {
    pin, host, places, choose: setWant, shown: !!shown, setShown, ready, loading: wanted && !got.current && !failed, failed, get turn() { return turnOf.current; },
    draw(ctx, c, o) { const g = got.current; if (wanted && g && spot.current) g.draw(ctx, g, spot.current, { c, metre: metre(), ...o }); },
    // moving it: grab() → where it was; slide(by: squares, from) ; done() once let go (soon: several steps in a row are one to undo)
    grab: () => spot.current, slide(by, from = spot.current) { if (from) { spot.current = slid(from, by, metre(), live.current.per); look(); } },
    done(soon = false) { settle(); tell((n) => n + 1); if (!soon) { live.current.remember(); return; } clearTimeout(stepped.current); stepped.current = setTimeout(() => { stepped.current = 0; live.current.remember(); }, 600); },
    turnTo(deg, { rest = true } = {}) { const s = spot.current; if (!s || !Number.isFinite(deg)) return; const mid = planMiddle(planRef.current, type).at; spot.current = turned(heldBy(s, mid, metre(), per), deg); settle(); show(); tell((n) => n + 1); if (rest) { clearTimeout(stepped.current); stepped.current = setTimeout(() => { stepped.current = 0; live.current.remember(); }, 600); } },
    // the plan: note(step) keeps the place with a step to undo; back(step) goes back to it; shift: the drawing moved over its sheet; settle: it changed; again: read anew; rest: steps just taken are one to undo from here on
    rest() { if (stepped.current) { clearTimeout(stepped.current); stepped.current = 0; live.current.remember(); } },
    note(step) { if (spot.current) notes.current.set(step, { ...spot.current, pin: live.current.pin?.id }); },
    back(step) { const n = notes.current.get(step) || first.current; if (n && spot.current && n.pin === live.current.pin?.id) { const { pin: _p, ...s } = n; spot.current = s; show(); } },
    shift(dx, dy) { const s = spot.current; if (s) spot.current = { ...s, at: [s.at[0] + dx, s.at[1] + dy] }; }, settle, again() { if (!timer.current && !going.current) read(); },
  };
}
const lookWith = (look, turn) => { let l = {}; try { l = JSON.parse(look || '{}') || {}; } catch { /* none yet */ } if (turn) l.turn = turn; else delete l.turn; return JSON.stringify(l); };
