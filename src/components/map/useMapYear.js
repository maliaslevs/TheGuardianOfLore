import { useEffect, useRef } from 'react';
import { createFall, fallsWhen } from '@/lib/landscape/falling';
import { landTakes } from '@/lib/landscape/yearLook';
import { FARMING, seasonGrowth } from '@/lib/farming';
import { sunAt } from '@/lib/seasons';
import { skyAt } from '@/lib/sky';

// Lets the 3D map follow the planet's clock: the season on its land, the light of the day, what falls from the sky and how its fields stand.
//   core: the map's scene · shown: { seasons, days, falling } · brushing: a brush at work sees the land as it is saved, in plain daylight
export default function useMapYear({ core, ready, clock, shown, brushing, still }) {
  const live = useRef({}), again = useRef(null); live.current = { ...shown, brushing };
  useEffect(() => {
    const s = core.current, near = s?.built?.near; if (!ready || !near || !clock) return undefined;
    const fall = createFall(s.scene), { land } = s.editor; let lit = null, was = null, crops = ''; s.fall = fall;
    const light = (h) => { s.light(h); s.sky.light(h); s.walk?.light(h); near.year.night(h?.night || 0); };
    const fields = (r) => { // the crops sown in rows, as they stand at this time of the year; kept apart from the map itself
      const groves = land.trees?.groves?.filter((g) => Number.isFinite(g?.rows)) || []; if (!groves.length && !land.season) return;
      const kinds = [...new Set(groves.flatMap((g) => g.mix.map((l) => l[0])))].filter((k) => FARMING[k]), grows = r && clock.state.fields && clock.year.any && kinds.length ? new Map(kinds.map((k) => [k, seasonGrowth(k, clock.year, r.day + r.share)])) : null, key = grows ? JSON.stringify([...grows]) : '';
      if (key === crops) return; crops = key; land.season = grows && ((k) => grows.get(k) ?? null); s.built.touch({ x0: 0, y0: 0, x1: land.cols - 1, y1: land.rows - 1 }, { trees: true }); s.wake();
    };
    let turn = 0; const step = () => {
      if (core.current !== s || s.built?.near !== near || (clock.daySeconds > 200 && turn++ % 3)) return; const { seasons, days, falling, brushing } = live.current, r = clock.on ? clock.read() : null, look = r && seasons && !brushing ? r.look : null, walk = s.walk || null;
      const bare = near.year.u.yearA.value.z, snow = near.year.u.yearA.value.x; if (near.setYear(look)) { s.wake(); const a = near.year.u.yearA.value; if (Math.abs(a.z - bare) + Math.abs(a.x - snow) > 0.004) s.renderer.shadowMap.needsUpdate = true; }
      const day = r && (walk || (days && !brushing)), sun = day && (clock.daySeconds < 40 ? sunAt(0.5, r.lit) : r.sun), now = day ? { share: sun.along + (sun.day ? 0 : 2), sky: skyAt(sun, r.look, clock.year.lean, seasons ? r.spell : 0), walk } : null; // (when days fly by, the light stays that of noon)
      if (!now ? lit : !lit || lit.walk !== walk || Math.abs(now.share - lit.share) > 0.0012 || lit.sky.top !== now.sky.top || Math.abs(lit.sky.cover - now.sky.cover) > 0.01 || lit.sky.low !== now.sky.low) { lit = now; light(now?.sky || null); s.wake(); }
      let what = null; if (r && walk && falling && seasons && !walk.under && !still()) { const [x, y] = s.built.fromTable(walk.me.x, walk.me.z), [gx, gy] = land.cell(x, y); what = fallsWhen(r.look, landTakes(land.ground(gx, gy).id), r.spell); } const any = fall.set(what, now ? 1 - now.sky.night : 1); if (any || was) s.wake(); was = any;
      fields(brushing ? null : r);
    };
    const at = () => { turn = 0; step(); }; at(); again.current = at; const t = setInterval(step, 66), deaf = clock.hear(at);
    return () => { clearInterval(t); deaf(); again.current = null; fall.dispose(); if (s.fall === fall) s.fall = null; const had = land.season; land.season = null; if (core.current !== s || s.built?.near !== near) return; if (lit) light(null); if (had) { s.built.touch({ x0: 0, y0: 0, x1: land.cols - 1, y1: land.rows - 1 }, { trees: true }); } near.setYear(null); s.wake(); };
  }, [ready, clock]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { again.current?.(); }, [shown, brushing]);
}
