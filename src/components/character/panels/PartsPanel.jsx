import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Link2, Loader2, RotateCcw, Unlink, Upload } from 'lucide-react';
import { SLOTS } from '@/lib/character/catalog';
import { MODEL_ACCEPT, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { PART_GROUPS, isPaired } from '@/lib/character/rig/skeleton';
import { setPartValue } from '@/lib/character/rig/bodyShape';
import { givenBy, kitsIn, listKits, loadKit } from '@/lib/character/rig/partKits';
import { FieldLabel } from '../controls/OptionChips';
import RangeField from '../controls/RangeField';
import CustomMeshRow from './CustomMeshRow';

export const NAME = { head: 'Head', neck: 'Neck', chest: 'Chest', stomach: 'Abdomen', pelvis: 'Pelvis', upperArm: 'Upper arms', lowerArm: 'Lower arms', hand: 'Hands', upperLeg: 'Thighs', lowerLeg: 'Lower legs', foot: 'Feet' };
const SETS = [['Head', ['head', 'neck']], ['Body', ['chest', 'stomach', 'pelvis']], ['Arms', ['upperArm', 'lowerArm', 'hand']], ['Hands', ['hand']], ['Legs', ['upperLeg', 'lowerLeg', 'foot']], ['Feet', ['foot']], ['All of it', Object.keys(NAME)]];
const EXTRA = [['shoulders', 'Shoulders'], ['back', 'Back'], ['wings', 'Wings'], ['tail', 'Tail'], ['head', 'Horns, ears or a crest']], EXTRAS = new Set(EXTRA.map(([k]) => k));
const FIT = [['size', 'Size', 0.3, 3, 1, (v) => `${v.toFixed(2)}×`], ['turn', 'Turn', -180, 180, 0, (v) => `${Math.round(v)}°`], ['tilt', 'Tilt', -180, 180, 0, (v) => `${Math.round(v)}°`], ['roll', 'Lean', -180, 180, 0, (v) => `${Math.round(v)}°`], ['x', 'In or out', -0.3, 0.3, 0, (v) => `${Math.round(v * 100)} cm`], ['y', 'Up or down', -0.3, 0.3, 0, (v) => `${Math.round(v * 100)} cm`], ['z', 'Back or forward', -0.3, 0.3, 0, (v) => `${Math.round(v * 100)} cm`]];
const box = 'h-8 min-w-0 rounded-md border border-input bg-card px-2 text-xs text-foreground', uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// a head from a model brings its own hair, ears and horns
const OWN_HEAD = { hair: 'bald', facialHair: 'none', ears: 'round', horns: 'none', tusks: 'none' };

// A body put together from several models: the arms of one, the legs of another, and wings and a tail on top.
export default function PartsPanel({ a, set, assets, reloadAssets, range }) {
  const { shape } = a, [from, setFrom] = useState(''), [about, setAbout] = useState({}), [busy, setBusy] = useState(''), [error, setError] = useState(''), [open, setOpen] = useState('');
  const worn = new Set(kitsIn(a)), kits = useMemo(() => listKits(assets.filter((x) => x.area !== 'decor' && (!x.archived || worn.has(`asset:${x.id}`)))), [assets, [...worn].join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const models = assets.filter((x) => !x.archived && !x.design && x.area !== 'decor');

  // what the models in use can give: they are opened to see
  const look = [...new Set([from, ...worn])].filter(Boolean).join();
  useEffect(() => {
    let live = true; for (const id of look ? look.split(',') : []) { const kit = kits.find((k) => k.id === id); if (!kit) continue; loadKit(kit).then((d) => ({ kind: d.kind, has: givenBy(d) }), () => ({ kind: 'bad' })).then((v) => { if (live) setAbout((m) => ({ ...m, [id]: v })); }); } return () => { live = false; };
  }, [look, kits]);

  const put = (now, bases, model, sides = null) => {
    let s = now.shape; const has = model && about[model]?.has; for (const base of bases) { if (has && !has.has(base)) continue; for (const id of !isPaired(base) ? [base] : sides ? [`${base}_${sides}`] : [`${base}_L`, `${base}_R`]) for (const [k, v] of [['model', model || undefined], ['fit', undefined], ['color', undefined]]) s = one(s, id, k, v); }
    const headed = model && model !== 'builtin' && bases.includes('head') && (!has || has.has('head')); return { ...now, shape: s, ...(headed ? OWN_HEAD : {}) };
  };
  const one = (s, id, k, v) => setPartValue({ ...s, link: false }, id, k, v), keepLink = (n, now) => ({ ...n, shape: { ...n.shape, link: now.shape.link } });
  const change = (bases, model, sides) => set((now) => keepLink(put(now, bases, model, sides), now));
  const fit = (id, k, v, usual) => set((now) => { const was = now.shape.parts[id]?.fit || {}, next = { ...was, [k]: v }; if (v === usual || v === false) delete next[k]; return { ...now, shape: setPartValue(now.shape, id, 'fit', Object.keys(next).length ? next : undefined) }; }, `fit:${id}:${k}`);
  const upload = async (e, key, then) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return; setBusy(key); setError('');
    try { const asset = await uploadCharacterModel(file); await reloadAssets(); then(asset); } catch (err) { console.error(err); setError(err.plain || err.message?.startsWith('Use a') ? err.message : 'That could not be uploaded. Please check your connection and try again.'); } setBusy('');
  };
  const pick = (key, then, label) => <label title={label} className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-md border border-border px-2 text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-muted">{busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}<input type="file" accept={MODEL_ACCEPT} aria-label={label} className="sr-only" disabled={!!busy} onChange={(e) => upload(e, key, then)} /></label>;
  const all = (id) => <>{(!id || id === 'builtin') ? null : !kits.some((k) => k.id === id) && <option value={id}>A model that is gone</option>}{kits.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</>;

  const got = from && about[from], partRow = (base, side) => {
    const id = isPaired(base) ? `${base}_${side || 'L'}` : base, p = shape.parts[id] || {}, now = p.model || (shape.kit === 'builtin' ? '' : shape.kit) || '', model = now === 'builtin' ? '' : now, info = about[model], none = info?.has && !info.has.has(base), key = `${base}${side || ''}`, both = isPaired(base) && !side;
    const differs = both && (shape.parts[`${base}_L`]?.model || '') !== (shape.parts[`${base}_R`]?.model || '');
    return (
      <div key={key} className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="w-[86px] shrink-0 text-xs text-foreground">{side ? `${side === 'L' ? 'Left' : 'Right'} ${{ upperArm: 'upper arm', lowerArm: 'lower arm', hand: 'hand', upperLeg: 'thigh', lowerLeg: 'lower leg', foot: 'foot' }[base]}` : NAME[base]}</span>
          <select value={model} aria-label={`${NAME[base]}${side ? (side === 'L' ? ', left' : ', right') : ''}: from which model`} onChange={(e) => change([base], e.target.value || (shape.kit === 'builtin' ? '' : 'builtin'), side)} className={`${box} flex-1`}><option value="">Built-in</option>{all(model)}</select>
          {pick(key, (asset) => change([base], `asset:${asset.id}`, side), `Upload a model for: ${NAME[base]}`)}
          {model && <button type="button" onClick={() => setOpen(open === key ? '' : key)} aria-expanded={open === key} title="Fit it" aria-label={`Fit: ${NAME[base]}`} className="p-1 text-muted-foreground hover:text-foreground"><ChevronDown className={`h-4 w-4 transition-transform ${open === key ? 'rotate-180' : ''}`} /></button>}
        </div>
        {differs && <p className="text-[11px] text-muted-foreground">Left and right are different. Choosing here changes both.</p>}
        {none && <p className="text-[11px] text-amber-600 dark:text-amber-400">This model has no {NAME[base].toLowerCase()} the app could tell apart, so the built-in one is shown.</p>}
        {info?.kind === 'bad' && <p className="text-[11px] text-destructive">This model could not be opened, so the built-in part is shown.</p>}
        {model && open === key && (
          <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
            {[['len', 'Length'], ['width', 'Width'], ['depth', 'Depth']].map(([k, label]) => <RangeField key={k} label={label} value={p[k] ?? 1} min={Math.min(range('parts')[0], p[k] ?? 1)} max={Math.max(range('parts')[1], p[k] ?? 1)} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set((n) => ({ ...n, shape: setPartValue(n.shape, id, k, v) }), `size:${id}:${k}`)} />)}
            {FIT.map(([k, label, lo, hi, usual, format]) => <RangeField key={k} label={label} value={p.fit?.[k] ?? usual} min={lo} max={hi} step={hi > 10 ? 5 : 0.01} format={format} onChange={(v) => fit(id, k, v, usual)} />)}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground"><label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={!!p.fit?.flip} onChange={(e) => fit(id, 'flip', e.target.checked, false)} /> Mirror it (it was made for the other side)</label>
              <button type="button" onClick={() => set((n) => { let s = n.shape; for (const k of ['fit', 'len', 'width', 'depth']) s = setPartValue(s, id, k, undefined); return { ...n, shape: s }; })} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><RotateCcw className="h-3 w-3" /> As it was</button></div>
          </div>)}
      </div>);
  };
  const extras = a.customs.filter((c) => EXTRAS.has(c.slot)), addExtra = (slot, id) => set((now) => ({ ...now, customs: [...now.customs, { id: uid(), asset_id: id, slot, scale: 1, rotX: 0, rotY: 0, rotZ: 0, offsetX: 0, offsetY: 0, offsetZ: 0, color: null }] }));
  const replaced = a.customs.some((c) => c.slot === 'body');

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Build a body from several models: the arms of one, the legs of another. A whole model is taken apart at its joints for you, and the parts bend, walk and pose together.</p>
      {replaced && <p className="rounded-md border border-border bg-muted/40 p-2 text-xs text-foreground">A full-body model is worn just now and hides these parts. <button type="button" className="underline" onClick={() => set((now) => ({ ...now, customs: now.customs.filter((c) => c.slot !== 'body') }))}>Take it off</button></p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
        <FieldLabel>Take several parts from one model</FieldLabel>
        <div className="flex gap-1.5"><select value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Model to take parts from" className={`${box} flex-1`}><option value="">Choose a model…</option>{all(from)}</select>{pick('from', (asset) => setFrom(`asset:${asset.id}`), 'Upload a model to take parts from')}</div>
        {from && !got && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Looking at its parts…</p>}
        {got?.kind === 'bad' && <p className="text-xs text-destructive">This model could not be opened.</p>}
        {got?.kind === 'one' && <p className="text-xs text-muted-foreground">No arms and legs could be told apart in this one, so it counts as a single part. Choose it below for the part it is.</p>}
        {got?.has && <><div className="flex flex-wrap gap-1.5">{SETS.filter(([, l]) => l.some((b) => got.has.has(b))).map(([label, l]) => <button key={label} type="button" onClick={() => change(l, from)} className="rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground hover:bg-muted">{label}</button>)}</div>
          {!got.has.has('upperArm') && <p className="text-xs text-muted-foreground">Its arms could not be told apart from the rest: they may be close to the body or behind long hair. A model with its arms held out works best.</p>}</>}
      </div>
      {PART_GROUPS.map((g) => (
        <div key={g.id} className="space-y-2">
          <div className="flex items-center justify-between"><FieldLabel>{g.label}</FieldLabel>
            {g.id === 'arm' && <button type="button" onClick={() => set((now) => ({ ...now, shape: { ...now.shape, link: !now.shape.link } }))} className={`mb-1.5 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${shape.link ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>{shape.link ? <Link2 className="h-3 w-3" /> : <Unlink className="h-3 w-3" />}{shape.link ? 'Both sides together' : 'Sides separately'}</button>}</div>
          {g.parts.flatMap((base) => (isPaired(base) && !shape.link ? [partRow(base, 'L'), partRow(base, 'R')] : [partRow(base)]))}
        </div>
      ))}
      <div className="space-y-2">
        <FieldLabel>Added on</FieldLabel>
        {EXTRA.map(([slot, label]) => (
          <div key={slot} className="space-y-2">
            <div className="flex items-center gap-1.5"><span className="w-[86px] shrink-0 text-xs text-foreground">{label}</span>
              <select value="" aria-label={`Add to: ${label}`} onChange={(e) => e.target.value && addExtra(slot, e.target.value)} className={`${box} flex-1`}><option value="">Add a model…</option>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>{pick(`x:${slot}`, (asset) => addExtra(slot, asset.id), `Upload a model for: ${label}`)}</div>
            {extras.filter((c) => c.slot === slot).map((c) => <CustomMeshRow key={c.id} item={c} asset={assets.find((x) => x.id === c.asset_id)} slots={SLOTS.filter((s) => s.id !== 'body')} onChange={(p) => set((now) => ({ ...now, customs: now.customs.map((x) => (x.id === c.id ? { ...x, ...p } : x)) }), `extra:${c.id}:${Object.keys(p)}`)} onRemove={() => set((now) => ({ ...now, customs: now.customs.filter((x) => x.id !== c.id) }))} />)}
          </div>
        ))}
        <p className="text-[11px] text-muted-foreground">The app’s own wings, tails and horns are in the Features tab.</p>
      </div>
      <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">Parts wear what was modelled on them; clothes from the Outfits tab go on built-in parts. Your files stay private to you, are checked before they are kept, and are never changed. Only use models you made or are allowed to use.</p>
    </div>
  );
}
