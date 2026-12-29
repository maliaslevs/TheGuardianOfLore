import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMarkSpot } from '@/lib/tutorialSpot';

import BannerSettings from '@/components/room/BannerSettings';
import MetreSlider from '@/components/room/MetreSlider';
import RoomColours from '@/components/room/RoomColours';
import RoomFrame from '@/components/room/RoomFrame';
import { KINDS, SCREEN_ART } from '@/components/room/roomKinds';
import { OUTSIDE, ROOM_TYPES, SWAYS, outsideOf, switchTheme, themeOf } from '@/lib/room/design';
import { addDayNight } from '@/lib/room/dayNight';
import { addUniverse } from '@/lib/room/extras';
import useRoomClock, { adrift } from '@/components/room/useRoomClock';
import { dreamLand } from '@/lib/room/outside';
import { raiseRoom } from '@/lib/room/raise';
import { seaLand } from '@/lib/room/sail';
import { slotOf } from '@/lib/room/slots';
import { createView } from '@/lib/room/views';
import WeatherFields from '@/components/room/WeatherFields';

const field = 'mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const NONE = [];

// A control room of any kind, for a planet or for a whole universe: its
// furniture (or its screens) opens the library, its windows look onto the land
// or into space, and Settings changes everything about it.
//   scope: 'world' | 'universe' · owner: the planet or universe · design, change: from useRoomDesign
//   sections: [{ key, title, to | act, stat, lines … }], placed on whatever this kind of room has for them
//   globe: the planet on the globe · bodies: planets outside, when that is space · system: { worlds, centre } above the ship's table
//   size: { width, depth } · showLand(space, high, on, out): draws the land or sea outside, if it is somewhere real
//   fresh: nobody has set it up yet, so it begins with choosing what kind it is; onFresh: that is done
//   annex: the rooms added to it (see hooks/useAnnex), plot: their tab of Edit room · fit(room): puts in more, once all that is there · onAct(section, frame): anything that isn't a page · extra: more settings, for what is outside
export default function ControlRoom({ frame, fresh = false, onFresh, scope, owner, design, change, sections, subtitle, label, spot, size = {}, world = null, moons = NONE, globe, mapsOf, bodies = NONE, system, annex = null, fit, plot, showLand, facing, onAct, onUsed, onWorld, canBack, onBackTo, onClassic, classicTitle, onNoGraphics, links, extra, children }) {
  useMarkSpot(scope === 'world' ? 'control' : ''); const own = useRef(null), at = frame || own, stay = useRef(false); // stay: Settings stays open while the room is rebuilt
  const kind = themeOf(design), K = KINDS[kind], out = outsideOf(design, scope);
  const [live, setLive] = useState(null); // the running room
  const time = useRoomClock({ world: scope === 'world' ? owner : adrift(owner), live, design, change }), { seen, night, flip } = time; // seen: how it looks at this time of day
  const seed = useMemo(() => [...owner.id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7), [owner.id]);

  const stations = useMemo(() => [...sections, { key: 'daynight', title: night ? 'Switch to day' : 'Switch to night', act: 'daynight', near: true, quiet: true, stat: `The sun and moon dial · ${night ? 'night' : 'day'} outside now` }]
    .map((s) => { const id = slotOf(kind, scope, s.key); return { ...s, id: id || `menu-${s.key}`, role: s.key, kind: SCREEN_ART[s.key] || 'grid', near: s.near || (!id && !!s.act) }; })
    .sort((a, b) => (a.key === 'door') - (b.key === 'door')), [sections, kind, scope, night]);

  // ── what is outside, on the globe and above the table ──
  useEffect(() => { if (!globe || !live) return; const a = [globe, mapsOf(globe.id)]; live.ship.setPlanet?.(...a); live.decor.feed('planet', a); }, [live, globe, mapsOf]);
  useEffect(() => { if (!live) return; const a = [system?.worlds || NONE, mapsOf, system?.centre]; live.ship.setSystem?.(...a); live.decor.feed('system', a); }, [live, system, mapsOf]);
  useEffect(() => { live?.space.setBodies?.(bodies, mapsOf); }, [live, bodies, mapsOf]);
  useEffect(() => {
    if (!live?.space.show) return undefined;
    let on = true; const high = K.high || 0, dream = () => live.space.show({ heading: [0, -1], up: Math.max(high, out === 'sea' ? 3 : 1.2), land: (out === 'sea' ? seaLand : dreamLand)(seed) });
    (async () => {
      try { if (!showLand || !(await showLand(live.space, high, () => on, out))) { if (on) dream(); } } catch (err) { console.error('The view could not be drawn', err); if (on) dream(); }
      if (on) live.shadows();
    })();
    return () => { on = false; };
  }, [live, showLand, K, seed, out]);
  useEffect(() => { live?.shadows(); }, [live, seen.time]);
  useEffect(() => { if (seen.time !== 'clock' || !live) return undefined; const t = setInterval(() => { live.setDesign(seen); live.shadows(); }, 60000); return () => clearInterval(t); }, [live, seen]);

  const act = (s, f) => { if (s.act === 'daynight') flip(); else if (s.act === 'settings') f.settings(); else if (!annex?.onAct(s, f)) onAct(s, f); };
  const rebuild = (patch, whole) => { stay.current = true; change(patch, whole); };
  const look = useMemo(() => ({ ...K.glass(design), main: design.screens, accent: design.accent, titles: design.font_title, words: design.font_text }), [design, K]);
  const plain = [size.width, size.depth].map((n) => Math.round((n || 8.4) * 2) / 2), sized = kind !== 'ship' && !!(design.wide || design.deep), w = (sized && design.wide) || plain[0], d = (sized && design.deep) || plain[1], tall = Math.max(0, Number(design.tall) || 0);
  const fits = [kind === 'ship' ? '' : `${w}×${d}`, tall ? `+${tall}` : ''].join('');
  const make = () => {
    const room = addDayNight(K.make({ look: design.look, width: w, depth: d, free: sized, tall, landed: out !== 'space' }), kind); if (scope === 'universe' && kind !== 'ship') addUniverse(room, kind); if (tall && K.cut) raiseRoom(room, tall, K.cut[design.look] || K.cut.any); annex?.fit(room); fit?.(room);
    return { room, outside: createView({ out, kind, world, moons, round: !!K.round, clear: kind === 'ship' ? undefined : Math.max(9, Math.hypot(w, d) / 2 + 0.7), indoors: typeof K.indoors === 'function' ? K.indoors(design.look) : K.indoors }) };
  };

  return (
    <RoomFrame key={`${kind}:${design.look}:${fits}:${out}:${annex?.key || ''}`} ref={at} name={owner.name} subtitle={subtitle} label={label} spot={spot} owner={scope === 'universe' ? { universe: owner.id } : { world: owner.id, universe: owner.universe_id }} place={{ theme: kind, look: design.look, size: fits, scope, looks: K.looks }}
      make={make} settingsOpen={stay.current || fresh} onRoom={(r) => { if (r) stay.current = false; setLive(r); annex?.onRoom(r); }} folds={kind === 'ship'} plot={plot}
      stations={stations} design={seen} look={look} onDesign={change} onAct={act} onUsed={onUsed} onWorld={onWorld} menuExtra={kind === 'ship' ? undefined : out === 'land' && facing ? `The window (looking ${facing})` : 'The window'}
      canBack={canBack} onBackTo={onBackTo} onNoGraphics={onNoGraphics} onClassic={onClassic} classicTitle={classicTitle}
      air={{ out }} links={links} night={night} onNight={flip} clock={time.chip} timed={time.follows} wakes={time.wakes}
      colours={(close, style, onPaint, onLamps) => (
        <RoomColours title="Control room settings" onPaint={onPaint} onLamps={onLamps} what={K.what} design={design} onChange={change} onClose={close} style={style} defaults={K.defaults} colours={out === 'space' && kind !== 'ship' ? [...K.colours, ['sky1', 'Space'], ['sky2', 'Nebula']] : K.colours} presets={K.presets} swatches={K.swatches} palette={K.colours} first={(
          <div className="space-y-3">
            {fresh && <div className="space-y-2 rounded-md border border-amber-300/60 bg-amber-200/10 p-2.5"><h3 className="text-sm font-bold">Set up the control room of {owner.name || 'this universe'}</h3>
              <p>Choose what kind of room it is. It is built around you at once, and you can change it again whenever you like under Edit room.</p>
              <button type="button" className="w-full rounded-md bg-amber-300 p-1.5 font-bold text-black hover:brightness-110" onClick={() => { onFresh(); close(); }}>Use this control room</button></div>}
            <div role="group" aria-label="Type of control room"><h3 className="mb-1.5 font-bold">Type of control room</h3>
              <div className="grid max-h-72 grid-cols-3 gap-1.5 overflow-y-auto pr-1">{ROOM_TYPES.map(([k, words]) => { const Icon = KINDS[k].icon; return <button key={k} aria-pressed={k === kind} onClick={() => { if (k !== kind) rebuild(switchTheme(design, k), true); }} className={`flex flex-col items-center gap-1.5 rounded-md border p-2 text-center leading-tight ${k === kind ? 'border-white bg-white/15 font-bold' : 'border-white/15 hover:border-white/50'}`}><Icon className="h-5 w-5" />{words}</button>; })}</div></div>
            {K.looks.length > 1 && <label className="block">{K.style}
              <select value={design.look} onChange={(e) => rebuild({ look: e.target.value })} className={field}>{K.looks.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
            <label className="block">Outside the windows
              <select value={out} onChange={(e) => rebuild({ out: e.target.value })} className={field}>{OUTSIDE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <div role="group" aria-label="Size of the room" className="space-y-2 border-t border-white/15 pt-3"><h3 className="font-bold">Size of the room</h3>
              <MetreSlider label="Walls and ceiling" value={tall} min={0} max={10} step={0.25} say={(v) => (v ? `${v.toFixed(2).replace(/0$/, '')} m higher` : 'usual height')} onChange={(v) => rebuild({ tall: v || undefined })} />
              {kind !== 'ship' && (K.even ? <MetreSlider label="Across" value={(w + d) / 2} min={7} max={14} step={0.5} say={(v) => `${v} m`} onChange={(v) => rebuild({ wide: v, deep: v })} />
                : [['wide', 'Width', w], ['deep', 'Depth', d]].map(([k, l, v0]) => <MetreSlider key={k} label={l} value={v0} min={7} max={14} step={0.5} say={(v) => `${v} m`} onChange={(v) => rebuild({ wide: w, deep: d, [k]: v })} />))}
              {(tall > 0 || sized) && <button className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10" onClick={() => rebuild({ tall: undefined, wide: undefined, deep: undefined })}>Back to the usual size</button>}
            </div>
          </div>)}>
          <label className="block">Time of day outside
            <select value={time.value} onChange={(e) => time.choose(e.target.value)} className={field}>{time.times.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <WeatherFields design={design} onChange={change} out={out} clocked={time.follows} className={field} />
          {extra?.({ kind, out, field })}
          {kind === 'sea' && out === 'sea' && <label className="block">Movement of the ship
            <select value={design.sway} onChange={(e) => change({ sway: e.target.value })} className={field}>{SWAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
          {K.banner && <BannerSettings design={design} onChange={change} />}
        </RoomColours>
      )}>
      {children}
    </RoomFrame>
  );
}
