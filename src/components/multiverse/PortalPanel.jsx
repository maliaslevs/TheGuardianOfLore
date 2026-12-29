import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Check, Image as ImageIcon, Loader2, Trash2, Upload, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import useCharacterAssets, { onHand } from '@/hooks/useCharacterAssets';
import useModelPictures from '@/hooks/useModelPictures';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { MODEL_ACCEPT, MODEL_MOST, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { modelId } from '@/lib/models/shelf';
import { parseView, SCENE, viewText } from '@/lib/multiverse/portalView';
import PlaceChooser from './PlaceChooser';
import { useSaver } from '@/lib/saveHub';

const WHY = 'This can’t be kept yet. It needs the new version of the app, which is there once it is published in Base44.';
const choice = (on) => ({ borderColor: on ? '#ffd24a' : 'rgba(255,255,255,.2)' });

// What is seen through the door of a universe: a picture, and a 3D scene of the person's own before it.
//   u: the universe · usual: the painted scene its theme gives it · onView(text): show it in the door at once · onSaved(id, patch): it is kept with the universe now
export default function PortalPanel({ u, usual, bad, onView, onSaved, onClose, style }) {
  const [view, setView] = useState(() => parseView(u.portal_view)), [busy, setBusy] = useState(''), [say, setSay] = useState(''), [picking, setPicking] = useState(false), [all, setAll] = useState(false);
  const [assets, , , setAssets] = useCharacterAssets(), file = useRef(null), wait = useRef(null), was = useRef(u.portal_view || ''), saved = useRef(onSaved); saved.current = onSaved;
  const keep = async () => { // saved shortly after it was last changed
    const w = wait.current; if (!w) return; clearTimeout(w.t); wait.current = null;
    try { const back = await base44.entities.Universe.update(u.id, { portal_view: w.text }), now = back && 'portal_view' in back ? back : await base44.entities.Universe.get(u.id); if ((now.portal_view || '') !== w.text) throw Object.assign(new Error(WHY), { plain: true }); was.current = w.text; saved.current(u.id, { portal_view: w.text }); setSay(''); } catch (err) { console.error(err); setSay(err?.plain ? err.message : 'It was not saved. Please check your connection and try again.'); }
  };
  const keeping = useRef(keep); keeping.current = keep; useSaver({ busy: () => !!wait.current, flush: () => keeping.current() }); useEffect(() => () => { keeping.current(); }, []);
  useEffect(() => { const key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !picking) onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose, picking]);
  const change = (patch) => { const next = parseView({ ...view, ...patch }), text = viewText(next); setView(next); setSay(''); onView(text); clearTimeout(wait.current?.t); wait.current = { text, t: setTimeout(() => keeping.current(), 800) }; };
  const pic = view.pic || (u.cover_image ? 'cover' : 'place'), scene = view.scene;
  const take = (a) => { change({ scene: { ...SCENE_USUAL, ...(scene || {}), m: a.id, src: a.file_uri, fmt: a.format, n: a.name } }); setAll(false); };
  const upload = async (f) => {
    if (!f) return; setSay(''); setBusy('Uploading…'); let a = null;
    try { a = await uploadCharacterModel(f, 'decor', 'Scenes'); setBusy('Opening the scene…'); await loadCharacterMesh(a); setAssets((l) => [a, ...l]); take(a); } catch (err) { console.error(err); if (a) base44.entities.CharacterAsset.delete(a.id).catch(() => {}); setSay(err?.plain || err?.message?.startsWith('Use a') ? err.message : a ? 'This file could not be opened as a 3D scene.' : 'It could not be uploaded. Please check your connection and try again.'); }
    setBusy('');
  };
  const list = useMemo(() => onHand(assets).filter((a) => a.area !== 'character').map((a) => ({ id: modelId(a.id), label: a.name || 'Model', kind: 'model', asset: a, picture: a.picture || '' })).sort((a, b) => (b.asset.category === 'Scenes') - (a.asset.category === 'Scenes')), [assets]), some = all ? list : list.slice(0, 6), picture = useModelPictures(some, { assets }, () => {});
  const slider = (k, label, words, step = 0.1) => { const [lo, hi] = SCENE[k], log = k === 'w'; return <label key={k} className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{words(scene[k])}</span></span><input type="range" min={log ? Math.log(lo) : lo} max={log ? Math.log(hi) : hi} step={log ? 0.01 : step} value={log ? Math.log(scene[k]) : scene[k]} onChange={(e) => { const v = Number(e.target.value); change({ scene: { ...scene, [k]: Math.round((log ? Math.exp(v) : v) * 100) / 100 } }); }} className="w-full" /></label>; }, m = (v) => `${v.toFixed(1)} m`;
  return (
    <section role="dialog" aria-label={`The view through the door of ${u.name || 'this universe'}`} className="absolute bottom-4 right-4 top-16 z-30 flex w-80 flex-col rounded-xl p-3 text-xs shadow-2xl backdrop-blur-md max-sm:left-2 max-sm:right-2 max-sm:top-auto max-sm:h-[46vh] max-sm:w-auto" style={style}>
      <div className="mb-2 flex items-start gap-2"><div className="min-w-0 flex-1"><h2 className="text-sm font-bold">The view through this door</h2><p className="truncate opacity-70">{u.name || 'Unnamed universe'}</p></div><button type="button" className="rounded p-1 hover:bg-white/15" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></button></div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        <div role="group" aria-label="Scene or picture" className="space-y-1.5"><h3 className="font-bold">Scene</h3>
          <PlaceChooser on={pic === 'place'} place={view.place} usual={usual} onChange={(place) => change({ pic: 'place', place })} />
          <h3 className="pt-2 font-bold">Or a picture</h3>
          {[...(u.cover_image ? [['cover', 'Its cover picture', u.cover_image]] : []), ...(view.src ? [['own', 'Your picture', view.src]] : [])].map(([k, label, src]) => <button key={k} type="button" aria-pressed={pic === k} onClick={() => change({ pic: k })} className="flex w-full items-center gap-2 rounded-md border p-1.5 text-left hover:bg-white/10" style={choice(pic === k)}>{src ? <img src={src} alt="" className="h-10 w-7 rounded object-cover" /> : <span className="flex h-10 w-7 items-center justify-center rounded bg-white/10"><ImageIcon className="h-3.5 w-3.5 opacity-70" /></span>}<span className="flex-1">{label}</span>{pic === k && <Check className="h-3.5 w-3.5" />}</button>)}
          <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-white/35 p-2 hover:bg-white/10" onClick={() => setPicking(true)}><Upload className="h-3.5 w-3.5" /> {view.src ? 'Another picture of your own' : 'A picture of your own'}</button><p className="opacity-60">Tall pictures fit best.</p>
        </div>
        <div className="space-y-1.5 border-t border-white/15 pt-3"><h3 className="font-bold">A 3D model of your own</h3><p className="opacity-70">Something real behind the door, in front of the scene or picture: an island, a street, a castle. You see round it as you walk past.</p>
          {scene && <><div className="flex items-center gap-2 rounded-md border border-white/20 p-2"><Box className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{scene.n || '3D scene'}</span><button type="button" className="rounded p-1 hover:bg-white/15" aria-label="Take the 3D scene away" title="Take it away. The file stays in your 3D Models." onClick={() => change({ scene: undefined })}><Trash2 className="h-3.5 w-3.5" /></button></div>{bad && <p role="alert">This scene could not be opened. Is its file still in your 3D Models?</p>}
            {slider('w', 'Size', m)}{slider('t', 'Turned', (v) => `${Math.round(v)}°`, 1)}{slider('z', 'How far behind the door', m)}{slider('y', 'Up and down', m, 0.05)}{slider('x', 'Left and right', m, 0.05)}</>}
          <input ref={file} type="file" accept={MODEL_ACCEPT} className="hidden" aria-label="Upload a 3D scene" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f); }} />
          <button type="button" disabled={!!busy} className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-white/35 p-2 hover:bg-white/10 disabled:opacity-50" onClick={() => file.current?.click()}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} {busy || (scene ? 'Upload another scene' : 'Upload a 3D scene')}</button><p className="opacity-60">A single .glb works best; .gltf, .obj, .fbx and .stl work too. Up to {MODEL_MOST} MB.</p>
          {some.length > 0 && <><p className="pt-1">Or one from your 3D Models</p><div className="grid grid-cols-3 gap-1.5">{some.map((x) => { const url = picture(x); return <button key={x.id} type="button" title={x.label} aria-pressed={scene?.m === x.asset.id} onClick={() => take(x.asset)} className="overflow-hidden rounded-md border text-left hover:bg-white/10" style={choice(scene?.m === x.asset.id)}><span className="flex aspect-square items-center justify-center bg-white/5">{url ? <img src={url} alt="" className="h-full w-full object-contain" /> : <Box className="h-5 w-5 opacity-40" />}</span><span className="block truncate px-1 py-0.5 text-[11px]">{x.label}</span></button>; })}</div>{list.length > some.length && <button type="button" className="underline" onClick={() => setAll(true)}>Show all {list.length}</button>}</>}
        </div>
      </div>
      {say && <p role="alert" className="mt-2 rounded-md border border-red-300/60 p-2">{say}</p>}
      <ImagePickerDialog open={picking} onClose={() => setPicking(false)} onPick={(l) => { if (l[0]?.url) change({ pic: 'own', src: l[0].url }); }} />
    </section>
  );
}
const SCENE_USUAL = Object.fromEntries(Object.entries(SCENE).map(([k, [, , usual]]) => [k, usual]));
