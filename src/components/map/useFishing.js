import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useKept from '@/hooks/useKept';
import { CREATURES, readSea } from '@/lib/sea/creatures';
import { bagOf, bagged, biters, eatWords, oneOf, unbagged } from '@/lib/sea/fishing';

// Fishing on the 3D map: what the walk says can be caught (see streetWalk.js), and what one has caught, kept on the account for each planet.
//   core: the map's workings (core.current.waters: what lives in this planet's waters) · life: see useTownLife
//   → { now: what can be done here, busy: the line is out, on: for createWalk, bag, got: the newest catch, said, eat(id), letGo(id), give(id, n), … }
export default function useFishing({ core, world, life }) {
  const w = world?.id || 'here', [all, setAll] = useKept('catchBag', {}), [now, setNow] = useState(null), [got, setGot] = useState(null), [said, setSaid] = useState(''), hush = useRef(0), shut = useRef(0), kinds = useRef(null);
  const waters = () => core.current?.waters || [readSea(null), CREATURES], kindOf = useCallback((id) => { const [, l] = waters(); if (kinds.current?.l !== l) kinds.current = { l, by: new Map(l.map((c) => [c.id, c])) }; return kinds.current.by.get(id) || CREATURES.find((c) => c.id === id) || null; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { clearTimeout(hush.current); clearTimeout(shut.current); }, []);
  const say = (words, ms = 4500) => { clearTimeout(hush.current); setSaid(words); if (words) hush.current = setTimeout(() => setSaid(''), ms); };
  const live = useRef(null); live.current = { say, take(c, long, how) { setAll((b) => bagged(b, w, { id: c.id, name: c.name, long })); clearTimeout(shut.current); shut.current = setTimeout(() => setGot(null), 16000); setGot({ id: c.id, name: c.name, long, how, first: !bagOf(all, w).some((q) => q.id === c.id && q.all) }); say(''); } };
  const on = useMemo(() => ({
    fish: setNow, got: (c, long, how) => live.current.take(c, long, how), slipped: (c, why) => live.current.say(c ? `${c.name}: ${why}.` : why, 3200),
    bites: (at) => { const [sea, l] = waters(); if (sea.much <= 0) return null; const c = oneOf(biters(l, sea, at.deep, at.fresh), Math.random()); return c && { c, size: sea.size }; },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const bag = useMemo(() => bagOf(all, w), [all, w]), out = (id, n = 1) => { setAll((b) => unbagged(b, w, id, n)); setGot((g) => (g?.id === id ? null : g)); };
  return {
    now, busy: !!now?.line && now.line !== 'got', on, bag, got, said, kindOf, kinds: waters()[1].length, forget: () => setGot(null), quiet: () => say(''), town: life.giveTo || '',
    eat(id) { const q = bag.find((b) => b.id === id), c = kindOf(id) || { id, name: q?.name }; if (!q?.n) return; const r = eatWords({ ...c, long: q.big || c.long }, c.name || q.name); if (r.ok) { out(id); life.fed?.(0.5); } else setGot(null); say(r.words, 6000); },
    letGo(id) { const q = bag.find((b) => b.id === id); if (!q?.n) return; out(id); say(`You let the ${q.name} go.`); },
    give(id, n = 1) { const q = bag.find((b) => b.id === id); if (!q?.n) return; const many = Math.min(n, q.n), town = life.give?.(q.name, many); if (!town) { say('There is no town near enough to give it to.'); return; } out(id, many); say(`You give ${town} ${many === 1 ? `the ${q.name}` : `${many} ${q.name}`} for its stores.`); },
  };
}
