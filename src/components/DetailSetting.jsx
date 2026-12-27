import React from 'react';
import { setDetail, useDetail } from '@/lib/detailSetting';

const line = { borderColor: 'color-mix(in srgb, currentColor 25%, transparent)' }, lit = { borderColor: 'currentColor', background: 'color-mix(in srgb, currentColor 12%, transparent)' };
export const DETAIL = { plain: ['Plain', 'Simple shapes, a softer picture, and no fine texture on the ground and trees of the map. The quickest, for phones and older computers.'], balanced: ['Balanced', 'Round shapes, and more detail as you come close.'], finest: ['Finest', 'The roundest shapes, detail from further away and a sharper picture. For a fast computer.'] };
// How finely everything in 3D is drawn, on this device
export default function DetailSetting() {
  const v = useDetail();
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2"><span id="detail-3d">3D detail</span><span role="group" aria-labelledby="detail-3d" className="flex gap-1.5">{Object.entries(DETAIL).map(([k, [l]]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => { if (v !== k) setDetail(k); }} className="rounded-md border px-2 py-1 hover:brightness-125" style={v === k ? lit : line}>{l}</button>)}</span></div>
      <p className="opacity-70">{DETAIL[v][1]} For rooms, maps, planets and people, only on this device.</p>
    </div>
  );
}
