import { useEffect, useState } from 'react';
import { swatchOf, swatchReady } from '@/lib/room/finishes';

// The little picture of a pattern. Drawing one takes a moment and there are dozens, so they are
// drawn one at a time between other things instead of holding everything up. '' until it is there.
const line = [], soon = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 30);
let going = false;
const next = () => { let job = line.shift(); while (job && !job.f) job = line.shift(); if (!job) { going = false; return; } try { swatchOf(job.k); } catch (err) { console.error(err); } job.f(); soon(next); };

export default function useSwatch(k) {
  const [, again] = useState(0), ready = !k || swatchReady(k);
  useEffect(() => {
    if (ready) return undefined;
    const job = { k, f: () => again((n) => n + 1) }; line.push(job); if (!going) { going = true; soon(next); }
    return () => { job.f = null; };
  }, [k, ready]);
  return k && ready ? swatchOf(k) : '';
}
