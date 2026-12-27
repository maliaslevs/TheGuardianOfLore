import React, { useEffect, useMemo, useState } from 'react';
import ClockChip from '@/components/clock/ClockChip';
import { Tick } from '@/components/clock/ClockPanel';
import { dockStyle } from '@/components/map/MapDock';
import useWorldClock from '@/hooks/useWorldClock';
import { TIMES, isNight } from '@/lib/room/outside';

// A place that is on no planet has a clock of its own.
export const adrift = (owner) => (owner ? { id: `adrift:${String(owner.id).replace('universe:', '')}`, name: owner.name, adrift: true } : null);

// Lets a room follow the planet's clock: what the windows show moves with it, and the room knows whether it is day or night.
//   world: the planet, or { id, name, adrift: true } for a room that is on none (see useWorldClock) · live: the running room · design, change: how it looks
//   → { seen: the design to draw with · night, flip(): the dial · wakes: whether sleeping can bring the morning
//       clock: the planet's own (see worldClock) · times, value, choose(v): the list of times to choose from · chip: the clock, for the top of the room }
export default function useRoomClock({ world, live, design, change }) {
  const time = useWorldClock(world), { clock } = time, on = !!clock?.on, follows = on && !design.time_fixed, [, turned] = useState(''), part = follows ? clock.scene().part : null;
  const seen = useMemo(() => (part && part !== design.time ? { ...design, time: part } : design), [design, part]);
  useEffect(() => {
    if (!live) return undefined; if (!follows) { live.setMoment(null); live.shadows('sun'); return undefined; }
    let was = null, lit = -9, turn = 0; const step = () => {
      if (!clock.on || (clock.daySeconds > 200 && was && turn++ % 4)) return; const r = clock.scene(), along = r.sun.along + (r.sun.day ? 0 : 2); if (was && was.year === clock.year && Math.abs(along - was.along) < 0.0008 && Math.abs(r.abs + r.share - was.day) < 0.02) return;
      was = { along, year: clock.year, day: r.abs + r.share }; live.setMoment(r); if (Math.abs(along - lit) > 0.007) { lit = along; live.shadows('sun'); } setTurned(r.part);
    }, setTurned = (p) => turned(p);
    step(); const t = setInterval(step, 62), deaf = clock.hear(() => { was = null; step(); }); return () => { clearInterval(t); deaf(); };
  }, [live, clock, follows]);

  const night = isNight(seen.time), wakes = !follows || clock.canJump, own = (patch) => change({ ...patch, ...(follows ? { time_fixed: true } : {}) });
  // Day or night. The dial moves the planet's clock on; without one, going back to day brings back the time of day there was.
  const flip = () => { if (follows && clock.canJump) { if (night) clock.toMorning(); else clock.toNight(); } else own(night ? { time: design.time_was && !isNight(design.time_was) ? design.time_was : 'day' } : { time: 'night', time_was: design.time }); };
  const choose = (v) => change(v === 'planet' ? { time_fixed: undefined } : { time: v, ...(on ? { time_fixed: true } : {}) });
  const chip = world && clock ? (className, style) => (
    <ClockChip world={world} {...time} className={className} style={style} panel={{ className: 'fixed right-4 top-16 z-20 max-h-[calc(100dvh-6rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto rounded-xl p-3 text-xs shadow-2xl', style: dockStyle }}>
      <Tick on={follows} onChange={(v) => change({ time_fixed: v ? undefined : true })}>This room follows it</Tick>
    </ClockChip>) : null;
  return { seen, night, flip, wakes, follows, times: on ? [['planet', world?.adrift ? 'The clock: day and night pass' : 'The planet’s clock'], ...TIMES] : TIMES, value: follows ? 'planet' : design.time, choose, chip, clock };
}
