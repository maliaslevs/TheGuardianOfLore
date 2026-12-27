import React, { useEffect, useState } from 'react';
import { firstTale, nextTale, taleSeen, setTalePool } from '@/lib/tales';
import { loreTalesCached, loreTalesHere } from '@/lib/loreTales';

const EACH = 7000; // long enough to read one

// What is shown while a page, map or room loads: a turning ring, and a little
// story about fantasy or writing that fades in, changing if the wait is long.
//   label: what is happening, if there is more to say than that it is loading · ring: false where there is one already
export default function LoadingTale({ label = '', ring = true, className = '' }) {
  const [tale, setTale] = useState(() => { setTalePool(loreTalesCached()); return firstTale(); });
  useEffect(() => {
    let on = true; const from = Date.now();
    // the planet's or universe's own lore, once it has loaded (shown at once if the first story has only just appeared)
    loreTalesHere().then((list) => { if (on && setTalePool(list) && Date.now() - from < 2500) setTale(nextTale()); });
    const t = setInterval(() => setTale(nextTale()), EACH);
    return () => { on = false; clearInterval(t); taleSeen(); };
  }, []);
  return (
    <div className={`flex max-w-md flex-col items-center gap-5 px-6 text-center ${className}`}>
      <style>{'@keyframes tale{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.tale{animation-name:none!important}}'}</style>
      {ring && <div className="h-8 w-8 animate-spin rounded-full border-4 border-current border-t-transparent opacity-30" />}
      <span role="status" className={label ? 'text-sm opacity-80' : 'sr-only'}>{label || 'Loading'}</span>
      <p key={tale} aria-hidden="true" className="tale text-lg italic leading-relaxed" style={{ fontFamily: 'Georgia, "Times New Roman", serif', animation: 'tale 0.6s ease-out both' }}>{tale}</p>
    </div>
  );
}