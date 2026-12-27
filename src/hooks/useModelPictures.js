import { useEffect, useRef, useState } from 'react';

// Small pictures of 3D models (see lib/models/pictures.js), drawn when they are on show and kept until the page is left.
//   shown: the items on show, in order · more: { assets } · onNew(item, url, { bones }): one was drawn
//   → picture(item): its address, '' when it can't be drawn, undefined while it is waiting
const have = new Map(), keyOf = (x) => (x.kind === 'person' ? `${x.id} ${x.appearance}` : x.kind === 'house' ? `${x.id} ${x.version || ''}` : x.id);
export default function useModelPictures(shown, more, onNew) {
  const [, again] = useState(0), artist = useRef(null), now = useRef({}), [any, setAny] = useState(shown.length > 0); if (shown.length && !any) setAny(true); /* (the drawing begins with the first thing on show) */ now.current = { shown, more, onNew };
  useEffect(() => {
    if (!any) return undefined; let live = true, t = 0; const tell = () => { if (!t) t = setTimeout(() => { t = 0; again((n) => n + 1); }, 60); };
    artist.current = { go() {}, dispose() {} };
    import('@/lib/models/pictures').then(({ createArtist }) => {
      if (!live) return;
      artist.current = createArtist({ get: () => now.current.more, next: () => now.current.shown.find((x) => !x.picture && !have.has(keyOf(x))) || null, onDraw: (x, url, about) => { have.set(keyOf(x), url); if (have.size > 3000) have.delete(have.keys().next().value); tell(); if (url) now.current.onNew?.(x, url, about); } }); artist.current.go();
    }).catch((err) => console.warn('No small pictures', err));
    return () => { live = false; clearTimeout(t); artist.current.dispose(); artist.current = null; };
  }, [any]);
  useEffect(() => { artist.current?.go(); }, [shown]);
  return (x) => x.picture || have.get(keyOf(x));
}
