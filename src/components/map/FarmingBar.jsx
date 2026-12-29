import React from 'react';
import { CROPS } from '@/lib/landscape/crops';
import { FARMING } from '@/lib/farming';
import { NAMES, REST, canSow } from '@/lib/life/farm';
import useOwnCrops from '@/components/food/useOwnCrops';
import { choreOf } from './useFarming';

// What the field or paddock you stand at needs, while you walk on the 3D map. f: see useFarming
const DO = { harvest: 'Bring in the harvest', sow: 'Sow', water: 'Water it', plough: 'Plough it', weed: 'Pull the weeds', clear: 'Clear it', feed: 'Feed them', clean: 'Muck out', milk: 'Milk them', shear: 'Shear them', eggs: 'Gather the eggs', honey: 'Take the honey', comb: 'Comb them' };
export default function FarmingBar({ f, style, aside = false }) { // aside: a panel is open, which on a phone needs the room
  const own = useOwnCrops(f.keeper, !!f.here?.open).filter(([k]) => canSow(k, f.here?.season) || k === f.here?.plan);
  const { here, doing, said } = f, words = (k) => (k === 'sow' && here.next ? `Sow ${NAMES[here.next]}` : DO[k]), use = (fn) => (e) => { e.currentTarget.blur(); fn(); };
  const key = <kbd className="hidden rounded border px-1.5 text-xs font-semibold md:inline" style={{ borderColor: 'currentColor', opacity: 0.75 }}>E</kbd>, strong = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
  if (!here && !said) return null; const job = doing && choreOf(doing.of, doing.kind);
  return (
    <>
      {said && <p role="status" className="max-w-[min(26rem,calc(100vw-2rem))] rounded-lg px-3 py-1.5 text-center text-xs" style={style}>{said}</p>}
      {here && <div className={`${aside ? 'hidden md:flex' : 'flex'} max-w-[min(30rem,calc(100vw-2rem))] flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs`} style={style}>
        <span><b>{here.name}</b> · {here.words}</span>
        {doing ? <button type="button" onClick={use(f.stop)} title="Stop" className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 font-medium"><span aria-hidden="true">{job.icon}</span>{job.name}<span className="h-1.5 min-w-20 flex-1 overflow-hidden rounded-full" style={{ background: 'hsl(var(--muted))' }} role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(doing.done * 100)}><span className="block h-full rounded-full transition-[width] duration-200 ease-linear" style={{ width: `${doing.done * 100}%`, background: 'hsl(var(--primary))' }} /></span></button>
          : <>
            {here.chores.map((k, i) => <button key={k} type="button" onClick={use(() => f.start(k))} className="flex min-h-9 items-center gap-1.5 rounded-lg border px-2 font-semibold md:gap-2 md:px-3" style={i ? { borderColor: 'hsl(var(--border))' } : { ...strong, borderColor: 'transparent' }}>{!i && key}<span aria-hidden="true">{choreOf(here.of, k)?.icon}</span>{words(k)}</button>)}
            {here.open && <label className="flex items-center gap-1.5">Sow<select value={here.plan} onChange={(e) => { f.plan(e.target.value); e.currentTarget.blur(); }} className="h-9 max-w-40 rounded-md border px-2" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}><option value="">what suits it best</option>{Object.keys(FARMING).filter((k) => CROPS[k] && (canSow(k, here.season) || k === here.plan)).map((k) => <option key={k} value={k}>{CROPS[k].name}{canSow(k, here.season) ? '' : ' (not in this season)'}</option>)}{own.length > 0 && <optgroup label="Your own plants">{own.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</optgroup>}<option value={REST}>nothing, let it rest</option></select></label>}
            {!here.chores.length && !here.open && <span style={{ color: 'hsl(var(--muted-foreground))' }}>{here.words === 'Empty' ? 'No animals live here yet.' : 'Nothing needs doing here just now.'}</span>}
          </>}
      </div>}
    </>
  );
}
