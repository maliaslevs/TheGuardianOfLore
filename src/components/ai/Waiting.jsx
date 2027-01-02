import React, { useEffect, useState } from 'react';
import { aboutTime, exactTime } from '@/lib/ai/howLong';

// What stands in the cloud while a question is being answered: what the Librarian is doing, and about how long it will still take.
// run: see conversations.js · status: what it is doing now · onStop()
export default function Waiting({ run, status, onStop }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const been = Math.max(0, now - run.at), g = run.guess, left = g ? g.ms - been : 0, basis = g && (g.n === 1 ? 'the last answer' : `the last ${g.n} answers like this`);
  const time = g ? (left > 0 ? `${aboutTime(left).replace(/^a/, 'A')} left, going by ${basis}` : `Taking longer than usual: ${exactTime(been)} so far. It is usually ${aboutTime(g.ms)}.`)
    : run.who ? `${exactTime(been)} so far. ${run.local ? 'An AI on your own computer can take a minute or two. ' : ''}I can tell you how long it takes once ${run.name || 'this AI'} has answered here for the first time.` : `${exactTime(been)} so far`;
  return (
    <div data-waiting className="mist-voice text-sm italic" style={{ color: 'hsl(var(--muted-foreground))' }}>
      <span className="mist-think mr-1" aria-hidden="true"><i /><i style={{ animationDelay: '0.3s' }} /><i style={{ animationDelay: '0.6s' }} /></span>
      {status || 'Reading and thinking…'}
      {g && <span className="sr-only"> This usually takes {aboutTime(g.ms)}.</span>}
      <p data-time aria-hidden={g ? true : undefined} aria-live="off" className="mt-1 text-xs tabular-nums">{time}</p>
      <p className="mt-1 text-xs">You can close me or go to another page in the meantime. <button type="button" onClick={onStop} className="font-semibold underline underline-offset-2">Stop</button></p>
    </div>
  );
}
