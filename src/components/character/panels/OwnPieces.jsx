import React, { useMemo, useState } from 'react';
import { Box, Loader2, SlidersHorizontal, Upload, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { onHand } from '@/hooks/useCharacterAssets';
import useModelPictures from '@/hooks/useModelPictures';
import { MODEL_ACCEPT, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { GEAR, isGear, wearGear } from '@/lib/character/gear';
import { readModel } from '@/lib/character/loadCharacterMesh';
import { WEAR_KINDS, gearPlace, kindNamed, kindOf, putOn, takeOff } from '@/lib/character/wearKinds';
import { modelId } from '@/lib/models/shelf';
import { FieldLabel } from '../controls/OptionChips';
import { WEAR } from '../GearFinder';
import CustomMeshRow from './CustomMeshRow';

const TEXT = {
  hair: { title: 'Your hair', upload: 'Upload hair', help: 'A hairstyle as a 3D model. It is fitted to the head and takes the place of the hair below. Hair color, below, still colors the scalp and brows.' },
  clothes: { title: 'Uploaded clothes', upload: 'Upload clothes, shoes or a hat', help: 'A 3D model of a top, dress, trousers, skirt, shoes or hat. It is fitted to this body and moves with it.' },
  gear: { title: 'Your gear', upload: 'Upload gear or an accessory', help: 'A weapon, bag, wings, jewellery… Choose where it is worn.' },
};
// Hair, clothes and gear of your own: upload it, put it on, take it off, and adjust how it sits.
export default function OwnPieces({ of, a, set, assets, reloadAssets }) {
  const kinds = useMemo(() => (of === 'gear' ? [] : of === 'hair' ? ['hair'] : Object.keys(WEAR_KINDS).filter((k) => k !== 'hair')), [of]), places = of === 'gear' ? WEAR : kinds.map((k) => [k, WEAR_KINDS[k].label]), T = TEXT[of];
  const mine = useMemo(() => { const here = (x) => (of === 'gear' ? isGear(x) : kinds.includes(kindOf(x))), worn = new Set(a.customs.filter((c) => kinds.includes(c.slot)).map((c) => c.asset_id)); return [...onHand(assets).filter(here), ...assets.filter((x) => worn.has(x.id) && !x.design && !(here(x) && onHand([x]).length))]; }, [assets, a.customs, kinds, of]);
  const list = useMemo(() => mine.map((x) => ({ id: modelId(x.id), label: x.name, kind: 'model', asset: x, picture: x.picture || '' })), [mine]), picture = useModelPictures(list, { assets });
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [open, setOpen] = useState('');
  const wear = (asset, slot) => set((was) => ({ ...was, ...(of === 'gear' ? wearGear(was, asset, slot, assets) : putOn(was, asset, slot)) })), off = (item) => set((was) => ({ ...was, ...takeOff(was, item) }));
  const move = async (asset, slot) => { // (it was something else than its name said)
    wear(asset, slot); const { category } = WEAR_KINDS[slot] || {}; if (!category || asset.category === category || (asset.category && !kindOf(asset))) return;
    try { await base44.entities.CharacterAsset.update(asset.id, { category }); await reloadAssets(); } catch (err) { console.warn('Its category could not be changed', err); }
  };
  const upload = async (e) => {
    const files = [...e.target.files]; e.target.value = ''; setError('');
    for (const [i, file] of files.entries()) try {
      setBusy(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : 'Uploading…'); let slot = of === 'hair' ? 'hair' : of === 'gear' ? gearPlace(file.name) : kindNamed(file.name); if (slot === 'hair' && of !== 'hair') slot = '';
      const asset = await uploadCharacterModel(file, 'character', of === 'gear' ? GEAR : WEAR_KINDS[slot]?.category || '');
      if (!slot) { const { kindBy } = await import('@/lib/character/wear'); slot = kindBy(await readModel(asset)); await base44.entities.CharacterAsset.update(asset.id, { category: WEAR_KINDS[slot].category }); }
      await reloadAssets(); wear(asset, slot);
    } catch (err) { console.error('Upload failed', err); setError(`${file.name}: ${err.message || 'it could not be uploaded.'}`); }
    setBusy('');
  };
  return (
    <div className="space-y-2">
      <FieldLabel>{T.title}</FieldLabel>
      {list.map((x) => { const on = a.customs.find((c) => c.asset_id === x.asset.id), url = picture(x); return (
        <div key={x.id} className="space-y-1.5">
          <div className="flex items-center gap-2 rounded-md border bg-background p-1.5" style={{ borderColor: on ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-muted">{url ? <img src={url} alt="" className="h-full w-full object-contain" /> : <Box className="h-4 w-4 text-muted-foreground" />}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={x.label}>{x.label}</span>
            {of === 'hair' ? !on && <button type="button" onClick={() => wear(x.asset, 'hair')} className="h-8 rounded-md border border-input bg-card px-2.5 text-xs text-foreground hover:bg-muted">Wear</button>
              : of === 'clothes' && !on ? <button type="button" onClick={() => wear(x.asset, kindOf(x.asset) || 'top')} className="h-8 rounded-md border border-input bg-card px-2.5 text-xs text-foreground hover:bg-muted">Wear</button>
                : (
                  <select aria-label={`Where ${x.label} is worn`} value={on?.slot || ''} onChange={(e) => (e.target.value ? move(x.asset, e.target.value) : off(on))} className="h-8 w-28 rounded-md border border-input bg-card px-1.5 text-xs text-foreground">
                    <option value="">Not worn</option>{places.map(([slot, label]) => <option key={slot} value={slot}>{label}</option>)}
                  </select>
                )}
            {on && <button type="button" onClick={() => setOpen(open === on.id ? '' : on.id)} aria-expanded={open === on.id} aria-label={`Adjust ${x.label}`} title="Size, turn, height and color" className="text-muted-foreground hover:text-foreground"><SlidersHorizontal className="h-4 w-4" /></button>}
            {on && <button type="button" onClick={() => off(on)} aria-label={`Take off ${x.label}`} title="Take off" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
          </div>
          {on && open === on.id && <CustomMeshRow item={on} asset={x.asset} plain onChange={(p) => set({ customs: a.customs.map((c) => (c.id === on.id ? { ...c, ...p } : c)) })} />}
        </div>); })}
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-muted">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{busy || T.upload}
        <input type="file" multiple accept={MODEL_ACCEPT} className="sr-only" disabled={!!busy} onChange={upload} />
      </label>
      <p className="text-xs text-muted-foreground">{T.help}</p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
