import React from 'react';
import { setSoundSetting, useSound } from '@/lib/room/soundSetting';
import { setMotion, useMotion } from '@/lib/motion';

const line = { borderColor: 'color-mix(in srgb, currentColor 25%, transparent)' }, lit = { borderColor: 'currentColor', background: 'color-mix(in srgb, currentColor 12%, transparent)' };
const Pick = ({ on, onClick, children }) => <button type="button" aria-pressed={on} onClick={onClick} className="rounded-md border px-2 py-1 hover:brightness-125" style={on ? lit : line}>{children}</button>;

// The sounds of rooms on this device: off until they are switched on. children: more about the room's sound, while it is on
export function RoomSound({ children }) {
  const s = useSound();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2"><span id="room-sound">Sounds of rooms and weather</span><span role="group" aria-labelledby="room-sound" className="flex gap-1.5"><Pick on={!s.on} onClick={() => setSoundSetting({ on: false })}>Off</Pick><Pick on={s.on} onClick={() => setSoundSetting({ on: true })}>On</Pick></span></div>
      <label className="block"><span className="flex justify-between"><span>How loud</span><span className="opacity-70">{Math.round(s.vol * 100)}%</span></span>
        <input type="range" min="0" max="1" step="0.05" value={s.vol} onChange={(e) => setSoundSetting({ vol: Number(e.target.value) })} className="mt-1 w-full" /></label>
      {s.on && [['place', 'The room itself, its fires and fountains'], ['sky', 'Weather, birds and the sea outside'], ['steps', 'Your footsteps']].map(([k, l]) => <label key={k} className="flex items-center justify-between gap-2">{l}<input type="checkbox" checked={s[k]} onChange={(e) => setSoundSetting({ [k]: e.target.checked })} className="h-4 w-4" /></label>)}
      {s.on && children}
      <p className="opacity-70">Only on this device. How loud counts for everything you do in a room.</p>
    </div>
  );
}
// How much moves by itself, everywhere in the app
export function LessMovement() {
  const v = useMotion();
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2"><span id="movement">Movement</span><span role="group" aria-labelledby="movement" className="flex gap-1.5">{[['', 'As this device is set'], ['less', 'Less'], ['full', 'Full']].map(([k, l]) => <Pick key={k} on={v === k} onClick={() => setMotion(k)}>{l}</Pick>)}</span></div>
      <p className="opacity-70">With less, nothing sways, falls, flashes or glides, in rooms, on maps and on every page. Only on this device.</p>
    </div>
  );
}
