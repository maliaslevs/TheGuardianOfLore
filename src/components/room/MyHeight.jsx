import React from 'react';
import MetreSlider from '@/components/room/MetreSlider';
import { toast } from '@/components/ui/use-toast';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { SHORTEST, TALLEST, USUAL_HEIGHT, sayHeight, setHeight } from '@/lib/room/eye';

// How tall you are in every room and on the 3D map. The view follows while the slider is moved.
export default function MyHeight() {
  const tall = useMapSettings().kept?.height || USUAL_HEIGHT;
  const save = (v) => saveMapSettings((s) => { const { height: _, ...kept } = s.kept || {}; return { kept: v === USUAL_HEIGHT ? kept : { ...kept, height: v } }; }).catch(() => toast({ title: 'Your height could not be saved', description: 'Please check your connection and try again.', variant: 'destructive' }));
  return (
    <div className="space-y-1.5">
      <MetreSlider label="Your height" value={tall} min={SHORTEST} max={TALLEST} step={0.05} say={sayHeight} onLive={setHeight} onChange={save} />
      <p className="flex items-start justify-between gap-2 opacity-70"><span>For every room and for walking on the 3D map.</span>{tall !== USUAL_HEIGHT && <button type="button" className="shrink-0 underline hover:opacity-100" onClick={() => save(USUAL_HEIGHT)}>Usual height</button>}</p>
    </div>
  );
}
