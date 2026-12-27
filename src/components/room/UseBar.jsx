import React from 'react';
import { Hand } from 'lucide-react';

// What you can do while you use a piece of furniture: its name, what happens, the actions, and letting go.
//   view: from createUsing (see lib/room/use) · using: the same · hands, onHands(open): how your hands look
export default function UseBar({ view, using, hands, onHands, style }) {
  const act = 'pointer-events-auto rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium transition hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';
  return (
    <div role="group" aria-label={view.title} className="max-w-[94vw] rounded-2xl px-4 py-2.5 backdrop-blur-md" style={style}>
      <p className="text-sm font-bold">{view.title}</p>
      <p className="min-h-4 text-xs opacity-85" aria-live="polite">{view.say}</p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        {view.acts.map((a) => <button key={a.id} type="button" className={act} onClick={() => using.act(a.id)}>{a.label}</button>)}
        <button type="button" className={`${act} !border-amber-300/60`} onClick={() => using.leave()}>{view.leave}</button>
        <button type="button" className={`${act} !px-2`} aria-pressed={hands} aria-label="Change your hands" title="Change your hands" onClick={() => onHands(!hands)}><Hand className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
