import { useEffect, useState } from 'react';

// The colours that things on a floorplan have in their room, which their drawing may not show. The shapes are
// fetched when something is first chosen, and read a few at a time.
//   things: [{ item, look: of the room it is in, like: what some stairs are made like }] · type: of the building → (item) => [{ key, label, col, at }], see lib/itemHues.js
const NONE = [], MOST = 600, known = new Map(), plain = (k, v) => (k === 'skin' ? undefined : v);
const keyOf = (item, type, look, like) => JSON.stringify([type, item.kind, item.kind === 'decor' ? item.d3?.k : [item.d3?.v, item.d3?.hi, item.d3?.st, item.d3?.wy, item.d3?.rl], look, like], plain);
export default function usePieceHues(things, type) {
  const [, seen] = useState(0), all = new Map(things.map((t) => [t.item.id, { ...t, key: keyOf(t.item, type, t.look, t.like) }])), missing = [...new Map([...all.values()].filter((t) => !known.has(t.key)).map((t) => [t.key, t])).values()], want = missing.map((t) => t.key).join();
  useEffect(() => {
    if (!want) return undefined; let live = true, wait = 0;
    import('@/lib/room/decor/planHues').then(({ roomHues }) => {
      if (known.size > MOST) known.clear();
      const some = () => { const t0 = performance.now(); while (missing.length && performance.now() - t0 < 12) { const { item, look, like, key } = missing.shift(); try { known.set(key, roomHues(item, type, look, like)); } catch (err) { console.warn('no colours for', item.kind, err); known.set(key, NONE); } } if (!live) return; if (missing.length) wait = setTimeout(some, 0); else seen((n) => n + 1); };
      if (live) some();
    }).catch((err) => console.warn('the shapes could not be fetched', err));
    return () => { live = false; clearTimeout(wait); };
  }, [want]);
  return (item) => known.get(all.get(item.id)?.key) || NONE;
}
