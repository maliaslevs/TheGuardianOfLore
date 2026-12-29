import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { TASKS, choresOf, fieldWords, sowNext, NAMES, amount } from '@/lib/life/farm';
import { CARE, KINDS, penChores } from '@/lib/life/herd';
import { lendHand } from '@/lib/life/life';
import { planField } from '@/lib/food/ownCrops';
import { lifeOf } from '@/lib/life/keep';
import { envOf } from '@/lib/life/settlers';

// Working the land yourself while you walk on the 3D map: what the field or paddock you stand at needs, and doing it.
//   core: the map's workings · life: see useTownLife · clock: the planet's · walking: whether one walks about
//   → { here: { of, id, name, words, chores: [kind…], next: what would be sown }, doing: { kind, done } | null, said, start(kind), stop(), plan(crop), on: for createWalk }
const LONG = 5, BEAT = 200, DID = { plough: 'The earth is turned and ready to sow.', clear: 'The field is cleared.', water: 'Well watered.', weed: 'Not a weed left.', feed: 'They have plenty to eat.', clean: 'All clean. The muck went on the poorest field.' }; // LONG: seconds a job takes
export const choreOf = (of, kind) => (of === 'farm' ? TASKS : CARE)[kind];
export default function useFarming({ core, life, clock, walking }) {
  const [here, setHere] = useState(null), [said, setSaid] = useState(''), [, again] = useReducer((n) => n + 1, 0), job = useRef(null), hush = useRef(0), live = useRef({}); live.current = { life, clock, here };
  const keeper = () => { const s = core.current, b = s?.walk && s.folk?.folk.town, k = b && lifeOf(b.map.id); return k?.life && !k.catching ? k : null; }, env = (k) => envOf(live.current.clock, live.current.clock?.on ? (k.life.at ?? 0) : k.life.at || 0);
  const act = useMemo(() => {
    const say = (words) => { clearTimeout(hush.current); setSaid(words); hush.current = setTimeout(() => setSaid(''), 4500); };
    const stop = () => { if (!job.current) return; job.current = null; core.current?.walk?.toil(null); again(); };
    // where one stands, in a few words; the same object as long as nothing of it changes
    const look = () => {
      const s = core.current, k = keeper(), w = s?.walk; let next = null;
      if (k && w.dry && !w.angling) { const p = s.folk.folk.plot(w.me.x, w.me.z), l = k.life; if (p) { const { season } = env(k), { of, f } = p, farm = of === 'farm', i = (farm ? l.fields : l.pens).indexOf(f), mine = farm ? [] : l.beasts.filter((b) => b.pen === f.id), kinds = [...new Set(mine.map((b) => b.k))]; next = { of, id: f.id, name: `${farm ? 'Field' : 'Paddock'} ${i + 1}`, words: farm ? fieldWords(f) : kinds.length ? `${kinds.slice(0, 3).map((q, n) => (n ? KINDS[q].many.toLowerCase() : KINDS[q].many)).join(', ')}${kinds.length > 3 ? ' and more' : ''}` : 'Empty', chores: farm ? choresOf(f, l, season) : penChores(l, f), next: farm && f.state !== 'sown' ? sowNext(f, l.fields, l.store, season) : '', plan: farm ? f.plan : '', open: farm && f.state !== 'sown', season }; } }
      setHere((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next)); return next;
    };
    const start = (kind) => {
      const k = keeper(), h = look(); if (!k || !h || !(kind ||= h.chores[0]) || !h.chores.includes(kind)) return false; if (job.current) { stop(); return true; }
      const s = core.current, w = s.walk, C = choreOf(h.of, kind), f = (h.of === 'farm' ? k.life.fields : k.life.pens).find((q) => q.id === h.id), at = s.folk.folk.where(h.id), m = s.built.near.metre, dx = at ? at.x - w.me.x : 0, dz = at ? at.z - w.me.z : 0;
      job.current = { of: h.of, id: h.id, kind, k, hours: C.hours * (h.of === 'farm' ? (f.w * f.d) / 100 : 1), done: f.job === kind ? f.done : 0 }; w.toil({ pose: C.pose, face: Math.hypot(dx, dz) > m ? Math.atan2(dx, dz) : null }); setSaid(''); again(); return true;
    };
    const beat = () => {
      const j = job.current, w = core.current?.walk; if (!j) { look(); return; } const h = look(); if (!w || w.moving || h?.id !== j.id || keeper() !== j.k) { stop(); return; }
      const me = live.current.life.me, r = j.k.change((l) => lendHand(l, j, (j.hours * BEAT) / 1000 / LONG, env(j.k), l.people.some((p) => p.id === me) ? me : '')); const f = [...j.k.life.fields, ...j.k.life.pens].find((q) => q.id === j.id); j.done = f?.job === j.kind ? f.done : 0;
      if (r === null && f) { again(); return; } stop(); look(); core.current.folk?.folk.look(); core.current.dirty = 4; if (r?.finished) say(r.got ? `You brought in ${amount(...r.got)}.` : r.finished === 'sow' ? `You sowed ${NAMES[r.crop]}.` : DID[r.finished] || 'Done.');
    };
    return { start, stop, beat, plan(crop) { const k = keeper(), h = live.current.here; if (k && h) { k.change((l) => { const f = l.fields.find((q) => q.id === h.id); if (f) planField(l, f, crop); }); look(); } } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!walking) { act.stop(); setHere(null); setSaid(''); return undefined; } const t = setInterval(act.beat, BEAT); return () => { clearInterval(t); act.stop(); }; }, [walking, act]);
  useEffect(() => () => clearTimeout(hush.current), []);
  return { here, keeper: here ? keeper() : null, doing: job.current, said, ...act, on: useMemo(() => ({ chore: () => act.start() }), [act]) };
}
