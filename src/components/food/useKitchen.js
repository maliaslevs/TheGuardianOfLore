import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { fetchAll } from '@/lib/fetchAll';
import { useSaver } from '@/lib/saveHub';
import { clockOf } from '@/lib/worldClock';
import { OWN } from '@/lib/farming';
import { amount } from '@/lib/life/farm';
import { foodUse } from '@/lib/food/cookers';
import { HOW, cropName, cropOf, regrows, yieldOf } from '@/lib/food/foods';
import { createFall } from '@/lib/food/fruitFall';
import { DOING, learnAll } from '@/lib/food/ownCrops';
import { daysLeft, pantryOf, ripeAt } from '@/lib/food/pantry';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// What a planet's clock says, for things that ripen: its day (null: it is off) and real time
export const nowOn = (world) => { const c = clockOf(world), r = c.on ? c.read() : null; return { day: r ? r.abs + r.share : null, real: Date.now() }; };

// Your pantry on a planet, as it is now · on: whether it is wanted yet
export function usePantry(world, on = true) {
  const [, again] = useReducer((n) => n + 1, 0), pantry = world ? pantryOf(world) : null;
  useEffect(() => (pantry ? pantry.hear(again) : undefined), [pantry]);
  useEffect(() => { if (!pantry || !on) return; base44.entities.World.get(world).then((w) => pantry.feed(w?.pantry || '', (text) => base44.entities.World.update(world, { pantry: text }))).catch((err) => console.error('Your pantry did not load', err)); }, [pantry, on, world]);
  useSaver({ busy: () => !!pantry?.busy(), failed: () => !!pantry?.failed(), flush: () => pantry?.flush() });
  return pantry;
}

// Food in a 3D room: gathering from its plants, and cooking at its stoves.
//   room: the running room · world: the planet's id (without one there is no pantry) · place: the room's own id · items: what stands in it
//   → { use(item) → { title, stat, run } or null, open: '' | 'cook' | 'pantry', show(tab), pantry }
export default function useKitchen({ room, world, place, items, nameOf }) {
  const kinds = items.map((it) => foodUse(it) || (it.k === 'model' ? 'model' : '')).filter(Boolean), some = !!world && !!room && kinds.length > 0, uploads = items.some((it) => it.k === 'model');
  const [open, setOpen] = useState(''), [, learned] = useReducer((n) => n + 1, 0), pantry = usePantry(some || open ? world : null), fall = useRef(null), [hour, tick] = useReducer((n) => n + 1, 0);
  useEffect(() => { if (!some && !open) return; fetchAll(base44.entities.CharacterAsset, null, '-created_date').then((l) => { learnAll(l); learned(); }, (err) => console.warn('Your own plants are not known', err)); }, [some || !!open, uploads]);
  const plants = world ? items.map((it) => [it.i, foodUse(it) === 'plant' ? cropOf(it) : '']).filter(([, c]) => c) : [], key = (id) => `${place}|${id}`, picked = pantry?.state.picked || {}, now = world && plants.length ? nowOn(world) : null;
  const ripe = plants.filter(([id, c]) => HOW(c) === 'drop' && ripeAt(picked[key(id)], now)), sig = JSON.stringify(ripe), at = JSON.stringify(items.filter((it) => ripe.some(([id]) => id === it.i)).map((it) => [it.i, it.p, it.s, it.r]));
  useEffect(() => { if (!plants.length) return undefined; const t = setInterval(tick, 5000); return () => clearInterval(t); }, [plants.length > 0]);
  const falls = plants.length > 0; useEffect(() => { if (!room || !falls) return undefined; const f = createFall(room); fall.current = f; return () => { fall.current = null; f.dispose(); }; }, [room, falls]);
  useEffect(() => { const t = setTimeout(() => { fall.current?.ripe(JSON.parse(sig)); }, 250); return () => clearTimeout(t); }, [sig, at, room, falls]);
  // (a model takes a moment to be there: what lies under it is laid once more when it is)
  useEffect(() => { if (!falls || sig === '[]') return undefined; const t = setTimeout(() => fall.current?.again(), 4000); return () => clearTimeout(t); }, [falls, sig]);
  const use = useCallback((it) => {
    const what = world && foodUse(it); if (!what) return null; const name = nameOf(it);
    if (what !== 'plant') return { title: name, stat: what === 'pantry' ? 'Click to see what food you have' : 'Click to cook something', opens: what, run: () => setOpen(what) };
    const crop = cropOf(it), own = OWN.get(crop), p = pantryOf(world), v = p.state.picked[`${place}|${it.i}`], t = nowOn(world), good = cropName(crop);
    if (!ripeAt(v, t)) { const n = daysLeft(v, t), s = `${own.what === 'food' ? 'There is another' : 'Growing · ripe again'} in about ${n} day${n === 1 ? '' : 's'}`; return { title: name, stat: s, growing: true }; }
    return { title: name, stat: own?.what === 'food' ? 'Click to take it' : `Ripe · click to ${DOING[HOW(crop)]} the ${good}`, run: () => {
      const [g, n] = yieldOf(crop), days = regrows(crop); fall.current?.gather(it.i, crop); p.pick(`${place}|${it.i}`, days, nowOn(world)); p.put(g, n);
      toast({ title: `${cap(amount(g, n))} for your pantry`, description: own?.what === 'food' ? undefined : `Ripe again in about ${days} day${days === 1 ? '' : 's'}. Cook with it at a stove, an oven or a campfire.` });
    } };
  }, [world, place, nameOf, hour]);
  return { use, open, show: setOpen, pantry, on: !!world };
}
