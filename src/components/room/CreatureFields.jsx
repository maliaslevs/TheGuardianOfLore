import React from 'react';
import { FAR, USUAL_LONG, WAYS } from '@/lib/room/decor/creature';
import { ACTS } from '@/lib/creature/move';
import { lengthWords } from '@/lib/sea/facts';

// A creature that lives in the room: whether it goes about, how far, and how large it is. Its colours are among the panel's own swatches.
//   small, field: how the panel's buttons and lists look · slide: the panel's own slider
export default function CreatureFields({ it, decor, edit, field, slide, metric }) {
  const beast = decor.man(it.i), way = it.wy || 'roam', long = (beast?.long || USUAL_LONG) * (it.s || 1), still = (beast?.acts || []).filter((a) => ['stand', 'graze', 'rest'].includes(a)), cm = Math.log10(Math.max(0.03, long));
  return (
    <div className="space-y-2">
      <label className="block">What it does<select value={way} onChange={(e) => edit({ wy: e.target.value === 'roam' ? undefined : e.target.value })} className={`${field} mt-1`}>{WAYS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      {way === 'stay' && still.length > 1 && <label className="block">In its place it<select value={it.ac || ''} onChange={(e) => edit({ ac: e.target.value || undefined })} className={`${field} mt-1`}><option value="">Does as it likes</option>{still.map((a) => <option key={a} value={a}>{ACTS[a]}</option>)}</select></label>}
      {way === 'roam' && slide('Goes as far as', it.fa ?? FAR, 1, 20, 0.5, (v) => edit({ fa: v === FAR ? undefined : v }), metric ? `${it.fa ?? FAR} m` : `${Math.round((it.fa ?? FAR) * 3.281)} ft`)}
      {slide('How long it is', cm, Math.log10(0.05), Math.log10(12), 0.01, (v) => edit({ s: Math.max(0.02, Math.min(20, Math.round((10 ** v / (beast?.long || USUAL_LONG)) * 1000) / 1000)) }), lengthWords(long, metric))}
      <p className="opacity-70">{way === 'follow' ? 'It stays close to you in this room, up the stairs too, and waits where it cannot follow.' : way === 'stay' ? 'It looks up when you come near.' : 'It walks round the furniture and steps aside for you. While you decorate, it waits in its place.'}</p>
    </div>
  );
}
