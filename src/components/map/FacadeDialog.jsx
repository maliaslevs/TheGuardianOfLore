import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Box, DoorOpen, Eye, Home, Loader2, Maximize2, RotateCcw, RotateCw, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useCharacterAssets, { onHand } from '@/hooks/useCharacterAssets';
import useModelPictures from '@/hooks/useModelPictures';
import { base44 } from '@/api/base44Client';
import { MODEL_ACCEPT, MODEL_MOST, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { coverWidth, facadeBounds, facadeMatrix, isFacade, loadFacade, parseFacade } from '@/lib/landscape/facade';
import { createFitter, planInside, roomsOf } from '@/lib/landscape/facadeFit';
import { modelId } from '@/lib/models/shelf';

const line = { borderColor: 'hsl(var(--border))' }, muted = { color: 'hsl(var(--muted-foreground))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' };
const small = 'flex min-h-8 items-center justify-center gap-1.5 rounded-md border px-2 py-1 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40';
export const FACADE_CATEGORY = 'Buildings'; // where models uploaded here go in the Multiversal Library

const why = (err) => (/draco|meshopt/i.test(err?.message || '') ? 'This model was saved with compression the app can’t read. Export it again with compression turned off.' : 'This model could not be read. A single .glb file works best.');

// A window for giving a building an outside of the person's own: choose or upload a 3D model, then fit it.
//   map: the floorplan it goes round, { canvas_data, building_type }, or null to make a new building of it
//   value: the outside it has now · asset: an upload to begin with · metric: metres or feet
//   onDone(outer) · for a new building: onDone({ name, canvas_data, outer }), and it may take a while · onCancel
export default function FacadeDialog({ map = null, value = null, asset = null, metric = true, onDone, onCancel }) {
  const [assets, , ready, setAssets] = useCharacterAssets(), begun = useRef(isFacade(value) ? parseFacade(value) : null), [o, setO] = useState(begun.current), [f, setF] = useState(null), [bad, setBad] = useState(''), [busy, setBusy] = useState(''), [name, setName] = useState(''), [picking, setPicking] = useState(false), [rooms, setRooms] = useState(false), [touched, setTouched] = useState(false), [asking, setAsking] = useState(false), [over, setOver] = useState(false);
  const host = useRef(null), it = useRef(null), file = useRef(null), base = useMemo(() => roomsOf(map), [map]), doors = base.walk?.doors || [], change = (patch) => { setTouched(true); setO((v) => parseFacade({ ...v, ...patch })); };
  const cancel = () => { if (busy) return; if (touched && o) setAsking(true); else onCancel(); }, stop = useRef(cancel); stop.current = cancel;
  useEffect(() => { const keys = (e) => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); stop.current(); } }; window.addEventListener('keydown', keys, true); return () => window.removeEventListener('keydown', keys, true); }, []); // (the keys are for this window alone while it is open)

  // a model was chosen: how large it is to begin with, and which side is its front
  const take = async (a) => {
    setBad(''); setBusy('Opening the model…'); const src = { k: 'own', m: a.id, src: a.file_uri, fmt: a.format, n: a.name };
    try {
      const got = await loadFacade(src); let v = { ...src }; const [w, h, d] = got.size, tall = h * got.raw;
      if (map) { const front = doors[0]; if (front && Math.abs(front.nx) > Math.abs(front.nz)) v.t = front.nx > 0 ? -90 : 90; else if (front && front.nz < 0) v.t = 180; v.wd = 1; v.wd = coverWidth(base, v, got); }
      else { v.wd = tall >= 2.2 && tall <= 80 ? got.raw : Math.max(w, d) * (8 / h); v.d = [0, d / 2, Math.PI / 2]; } // (files are often in no particular measure)
      setF(got); setO(parseFacade(v)); setTouched(true); setName((n) => n || a.name); setPicking(!map || doors.length > 0);
    setBusy(''); return true; } catch (err) { console.error(err); setBad(why(err)); setBusy(''); return false; }
  };
  const first = useRef(asset); useEffect(() => { if (first.current) { const a = first.current; first.current = null; take(a); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!begun.current) return undefined; let live = true; loadFacade(begun.current).then((q) => { if (live) setF(q); }, (err) => { console.error(err); if (live) { setBad(why(err)); setO(null); } }); return () => { live = false; }; }, []);
  const upload = async (q) => {
    if (!q) return; setBad(''); if (q.size > MODEL_MOST * 1048576) { setBad(`This file is ${Math.round(q.size / 1048576)} MB. Models can be up to ${MODEL_MOST} MB.`); return; }
    setBusy('Uploading…'); let a = null; try { a = await uploadCharacterModel(q, 'decor', FACADE_CATEGORY); setAssets((l) => [a, ...l]); } catch (err) { console.error(err); setBad(err?.message?.startsWith('Use a') ? err.message : 'It could not be uploaded. Please check your connection and try again.'); setBusy(''); return; }
    if (!(await take(a))) { setAssets((l) => l.filter((x) => x.id !== a.id)); base44.entities.CharacterAsset.delete(a.id).catch(() => {}); } // (one that can't be opened isn't kept)
  };

  // the view
  const door = useRef(null); door.current = (d) => { change({ d, t: 0, x: 0, z: 0 }); setPicking(false); };
  const fitting = !!(o && f); useEffect(() => { if (!fitting) return undefined; try { it.current = createFitter(host.current, { map, onDoor: (d) => door.current(d) }); } catch (err) { console.error(err); setBad('The 3D view could not be opened. Close this and try again.'); } return () => { it.current?.end(); it.current = null; }; }, [fitting, map]);
  useEffect(() => { it.current?.show(o, f); }, [o, f, fitting, map]);
  useEffect(() => { it.current?.pick(picking); }, [picking, fitting]); useEffect(() => { it.current?.rooms(rooms); }, [rooms, fitting]);
  const done = async () => { if (map) { onDone(o); return; } setBusy('Saving…'); try { await onDone({ name: name.trim().slice(0, 60) || 'Building', ...planInside(o, f) }); } catch (err) { console.error(err); setBad('It was not saved. Please check your connection and try again.'); setBusy(''); } };

  // the uploads to choose from: those meant for buildings first
  const list = useMemo(() => onHand(assets).filter((a) => a.area !== 'character').map((a) => ({ id: modelId(a.id), label: a.name || 'Model', kind: 'model', asset: a, picture: a.picture || '' })).sort((a, b) => (b.asset.category === FACADE_CATEGORY) - (a.asset.category === FACADE_CATEGORY)), [assets]);
  const picture = useModelPictures(o ? [] : list, { assets }, (x, url) => { if (url && url.length <= 18000) base44.entities.CharacterAsset.update(x.asset.id, { picture: url }).catch((err) => console.warn('The small picture was not kept', err)); });
  const b = fitting && facadeBounds(facadeMatrix(base, o), f), say = (m) => (metric ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : `${Math.round(m / 0.3048)} ft`), far = Math.max(40, (begun.current?.wd || 0) * 2, map ? Math.max(base.width, base.depth) * 3 : 0);
  const slider = (label, k, lo, hi, step, words, usual = 0) => <label className="block"><span className="flex justify-between">{label} <span style={muted}>{words(o[k] ?? usual)}</span></span><input type="range" min={lo} max={hi} step={step} value={o[k] ?? usual} onChange={(e) => change({ [k]: Number(e.target.value) })} className="w-full" /></label>, moved = (v) => (v ? `${v > 0 ? '+' : '−'}${say(Math.abs(v))}` : 'no');
  const credit = o && assets.find((a) => a.id === o.m)?.credit, small2 = b && Math.min(b.x1 - b.x0, b.z1 - b.z0) < 1.8, turn = ((((o?.t || 0) + 180) % 360) + 360) % 360 - 180;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Your own building" className="fixed inset-0 z-[110] flex flex-col text-xs md:flex-row" style={{ background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onDragOver={(e) => { e.preventDefault(); if (!fitting) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!fitting && !busy) upload(e.dataTransfer.files?.[0]); }}>
      <input ref={file} type="file" accept={MODEL_ACCEPT} className="hidden" aria-label="Upload a 3D model of a building" onChange={(e) => { const q = e.target.files?.[0]; e.target.value = ''; upload(q); }} />
      {!fitting ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b px-4 py-3" style={line}><h2 className="text-sm font-semibold">{map ? 'Give it an outside of your own' : 'A building of your own'}</h2><button type="button" aria-label="Close" onClick={() => !busy && onCancel()}><X className="h-4 w-4" /></button></div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mx-auto max-w-3xl space-y-4">
            <button type="button" disabled={!!busy} onClick={() => file.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center hover:bg-[hsl(var(--muted))]" style={over ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' } : line}>
              {busy || (begun.current && !bad) ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}<b className="text-sm">{busy || (begun.current && !bad ? 'Opening the model…' : 'Upload a 3D model of a building')}</b><span style={muted}>Drop a file here or click to choose one. A single .glb works best; .gltf, .obj, .fbx and .stl work too. Up to {MODEL_MOST} MB.</span></button>
            {bad && <p role="alert" className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--destructive))' }}>{bad}</p>}
            {ready && list.length > 0 && <div><p className="mb-2 font-medium">Or choose one you uploaded before</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{list.map((x) => { const url = picture(x); return (
              <button key={x.id} type="button" disabled={!!busy} onClick={() => take(x.asset)} title={x.label} className="overflow-hidden rounded-xl border text-left hover:bg-[hsl(var(--muted))]" style={line}><span className="flex aspect-square items-center justify-center p-1" style={{ background: 'hsl(var(--muted))' }}>{url ? <img src={url} alt="" className="h-full w-full object-contain" /> : <Box className="h-6 w-6 opacity-30" />}</span><span className="block truncate p-1.5">{x.label}</span></button>); })}</div></div>}
          </div></div>
        </div>
      ) : <>
        <div className="relative min-h-0 min-w-0 flex-1">
          <div ref={host} className="absolute inset-0" />
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <p role="status" className="max-w-sm rounded-lg px-3 py-2" style={{ background: 'hsl(var(--card) / 0.92)' }}>{picking ? <><b className="block text-sm">Click its front door</b>{map ? 'The building turns and moves so that this door is where your floorplan’s front door is.' : 'That is where people will go in.'} Drag to look round first if you need to.</> : <><b className="block text-sm">Fit it</b>Drag to look round, scroll to zoom. The arrow is the way in{map ? ', and the yellow lines are your rooms' : ''}. The figure is 1.7 m tall.</>}</p>
            <div className="pointer-events-auto flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--card) / 0.92)' }}>
              <button type="button" aria-label="See all of it" title="See all of it" onClick={() => it.current?.home()} className={small} style={line}><Home className="h-4 w-4" /></button>
              {map && <button type="button" aria-label="Show the rooms inside" title="Show the rooms inside" aria-pressed={rooms} onClick={() => setRooms((v) => !v)} className={small} style={rooms ? on : line}><Eye className="h-4 w-4" /></button>}
            </div>
          </div>
        </div>
        <aside className="flex max-h-[46vh] w-full shrink-0 flex-col border-t md:max-h-none md:w-72 md:border-l md:border-t-0" style={{ ...line, background: 'hsl(var(--card))' }}>
          <div className="flex items-center justify-between border-b px-3 py-2" style={line}><h2 className="truncate text-sm font-semibold">{o.n || 'Your model'}</h2><button type="button" aria-label="Close" onClick={cancel}><X className="h-4 w-4" /></button></div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            <button type="button" onClick={() => { begun.current = null; setBad(''); setO(null); setF(null); }} className="flex items-center gap-1 underline-offset-2 hover:underline" style={muted}><ArrowLeft className="h-3.5 w-3.5" /> Use another model</button>
            {!map && <label className="block">Name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="mt-1 h-8 w-full rounded-md border bg-transparent px-2" style={line} /></label>}
            {doors.length > 0 && <button type="button" aria-pressed={picking} onClick={() => setPicking((v) => !v)} className={`${small} w-full`} style={picking ? on : line}><DoorOpen className="h-3.5 w-3.5" /> {picking ? 'Now click its door…' : o.d && map ? 'Click another door' : 'Click its front door'}</button>}
            {o.d && doors.length > 1 && <label className="block">It is this door of the floorplan<select value={o.to || doors[0].id} onChange={(e) => change({ to: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>{doors.map((d, i) => <option key={d.id || i} value={d.id}>{`Door ${i + 1}, on the ${Math.abs(d.nx) > Math.abs(d.nz) ? (d.nx > 0 ? 'east' : 'west') : d.nz > 0 ? 'south' : 'north'} side`}</option>)}</select></label>}
            {map && o.d && <button type="button" onClick={() => { const { d: _d, to: _to, ...rest } = o; setTouched(true); setO(parseFacade({ ...rest, x: 0, z: 0 })); }} className="underline" style={muted}>Put it back in the middle of the rooms</button>}
            {slider('How wide', 'wd', 1, far, 0.1, say)}
            {map && <button type="button" onClick={() => change({ wd: coverWidth(base, o, f) })} className={`${small} w-full`} style={line}><Maximize2 className="h-3.5 w-3.5" /> Just large enough for the rooms</button>}
            {slider('Taller or lower', 'ht', 0.5, 2, 0.05, (v) => (v === 1 ? 'as it comes' : `${v}×`), 1)}
            <p style={muted}>{say(b.x1 - b.x0)} × {say(b.z1 - b.z0)}, and {say(b.top)} tall{small2 ? '. That is very small for a building' : ''}.</p>
            {(map || !o.d) && <div><div className="flex items-end gap-1.5"><label className="block flex-1"><span className="flex justify-between">Turn <span style={muted}>{turn}°</span></span><input type="range" min={-180} max={180} step={1} value={turn} onChange={(e) => change({ t: Number(e.target.value) })} className="w-full" /></label>{[[RotateCcw, -90, 'left'], [RotateCw, 90, 'right']].map(([I, d, w]) => <button key={d} type="button" onClick={() => change({ t: (((turn + d + 540) % 360) + 360) % 360 - 180 })} aria-label={`A quarter turn to the ${w}`} title={`A quarter turn to the ${w}`} className={small} style={line}><I className="h-3.5 w-3.5" /></button>)}</div></div>}
            {map && slider('Sideways', 'x', -20, 20, 0.1, moved)}
            {map && slider('Forwards or back', 'z', -20, 20, 0.1, moved)}
            {slider('Raised or sunk', 'y', -5, 5, 0.05, moved)}
            <p style={muted}>{map ? 'Your rooms and doors inside stay as you drew them. People go in by the arrow.' : 'It gets one plain room inside. Make it a floorplan once it is on your map to add more.'}</p>
            <p style={muted}>{f.faces.toLocaleString()} triangles{f.faces > 300000 ? '. That is a lot: many of them on one map may be slow' : ''}.</p>
            {credit && <p style={muted}>{credit}</p>}
            {bad && <p role="alert" className="rounded-lg border p-2" style={{ borderColor: 'hsl(var(--destructive))' }}>{bad}</p>}
          </div>
          <div className="flex items-center justify-end gap-2 border-t p-3" style={line}>
            {asking ? <><span className="mr-auto">Throw away your changes?</span><Button type="button" variant="outline" size="sm" onClick={() => setAsking(false)}>Keep going</Button><Button type="button" variant="destructive" size="sm" onClick={onCancel}>Throw away</Button></>
              : <><Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={cancel}>Cancel</Button><Button type="button" size="sm" disabled={!!busy} onClick={done}>{busy || (map ? 'Use it' : 'Save the building')}</Button></>}
          </div>
        </aside>
      </>}
    </div>,
    document.body,
  );
}
