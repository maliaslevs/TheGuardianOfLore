import { useEffect, useState } from 'react';

// Little pictures of furniture as it is in 3D, for lists on pages that have no 3D of their own.
// They are drawn when they are first looked at, and kept. The 3D parts are only fetched then.
const have = new Map(), asked = new Set(), subs = new Set(); let stop = null, going = false, failed = false;
const tell = () => subs.forEach((f) => f());
async function draw() {
  if (going || failed) return; const todo = [...asked].filter((k) => !have.has(k)); if (!todo.length) return; going = true;
  try {
    const [{ drawThumbs, THUMBS }, { tonesOf }, { TOWER_DESIGN }] = await Promise.all([import('@/lib/room/decor/thumbs'), import('@/lib/room/decor'), import('@/lib/room/design')]);
    const known = new Set(THUMBS), list = todo.map((k) => `plan:${k}`).filter((k) => known.has(k)); todo.forEach((k) => { if (!known.has(`plan:${k}`)) have.set(k, ''); });
    if (!list.length || !subs.size) { going = false; return; }
    let left = list.length; const done = () => { going = false; stop = null; draw(); };
    stop = drawThumbs(tonesOf(TOWER_DESIGN, 'plan'), (k, url) => { have.set(k.slice(5), url); left -= 1; if (left % 4 === 0 || !left) tell(); if (!left) done(); }, list);
  } catch (err) { failed = true; going = false; console.warn('no small pictures', err); }
}
// keys: the objects on show → a function that gives the picture of one, or ''
export default function usePictures(keys) {
  const [, again] = useState(0), all = keys.join();
  useEffect(() => { const f = () => again((n) => n + 1); subs.add(f); return () => { subs.delete(f); if (!subs.size) { stop?.(); stop = null; going = false; asked.clear(); } }; }, []);
  useEffect(() => { asked.clear(); all.split(',').filter(Boolean).forEach((k) => asked.add(k)); if (going && stop) { stop(); stop = null; going = false; } draw(); }, [all]);
  return (k) => have.get(k) || '';
}
