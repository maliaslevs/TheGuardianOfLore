import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { learnAll } from '@/lib/food/ownCrops';
import { fetchAll } from '@/lib/fetchAll';

// The plants somebody made of their own 3D models, for lists of what to sow → [[key, name]…]
//   keeper: the town's (see lib/life/keep.js): what it knows of them is brought up to date, and what it grows is listed even if the model is gone · on: they are wanted
export default function useOwnCrops(keeper, on = true) {
  const [mine, setMine] = useState([]), known = Object.entries(keeper?.life?.kinds || {});
  useEffect(() => {
    if (!on) return undefined; let live = true;
    fetchAll(base44.entities.CharacterAsset, null, '-created_date').then((l) => {
      if (!live) return; const all = learnAll(l), has = keeper?.life?.kinds || {}; setMine(all.map(([k, g, a]) => [k, a.name || g.name]));
      if (all.some(([k, g]) => has[k] && JSON.stringify(has[k]) !== JSON.stringify(g))) keeper.change((q) => { q.kinds = { ...q.kinds }; for (const [k, g] of all) if (q.kinds[k]) q.kinds[k] = g; });
    }, (err) => console.warn('Your own plants are not known', err));
    return () => { live = false; };
  }, [keeper, on]);
  return [...new Map([...known.map(([k, g]) => [k, g.name]), ...mine])];
}
