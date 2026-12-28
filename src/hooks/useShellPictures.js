import { useEffect, useRef, useState } from 'react';
import { useOwnVersion } from '@/hooks/useOwnHouses';
import { shellMap } from '@/lib/landscape/houseShells';
import { ownFace, pictureOf, readyFor } from '@/lib/landscape/buildingArt';

// Small pictures of ready-made buildings, drawn a few at a time so the page never waits for them: → { key: address }
export default function useShellPictures(keys) {
  const version = useOwnVersion(), sig = `${version}|${keys.join()}`, shots = useRef({}), was = useRef(version), [, again] = useState(0);
  if (was.current !== version) { was.current = version; shots.current = {}; } // (one of the person's own has changed)
  useEffect(() => {
    let live = true, t = 0; const todo = keys.filter((k) => !shots.current[k]); if (!todo.length) return undefined;
    const draw = () => {
      if (!live) return; const end = performance.now() + 20;
      while (todo.length && performance.now() < end) { const k = todo.shift(); try { shots.current[k] = pictureOf(shellMap(k), null, 64); } catch (err) { console.error(`No picture of ${k}`, err); } }
      again((n) => n + 1); if (todo.length) t = setTimeout(draw, 0);
    };
    const late = todo.filter((k) => ownFace(shellMap(k))); todo.splice(0, todo.length, ...todo.filter((k) => !late.includes(k))); // (those with an outside of your own have a file to fetch first: the others don't wait for them)
    t = setTimeout(async () => { await readyFor(todo.map(shellMap)); draw(); }, 0); late.forEach((k) => readyFor([shellMap(k)]).then(() => { if (live) { todo.push(k); if (todo.length === 1) draw(); } }));
    return () => { live = false; clearTimeout(t); };
  }, [sig]);
  return shots.current;
}
